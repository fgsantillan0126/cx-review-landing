import {auditReference} from '../_lib/report-identity.js';
import {renderOwnerDocument} from '../_lib/owner-document.js';
import {ownerReport} from '../_lib/owner-report.js';
import {digest} from './client-area.js';
import {normalizeRequest} from './contracting.js';
import {publishedStores} from '../_lib/public-ranking.js';
import {reconcileOrderPayment} from '../_lib/contracting-payments.js';
const headers={'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const validKey=x=>/^[a-f0-9]{64}$/.test(x||'');
export const saleEnabled=env=>env.CX_CONTRACTING_ENABLED==='1'&&(env.CXR_WORKSPACE_MODE==='production'||Date.parse(env.CX_CONTRACTING_TEST_UNTIL||'')>Date.now())&&!!env.MP_ACCESS_TOKEN&&!!env.MP_WEBHOOK_SECRET&&!!env.TURNSTILE_SECRET_KEY&&!!env.TURNSTILE_SITE_KEY&&!!env.CXR_CLIENT_DB&&!!env.CXR_COMMERCE_DB;
async function available(env,key,stores){
 const store=(stores||await publishedStores(env)).find(s=>s.key===key);if(!store)return null;
 const edition=await env.CXR_CLIENT_DB.prepare('SELECT * FROM ranking_report_editions WHERE ranking_key=? AND store_name=? AND ABS(score-?)<0.051 ORDER BY created_at DESC,rowid DESC LIMIT 1').bind(key,store.name,store.score).first();
 return edition?{store,edition}:null;
}
export async function onRequest({request,env}){
 try{return await handle(request,env);}catch{return reply({error:'No pudimos completar la solicitud. Conservá tu enlace e intentá nuevamente.'},503);}
}
async function handle(request,env){
 const url=new URL(request.url),auth=request.headers.get('authorization')?.replace(/^Bearer /,'')||'';
 if(!env.CXR_COMMERCE_DB||!env.CXR_CLIENT_DB)return reply({error:'Servicio en preparación.'},503);
 const db=env.CXR_COMMERCE_DB;
 const commercial=env.CX_WEB_COMMERCIAL_TOKEN?.length>=32&&auth===env.CX_WEB_COMMERCIAL_TOKEN;
 if(request.method==='GET'){
  if(url.searchParams.has('queue')){
   if(!commercial)return reply({error:'Acceso no autorizado.'},401);
   const rows=await db.prepare("SELECT id,payment_id,request_json,initial_minor,gross_minor,net_minor,paid_at,report_name FROM web_report_purchases WHERE status='paid' ORDER BY paid_at DESC LIMIT 100").all();
   return reply({requests:rows.results.map(p=>({...p,total_minor:p.initial_minor,plan_snapshot:JSON.stringify({id:'ranking-report',kind:'report_access',name:'Acceso a informe · '+p.report_name,scope:0,months:0,initialMinor:p.initial_minor,priceMinor:p.initial_minor})}))});
  }
  if(url.searchParams.has('catalog')){
   if(!commercial)return reply({error:'Acceso no autorizado.'},401);
   const stores=await publishedStores(env),rows=[];
   for(const store of stores){const item=await available(env,store.key,stores);if(item)rows.push({...store,firstPublic:!!item.edition.first_public});}
   return reply({reports:rows});
  }
  if(url.searchParams.has('access')){
   if(!validKey(auth))return reply({error:'Acceso no autorizado.'},401);
   let purchase=await db.prepare('SELECT id,status,edition,ranking_key,payment_id FROM web_report_purchases WHERE access_hash=?').bind(await digest(auth)).first();if(!purchase)return reply({error:'Acceso no disponible.'},404);
   let verification;if(purchase.status==='awaiting_payment'){verification=await reconcileOrderPayment(env,purchase.id);purchase=await db.prepare('SELECT id,status,edition,ranking_key,payment_id FROM web_report_purchases WHERE access_hash=?').bind(await digest(auth)).first();}
   if(purchase.status!=='paid')return reply({status:purchase.status,verification});
   const edition=await env.CXR_CLIENT_DB.prepare('SELECT content_json,executive_html,store_url,audit_date FROM ranking_report_editions WHERE edition=?').bind(purchase.edition).first();if(!edition)return reply({error:'Informe pendiente de recuperación. No vuelvas a pagar.'},503);
   if(url.searchParams.has('document')){
    const source=JSON.parse(edition.content_json);
    await db.prepare('INSERT INTO purchased_document_history(id,purchase_id,edition) VALUES(?,?,?)').bind(crypto.randomUUID(),purchase.id,purchase.edition).run();
    return new Response(renderOwnerDocument(source,{purchase:true,url:edition.store_url,date:edition.audit_date,audit:auditReference(source,edition.executive_html)}),{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; img-src 'self' https://cx-review.com.ar; style-src 'unsafe-inline'; script-src 'none'; base-uri 'none'; form-action 'none'"}});
   }
   return reply({status:'paid',report:ownerReport(JSON.parse(edition.content_json))});
  }
  const key=url.searchParams.get('report');if(!validKey(key))return reply({error:'Informe no disponible.'},404);
  const stores=await publishedStores(env);
   const store=stores.find(s=>s.key===key);
   if(!store)return reply({error:'Esta evaluación ya no figura en el ranking público.'},404);
   const item=await available(env,key,[store]);
   if(!item)return reply({store,reportAvailable:false,checkoutEnabled:false});
  return reply({store:item.store,priceMinor:8000000,checkoutEnabled:saleEnabled(env),testMode:env.CXR_WORKSPACE_MODE!=='production',turnstileSiteKey:env.TURNSTILE_SITE_KEY||''});
 }
 if(request.method!=='POST')return reply({error:'Método no permitido.'},405);
 const raw=await request.text();if(new TextEncoder().encode(raw).length>16000)return reply({error:'Solicitud demasiado grande.'},413);let b;try{b=JSON.parse(raw);}catch{return reply({error:'Datos inválidos.'},400);}
 if(b.action==='issueCode'){
  if(!commercial)return reply({error:'Acceso no autorizado.'},401);
  const item=validKey(b.report)?await available(env,b.report):null;
  if(!item||!item.edition.first_public)return reply({error:'La promoción solo corresponde a la primera auditoría pública de la marca.'},409);
  const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';
  if(!/^\S+@\S+\.\S+$/.test(email)||email.length>160||typeof b.actor!=='string'||!b.actor||b.actor.length>100)return reply({error:'Indicá el correo del destinatario y responsable.'},400);
  if(!Number.isInteger(b.discountPercent)||b.discountPercent<1||b.discountPercent>99)return reply({error:'Indicá un porcentaje de descuento entre 1 y 99.'},400);
  if(await db.prepare('SELECT 1 FROM web_report_access_codes WHERE ranking_key=? AND buyer_email=?').bind(b.report,email).first())return reply({error:'Ya se emitió un código para este destinatario e informe.'},409);
  const code='CX-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  const amount=Math.round(8000000*(100-b.discountPercent)/100);
  await db.prepare("INSERT INTO web_report_access_codes(code_hash,ranking_key,buyer_email,discount_percent,amount_minor,expires_at,created_by) VALUES(?,?,?,?,?,'9999-12-31',?)").bind(await digest(code),b.report,email,b.discountPercent,amount,b.actor).run();
  return reply({ok:true,code,priceMinor:amount,discountPercent:b.discountPercent});
 }
 if(request.headers.get('origin')!==url.origin)return reply({error:'Origen no permitido.'},403);
 if(b.action==='quote'){
  if(!validKey(b.report)||typeof b.email!=='string'||b.email.length>160||typeof b.code!=='string'||b.code.length>60)return reply({error:'Indicá el código y correo del destinatario.'},400);
  const c=await db.prepare("SELECT amount_minor,discount_percent FROM web_report_access_codes WHERE code_hash=? AND ranking_key=? AND buyer_email=? AND revoked_at IS NULL AND redeemed_by IS NULL AND reserved_by IS NULL AND julianday(expires_at)>julianday('now')").bind(await digest(b.code.trim().toUpperCase()),b.report,b.email.trim().toLowerCase()).first();
  return c?reply({priceMinor:c.amount_minor,discountPercent:c.discount_percent}):reply({error:'El Código de Acceso Preferencial no está disponible para este informe y correo.'},409);
 }
 if(!saleEnabled(env))return reply({error:'El pago online todavía no está habilitado. No se realizó ningún cobro.'},503);
 if(!validKey(b.report)||!validKey(b.access)||!/^[-a-f0-9]{36}$/i.test(b.id||''))return reply({error:'Solicitud inválida.'},400);
 const item=await available(env,b.report);if(!item)return reply({error:'Informe no disponible para compra.'},409);
 const data=normalizeRequest({...b,storeName:item.store.name,storeUrl:item.store.url});if(!data)return reply({error:'Revisá los datos del solicitante y de facturación.'},400);
 const verification=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:String(b.turnstileToken||'').slice(0,2048)})});const challenge=await verification.json();if(!challenge.success||challenge.action!=='contracting'||challenge.hostname!==url.hostname)return reply({error:'No pudimos validar la solicitud.'},403);
 if(env.CXR_WORKSPACE_MODE!=='production'){const r=await fetch('https://api.mercadopago.com/users/me',{headers:{authorization:'Bearer '+env.MP_ACCESS_TOKEN},signal:AbortSignal.timeout(8000)});const s=await r.json();if(!r.ok||!s.tags?.includes('test_user'))return reply({error:'Se requiere un vendedor TEST.'},503);}
 const code=typeof b.code==='string'?b.code.trim().toUpperCase():'';let price=8000000,codeHash='';
 if(code){codeHash=await digest(code);const c=await db.prepare("SELECT * FROM web_report_access_codes WHERE code_hash=? AND ranking_key=? AND buyer_email=? AND revoked_at IS NULL AND julianday(expires_at)>julianday('now') AND redeemed_by IS NULL AND (reserved_by IS NULL OR reserved_by=?)").bind(codeHash,b.report,data.requesterEmail,b.id).first();if(!c)return reply({error:'El Código de Acceso Preferencial no es válido para este informe y correo, venció o ya fue utilizado.'},409);price=c.amount_minor;}
 const payloadHash=await digest(JSON.stringify({report:b.report,data,codeHash})),accessHash=await digest(b.access);
 const old=await db.prepare('SELECT * FROM web_report_purchases WHERE id=?').bind(b.id).first();
 if(old&&(old.payload_hash!==payloadHash||old.access_hash!==accessHash))return reply({error:'El intento ya existe con otros datos.'},409);
 if(old?.init_point)return reply({ok:true,initPoint:old.init_point,priceMinor:old.initial_minor});
 if(codeHash){const lock=await db.prepare("UPDATE web_report_access_codes SET reserved_by=? WHERE code_hash=? AND redeemed_by IS NULL AND revoked_at IS NULL AND julianday(expires_at)>julianday('now') AND (reserved_by IS NULL OR reserved_by=?)").bind(b.id,codeHash,b.id).run();if(!lock.meta.changes)return reply({error:'El código ya está asociado a otro intento de pago.'},409);}
 await db.prepare('INSERT OR IGNORE INTO web_report_purchases(id,access_hash,payload_hash,ranking_key,edition,report_name,request_json,initial_minor) VALUES(?,?,?,?,?,?,?,?)').bind(b.id,accessHash,payloadHash,b.report,item.edition.edition,item.store.name,JSON.stringify(data),price).run();
 const claimed=await db.prepare("UPDATE web_report_purchases SET preference_id='creating' WHERE id=? AND preference_id IS NULL").bind(b.id).run();if(!claimed.meta.changes)return reply({error:'El pago está en preparación. No generamos otro intento.'},409);
 const back=url.origin+'/ranking/informe/#access='+b.access;
 const response=await fetch('https://api.mercadopago.com/checkout/preferences',{method:'POST',headers:{authorization:'Bearer '+env.MP_ACCESS_TOKEN,'content-type':'application/json','x-idempotency-key':b.id},body:JSON.stringify({items:[{id:'ranking-report',title:'Informe completo · '+item.store.name,quantity:1,currency_id:'ARS',unit_price:price/100}],payer:{email:data.requesterEmail},external_reference:b.id,back_urls:{success:back,failure:back,pending:back},auto_return:'approved',notification_url:url.origin+'/api/contracting-webhook',expires:true,expiration_date_from:new Date().toISOString(),expiration_date_to:new Date(Date.now()+86400000).toISOString()}),signal:AbortSignal.timeout(10000)});
 const p=await response.json();let target;try{target=new URL(p.init_point);if(!response.ok||!p.id||target.protocol!=='https:'||!/(^|\.)mercadopago\.(com|com\.ar)$/.test(target.hostname))throw Error();}catch{return reply({error:'No se pudo iniciar el pago. No se confirmó ningún cobro.'},502);}
 await db.prepare("UPDATE web_report_purchases SET preference_id=?,init_point=? WHERE id=? AND preference_id='creating'").bind(String(p.id),target.href,b.id).run();return reply({ok:true,initPoint:target.href,priceMinor:price});
}
