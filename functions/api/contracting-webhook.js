import {recordVerifiedPayment} from '../_lib/contracting-payments.js';
import {digest} from './client-area.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
export async function onRequestPost({request,env}){
 if(!env.MP_ACCESS_TOKEN||!env.MP_WEBHOOK_SECRET||!env.CXR_COMMERCE_DB)return json({error:'Servicio no configurado.'},503);
 const url=new URL(request.url),id=url.searchParams.get('data.id')||'',requestId=request.headers.get('x-request-id')||'',parts=Object.fromEntries((request.headers.get('x-signature')||'').split(',').map(p=>p.trim().split('='))),{ts,v1}=parts;
 if(!/^\d{1,30}$/.test(id)||!requestId||requestId.length>200||!/^\d{10,16}$/.test(ts||'')||!/^[a-f0-9]{64}$/i.test(v1||''))return json({error:'Firma inválida.'},401);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.MP_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);const sig=Uint8Array.from(v1.match(/.{2}/g),h=>parseInt(h,16));
 if(!await crypto.subtle.verify('HMAC',key,sig,new TextEncoder().encode(`id:${id};request-id:${requestId};ts:${ts};`)))return json({error:'Firma inválida.'},401);
 // Persist only verified delivery metadata, never the signature, secrets or payer data.
 const db=env.CXR_COMMERCE_DB,deliveryKey=await digest([id,requestId,ts].join('\n'));
 try{
  await db.prepare("INSERT INTO web_payment_notifications(delivery_key,payment_id,provider_request_id,provider_timestamp) VALUES(?,?,?,?) ON CONFLICT(delivery_key) DO UPDATE SET attempts=attempts+1,last_seen_at=CURRENT_TIMESTAMP").bind(deliveryKey,id,requestId,ts).run();
  const result=await recordVerifiedPayment(env,id,undefined,Date.now()+18000),status=result.status||200;
  const outcome=result.error?(status>=500?'retry':'rejected'):result.unmatched?'unmatched':result.pending?'pending':'verified';
  await db.prepare('UPDATE web_payment_notifications SET outcome=?,response_status=?,processed_at=CURRENT_TIMESTAMP WHERE delivery_key=?').bind(outcome,status,deliveryKey).run();
  return json(result,status);
 }catch{
  await db.prepare("UPDATE web_payment_notifications SET outcome='retry',response_status=503,processed_at=CURRENT_TIMESTAMP WHERE delivery_key=?").bind(deliveryKey).run().catch(()=>{});
  return json({error:'Verificación pendiente.'},503);
 }
}
