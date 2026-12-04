import {auditReference,scopedGrant,clientDocument,reportCode} from '../_lib/report-identity.js';
import {clientResults} from '../_lib/client-results.js';
import {normalizeEvidence,listClientEvidence,serveClientEvidence} from '../_lib/client-evidence.js';
const headers={'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow, noarchive','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
export const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
const text=(v,n)=>typeof v==='string'&&v.length>0&&v.length<=n?v:null;
const areas=['compliance','cx','commercial','technology','operations'];
export function hasEightExecutivePages(html){
 if(typeof html!=='string'||!/^<!doctype html>/i.test(html))return false;
 const markup=html.replace(/<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?<\/style>|<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 const pages=[...markup.matchAll(/<section\b[^>]*\bdata-page=(["'])(\d+)\1[^>]*>/gi)].map(m=>Number(m[2]));
 return pages.length===8&&pages.every((page,index)=>page===index+1);
}
export function normalizeReport(r){
 if(!r||!text(r.reference,80)||!text(r.storeName,200)||![80,100].includes(r.scope)||!Number.isFinite(r.score)||r.score<0||r.score>100||!Number.isInteger(r.revision)||r.revision<1||!Array.isArray(r.points)||r.points.length!==r.scope||!Array.isArray(r.areas)||r.areas.length!==(r.scope===80?4:5))return null;
 const seen=new Set(),areaSeen=new Set(),points=[];
 for(const a of r.areas){if(!areas.includes(a.key)||areaSeen.has(a.key)||(r.scope===80&&a.key==='operations')||!Number.isFinite(a.score)||a.score<0||a.score>100)return null;areaSeen.add(a.key);}
 for(const p of r.points){if(!text(p.id,20)||seen.has(p.id)||!areaSeen.has(p.area)||!Number.isInteger(p.level)||p.level<1||p.level>5||!text(p.title,300)||!text(p.evaluation,4000)||!text(p.action,4000)||!text(p.severity,30)||!Number.isInteger(p.number)||p.number<1||p.number>100)return null;seen.add(p.id);points.push({id:p.id,number:p.number,area:p.area,title:p.title,level:p.level,severity:p.severity,evaluation:p.evaluation,action:p.action,impact:typeof p.impact==='string'?p.impact.slice(0,4000):'',observation:typeof p.observation==='string'?p.observation.slice(0,12000):'',url:typeof p.url==='string'?p.url.slice(0,1500):''});}
 if([...areaSeen].some(k=>points.filter(p=>p.area===k).length!==20))return null;
 return {...(text(r.storeUrl,1000)?{storeUrl:r.storeUrl}:{}),...(text(r.auditDate,40)?{auditDate:r.auditDate}:{}),reference:r.reference,storeName:r.storeName,scope:r.scope,score:r.score,revision:r.revision,approvedAt:typeof r.approvedAt==='string'?r.approvedAt.slice(0,40):'',summary:typeof r.summary==='string'?r.summary.slice(0,10000):'',priorities:typeof r.priorities==='string'?r.priorities.slice(0,15000):'',areas:r.areas.map(a=>({key:a.key,score:a.score})),points};
}
async function boundedJson(request){
 const reader=request.body?.getReader();if(!reader)return null;let size=0,out='';const decoder=new TextDecoder();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1500000){await reader.cancel();return null;}out+=decoder.decode(value,{stream:true});}
 try{return JSON.parse(out+decoder.decode());}catch{return null;}
}
export async function onRequest({request,env}){
 const db=env.CXR_CLIENT_DB;if(!db)return reply({error:'La zona de clientes todavía no está habilitada.'},503);
 const bearer=request.headers.get('authorization')?.replace(/^Bearer /,'')||'';
 if(request.method==='GET'){
  const denied=()=>reply({error:'El correo y la clave no corresponden a un informe disponible.'},401);
  const email=(request.headers.get('x-client-email')||'').trim().toLowerCase();
  if(!/^[a-f0-9]{64}$/.test(bearer)||!email||email.length>160)return denied();
  const hash=await digest(bearer);
  const access=await scopedGrant(db,env,bearer) || await db.prepare(
    "SELECT r.client_id,r.order_id FROM client_access a JOIN client_report_keys k ON k.grant_hash=a.token_hash JOIN client_reports r ON r.order_id=k.order_id AND r.client_id=a.client_id WHERE a.token_hash=? AND a.revoked_at IS NULL AND julianday(a.expires_at)>julianday('now') AND r.released_at IS NOT NULL"
  ).bind(hash).first();
  if(!access)return denied();
  const purchaseId=/^web-order:([a-f0-9-]{36}):\d+$/i.exec(access.order_id)?.[1] || access.order_id;
  const recipient=await env.CXR_COMMERCE_DB.prepare(
    "SELECT 1 FROM web_contract_requests WHERE id=? AND payment_id IS NOT NULL AND status IN ('approved','paid_review') AND lower(trim(json_extract(request_json,'$.requesterEmail')))=?"
  ).bind(purchaseId,email).first();
  if(!recipient){
   const webOrder=await env.CXR_COMMERCE_DB.prepare('SELECT 1 FROM web_contract_requests WHERE id=?').bind(purchaseId).first();
   if(webOrder)return denied();
   const recorded=await db.prepare('SELECT 1 FROM client_report_recipients WHERE order_id=? AND email=?').bind(access.order_id,email).first();
   if(!recorded)return denied();
  }
  if(new URL(request.url).searchParams.has('evidence'))return serveClientEvidence(request,env,db,access.client_id,access.order_id||null);
  const document=new URL(request.url).searchParams.get('document');
  if(document){const row=await db.prepare('SELECT order_id,content_json,executive_html FROM client_reports WHERE reference=? AND client_id=? AND released_at IS NOT NULL AND (? IS NULL OR order_id=?)').bind(document,access.client_id,access.order_id||null,access.order_id||null).first();return row?new Response(await clientDocument(db,env,row,access.order_id?null:hash),{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; img-src 'self' https://cx-review.com.ar; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; form-action 'none'"}}):reply({error:'Informe no disponible.'},404);}
  const rows=await db.prepare('SELECT order_id,content_json,released_at FROM client_reports WHERE client_id=? AND released_at IS NOT NULL AND (? IS NULL OR order_id=?) ORDER BY released_at DESC,order_id').bind(access.client_id,access.order_id||null,access.order_id||null).all();
  const evidence=await listClientEvidence(db,access.client_id,access.order_id||null);
  if(access.order_id)await db.prepare("INSERT INTO client_area_history(id,order_id,action,actor) VALUES(?,?,'report_portal_opened','cliente autenticado')").bind(crypto.randomUUID(),access.order_id).run();
  return reply({reports:rows.results.map(r=>clientResults(JSON.parse(r.content_json),evidence.filter(f=>f.order_id===r.order_id),r.released_at))});
 }
 if(request.method!=='POST')return reply({error:'Método no permitido.'},405);
 if(env.CX_CLIENT_PUBLISH_TOKEN&&env.CX_CLIENT_PUBLISH_TOKEN===env.CX_CLIENT_RELEASE_TOKEN)return reply({error:'Las claves de preparación y entrega deben ser diferentes.'},503);
 const publish=typeof env.CX_CLIENT_PUBLISH_TOKEN==='string'&&env.CX_CLIENT_PUBLISH_TOKEN.length>=32&&bearer===env.CX_CLIENT_PUBLISH_TOKEN;
 const release=typeof env.CX_CLIENT_RELEASE_TOKEN==='string'&&env.CX_CLIENT_RELEASE_TOKEN.length>=32&&bearer===env.CX_CLIENT_RELEASE_TOKEN;
 if(!publish&&!release)return reply({error:'Acceso no autorizado.'},401);
 const body=await boundedJson(request);if(!body)return reply({error:'Solicitud inválida o demasiado grande.'},400);
 const orderId=text(body.orderId,80),actor=text(body.actor,100);if(!orderId||!actor)return reply({error:'Falta la referencia de la entrega.'},400);
 if(['evidenceSelection','prepareEvidence'].includes(body.action)&&publish){
  const row=await db.prepare('SELECT content_json FROM client_reports WHERE order_id=? AND reference=?').bind(orderId,text(body.reference,80)).first();
  if(!row)return reply({error:'Primero prepará el informe aprobado para la zona de clientes.'},409);
  if(body.action==='evidenceSelection')return reply({ids:(await db.prepare('SELECT evidence_id FROM client_evidence WHERE order_id=? ORDER BY evidence_id').bind(orderId).all()).results.map(e=>e.evidence_id)});
  const files=normalizeEvidence(body.files,JSON.parse(row.content_json).points);
  if(!files)return reply({error:'La selección contiene un adjunto inválido o fuera del informe.'},400);
  await db.batch([db.prepare('DELETE FROM client_evidence WHERE order_id=?').bind(orderId),...files.map(f=>db.prepare('INSERT INTO client_evidence(order_id,evidence_id,control_id,original_name,mime_type,size_bytes,source_grant,prepared_by) VALUES(?,?,?,?,?,?,?,?)').bind(orderId,f.id,f.controlId,f.name,f.mimeType,f.size,f.grant,actor)),db.prepare("INSERT INTO client_area_history(id,order_id,action,actor) VALUES(?,?,'evidence_selection',?)").bind(crypto.randomUUID(),orderId,actor)]);
  return reply({ok:true,count:files.length});
 }
 if(body.action==='reviewSource'&&release){
  const row=await db.prepare('SELECT order_id,reference,revision,content_json,executive_html FROM client_reports WHERE order_id=? AND reference=?').bind(orderId,text(body.reference,80)).first();
  if(!row)return reply({error:'Supervisión debe preparar el informe aprobado en Audit antes de la revisión comercial.'},409);
  const sourceDigest=await digest(row.content_json+'\n'+row.executive_html);
  if(body.sourceDigest&&body.sourceDigest!==sourceDigest)return reply({error:'El informe de Supervisión cambió. Actualizá el documento y solicitá nuevamente la aprobación comercial.'},409);
  if(body.format==='html')return new Response(await clientDocument(db,env,row,null,actor),{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; img-src 'self' https://cx-review.com.ar; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; form-action 'none'"}});
  const report=JSON.parse(row.content_json);
  return reply({source:'audit-client-portal',orderId,reference:row.reference,revision:row.revision,scope:report.scope,score:report.score,sourceDigest});
 }
 if(body.action==='prepare'&&publish){
  const report=normalizeReport(body.report);if(!report)return reply({error:'El informe no tiene un alcance válido y completo.'},400);
  const html=text(body.executiveHtml,300000);if(!hasEightExecutivePages(html))return reply({error:'El informe ejecutivo debe contener ocho páginas.'},400);
  const old=await db.prepare('SELECT reference,revision,content_json,released_at FROM client_reports WHERE order_id=?').bind(orderId).first();
  const content=JSON.stringify(report);
  const identity=db.prepare('INSERT OR IGNORE INTO client_report_keys(order_id,audit_reference) SELECT order_id,? FROM client_reports WHERE order_id=? AND reference=?').bind(auditReference(body.report,html),orderId,report.reference);
  if(old?.content_json===content){await identity.run();return reply({ok:true,duplicate:true});}
  if(old&&(old.released_at||old.reference!==report.reference||old.revision>report.revision))return reply({error:'El informe entregado está congelado o la revisión no coincide.'},409);
  await db.batch([db.prepare("INSERT INTO client_reports(order_id,reference,revision,content_json,executive_html) VALUES(?,?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET content_json=excluded.content_json,executive_html=excluded.executive_html,revision=excluded.revision,prepared_at=CURRENT_TIMESTAMP WHERE client_reports.released_at IS NULL AND client_reports.reference=excluded.reference AND client_reports.revision<=excluded.revision").bind(orderId,report.reference,report.revision,content,html),db.prepare("INSERT INTO client_area_history(id,order_id,action,actor) SELECT ?,?,'prepared',? WHERE changes()=1").bind(crypto.randomUUID(),orderId,actor),identity]);
  return reply({ok:true});
 }
 if(body.action==='release'&&release){
  const clientId=text(body.clientId,80),tokenHash=text(body.tokenHash,64),reference=text(body.reference,80);
  if(!clientId||!reference||!tokenHash||!/^[a-f0-9]{64}$/.test(tokenHash))return reply({error:'Entrega inválida.'},400);
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  if(body.email!==undefined&&(email.length>160||!/^\S+@\S+\.\S+$/.test(email)))return reply({error:'Correo de entrega inválido.'},400);
  let source=null;
  if(body.sourceDigest){
   source=await db.prepare('SELECT content_json,executive_html FROM client_reports WHERE order_id=? AND reference=?').bind(orderId,reference).first();
   if(!source||body.sourceDigest!==await digest(source.content_json+'\n'+source.executive_html))return reply({error:'El informe preparado no coincide con la revisión aprobada por Comercial.'},409);
  }
  const result=await db.batch([
   db.prepare("UPDATE client_reports SET client_id=?,released_at=COALESCE(released_at,CURRENT_TIMESTAMP),released_by=? WHERE order_id=? AND reference=? AND (client_id IS NULL OR client_id=?) AND (? IS NULL OR (content_json=? AND executive_html=?))").bind(clientId,actor,orderId,reference,clientId,source?1:null,source?.content_json||null,source?.executive_html||null),
   db.prepare("INSERT OR IGNORE INTO client_access(token_hash,client_id,expires_at,created_by) SELECT ?,?,datetime('now','+90 days'),? WHERE changes()=1").bind(tokenHash,clientId,actor),
   db.prepare("INSERT INTO client_area_history(id,order_id,action,actor) SELECT ?,?,'released',? WHERE changes()=1").bind(crypto.randomUUID(),orderId,actor),
   db.prepare("UPDATE client_report_keys SET nonce=CASE WHEN grant_hash IS NOT NULL AND grant_hash<>? THEN lower(hex(randomblob(16))) ELSE nonce END,grant_hash=? WHERE order_id=? AND EXISTS(SELECT 1 FROM client_reports r JOIN client_access a ON a.client_id=r.client_id WHERE r.order_id=? AND r.reference=? AND r.client_id=? AND r.released_at IS NOT NULL AND a.token_hash=? AND a.revoked_at IS NULL AND (? IS NULL OR (r.content_json=? AND r.executive_html=?)))").bind(tokenHash,tokenHash,orderId,orderId,reference,clientId,tokenHash,source?1:null,source?.content_json||null,source?.executive_html||null),
   ...(email?[db.prepare('INSERT INTO client_report_recipients(order_id,email,recorded_by) SELECT order_id,?,? FROM client_report_keys WHERE order_id=? AND grant_hash=? ON CONFLICT(order_id) DO UPDATE SET email=excluded.email,recorded_by=excluded.recorded_by,recorded_at=CURRENT_TIMESTAMP').bind(email,actor,orderId,tokenHash)]:[])]);
  if(!result[0].meta.changes)return reply({error:'Audit debe preparar el informe aprobado antes de habilitar la zona del cliente.'},409);
  const identity=await db.prepare('SELECT nonce FROM client_report_keys WHERE order_id=? AND grant_hash=?').bind(orderId,tokenHash).first();
  if(!identity)return reply({error:'No se pudo vincular la clave al informe.'},409);
  return reply({ok:true,code:await reportCode(env,identity.nonce)});
 }
 if(body.action==='revoke'&&release&&text(body.tokenHash,64)){
  await db.batch([db.prepare('UPDATE client_access SET revoked_at=CURRENT_TIMESTAMP WHERE token_hash=? AND client_id=? AND revoked_at IS NULL').bind(body.tokenHash,body.clientId),db.prepare("INSERT INTO client_area_history(id,order_id,action,actor) SELECT ?,?,'access_revoked',? WHERE changes()=1").bind(crypto.randomUUID(),orderId,actor)]);return reply({ok:true});
 }
 return reply({error:'Tu función no permite esta acción.'},403);
}
