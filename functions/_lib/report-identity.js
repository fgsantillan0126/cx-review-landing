import {auditDay,siteLabel} from './report-charts.js';
import {renderOwnerDocument} from './owner-document.js';

export function auditReference(report,html){
 const candidate=report.auditReference || report.auditCode || html.match(/<title>\s*(AUD-[\d]{8}-[a-z0-9]+)\b/i)?.[1];
 return typeof candidate==='string' && /^AUD-[\w-]{1,70}$/i.test(candidate)?candidate:null;
}

export async function reportCode(env,nonce){
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(env.CX_CLIENT_RELEASE_TOKEN),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('cx-report:'+nonce)));
 return nonce+Array.from(signature.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('');
}

export async function scopedGrant(db,env,bearer){
 if(!env.CX_CLIENT_RELEASE_TOKEN)return null;
 const grant=await db.prepare("SELECT r.client_id,r.order_id,r.reference,k.nonce FROM client_report_keys k JOIN client_reports r ON r.order_id=k.order_id JOIN client_access a ON a.token_hash=k.grant_hash AND a.client_id=r.client_id WHERE k.nonce=? AND r.released_at IS NOT NULL AND a.revoked_at IS NULL AND julianday(a.expires_at)>julianday('now')").bind(bearer.slice(0,32)).first();
 return grant && await reportCode(env,grant.nonce)===bearer?grant:null;
}

export async function clientDocument(db,env,row,grantHash,reviewer=null){
 const report=JSON.parse(row.content_json);
 const audit=auditReference(report,row.executive_html);
 // Older delivered reports acquire their identity on the first authenticated opening.
 await db.batch([
  db.prepare('INSERT INTO client_report_keys(order_id,audit_reference,grant_hash) VALUES(?,?,?) ON CONFLICT(order_id) DO UPDATE SET grant_hash=COALESCE(client_report_keys.grant_hash,excluded.grant_hash)').bind(row.order_id,audit,grantHash),
  db.prepare("INSERT INTO client_area_history(id,order_id,action,actor) VALUES(?,?,?,?)").bind(crypto.randomUUID(),row.order_id,reviewer?'document_reviewed':'document_opened',reviewer||'cliente autenticado')
 ]);
 const identity=await db.prepare('SELECT nonce,audit_reference FROM client_report_keys WHERE order_id=?').bind(row.order_id).first();
 const contractId=/^web-order:([a-f0-9-]{36}):\d+$/i.exec(row.order_id)?.[1] || row.order_id;
 const site=report.storeUrl || (env.CXR_COMMERCE_DB && (await env.CXR_COMMERCE_DB.prepare("SELECT json_extract(request_json,'$.storeUrl') url FROM web_contract_requests WHERE id=?").bind(contractId).first())?.url);
 const day=auditDay(report.auditDate,identity.audit_reference);
 const history=[];
 if(day){
  const prior=await db.prepare(`SELECT json_extract(r.content_json,'$.areas') areas,
    json_extract(r.content_json,'$.auditDate') day,json_extract(r.content_json,'$.storeUrl') site,
    COALESCE(k.audit_reference,substr(r.executive_html,instr(r.executive_html,'<title>AUD-')+7,21)) audit
    FROM client_reports current JOIN client_reports r ON r.client_id=current.client_id
    LEFT JOIN client_report_keys k ON k.order_id=r.order_id
    WHERE current.order_id=? AND r.released_at IS NOT NULL AND r.order_id<>current.order_id
    AND r.released_at<=current.released_at AND json_extract(r.content_json,'$.storeName')=? ORDER BY r.released_at,r.order_id`).bind(row.order_id,report.storeName).all();
  for(const r of prior.results){
   const previousDay=auditDay(r.day,r.audit);
   if(previousDay && previousDay<=day && !(site && r.site && siteLabel(site)!==siteLabel(r.site)))history.push({day:previousDay,areas:JSON.parse(r.areas)});
  }
  history.sort((a,b)=>a.day.localeCompare(b.day));
 }
 return renderOwnerDocument(report,{audit:identity.audit_reference,url:site,date:day,history,code:await reportCode(env,identity.nonce)});
}
