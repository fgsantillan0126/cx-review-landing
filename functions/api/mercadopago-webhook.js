import {onRequestPost as receiveWebPayment} from './contracting-webhook.js';
import {digest} from './client-area.js';
import {provider,firstInstallment,monthOf,planId} from '../_lib/subscriptions.js';
const managerOrders='https://cx-manager-interno.higgsfield.app/api/mercadopago/orders-webhook';
const json=(data,status)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow, noarchive'}});
export async function onRequestPost(context){
 const {request}=context,url=new URL(request.url),reader=request.body?.getReader(),decoder=new TextDecoder();let raw='',size=0;
 if(reader){while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>16000){await reader.cancel();return json({error:'Notificación demasiado grande.'},413);}raw+=decoder.decode(part.value,{stream:true});}raw+=decoder.decode();}
 let body;try{body=raw?JSON.parse(raw):{};}catch{return json({error:'Notificación inválida.'},400);}
 const queryType=url.searchParams.get('type'),type=queryType||body.type,id=url.searchParams.get('data.id')||String(body.data?.id||'');
 // The provider simulator uses body.type=test for additional topics. That
 // placeholder is accepted only for receipt-only topics, never for payments/orders.
 const extraSimulation=body.type==='test'&&queryType&&!['payment','order'].includes(queryType);
 if((queryType&&body.type&&queryType!==body.type&&!extraSimulation)||(body.data?.id!==undefined&&String(body.data.id)!==id))return json({error:'La notificación no coincide con su referencia.'},400);
 if(typeof type!=='string'||!/^[a-z0-9_.-]{1,100}$/i.test(type)||!id||id.length>200||/[;\r\n]/.test(id))return json({error:'Tipo o identificador de notificación inválido.'},400);
 if(type==='payment'&&!/^\d{1,30}$/.test(id)||type==='order'&&!/^ORD[A-Z0-9]{10,50}$/i.test(id))return json({error:'Identificador inválido.'},400);
 const signature=request.headers.get('x-signature')||'',requestId=request.headers.get('x-request-id')||'';
 if(!signature||signature.length>512||!requestId||requestId.length>200)return json({error:'Firma inválida.'},401);
 if(!['payment','order'].includes(type)){
  const {env}=context;
  if(!env.MP_WEBHOOK_SECRET||!env.CXR_COMMERCE_DB)return json({error:'Servicio no configurado.'},503);
  const {ts,v1}=Object.fromEntries(signature.split(',').map(p=>p.trim().split('=')));
  if(!/^\d{10,16}$/.test(ts||'')||!/^[a-f0-9]{64}$/i.test(v1||''))return json({error:'Firma inválida.'},401);
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.MP_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const bytes=Uint8Array.from(v1.match(/../g),h=>parseInt(h,16));
  if(!await crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(`id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`)))return json({error:'Firma inválida.'},401);
  // Enabled topics without a business handler are acknowledged only after
  // authentication and durable receipt. They never update financial records.
  try{
   await env.CXR_COMMERCE_DB.prepare('INSERT INTO web_notification_receipts(delivery_key,topic,resource_id,provider_request_id,provider_timestamp) VALUES(?,?,?,?,?) ON CONFLICT(delivery_key) DO UPDATE SET attempts=attempts+1,last_seen_at=CURRENT_TIMESTAMP').bind(await digest([type,id,requestId,ts].join('\n')),type,id,requestId,ts).run();
   if(type==='subscription_preapproval' && body.type!=='test' && env.MP_ACCESS_TOKEN){
    const sub=await provider(env,'/preapproval/'+encodeURIComponent(id));
    const order=await env.CXR_COMMERCE_DB.prepare("SELECT * FROM web_contract_requests WHERE id=? AND preference_id='creating'").bind(String(sub.external_reference||'')).first();
    if(order && JSON.parse(order.plan_snapshot).recurring===true && sub.id===id && sub.preapproval_plan_id===planId(env,order.plan_id)){
     await env.CXR_COMMERCE_DB.prepare("UPDATE web_contract_requests SET preference_id=?,init_point='/planes/estado/' WHERE id=? AND preference_id='creating'").bind('sub:'+id,order.id).run();
    }
   }
   if(type==='subscription_authorized_payment' && body.type!=='test' && env.MP_ACCESS_TOKEN){
    const invoice=await provider(env,'/authorized_payments/'+encodeURIComponent(id));
    const order=await env.CXR_COMMERCE_DB.prepare('SELECT * FROM web_contract_requests WHERE preference_id=?').bind('sub:'+invoice.preapproval_id).first();
    if(order?.status==='awaiting_payment'){
     const result=await firstInstallment(env,order,monthOf(invoice.debit_date));
     return json({ok:true,received:true,applied:result.state==='verified'},200);
    }
    if(!order && invoice.external_reference){
     const pending=await env.CXR_COMMERCE_DB.prepare("SELECT 1 FROM web_contract_requests WHERE id=? AND preference_id='creating'").bind(invoice.external_reference).first();
     if(pending)return json({error:'Alta en curso.'},503);
    }
   }
   return json({ok:true,received:true,applied:false},200);
  }catch{return json({error:'Registro de notificación pendiente.'},503);}
 }
 const headers={'content-type':'application/json','x-signature':signature,'x-request-id':requestId};
 const target=new URL(type==='payment'?'/api/contracting-webhook':managerOrders,url.origin);
 target.search=url.search;target.searchParams.set('data.id',id);target.searchParams.set('type',type);
 const init={method:'POST',headers,body:raw||JSON.stringify({type,data:{id}})};
 // Each existing receiver verifies the original provider signature and keeps
 // its own ledger. No cookies, session tokens or private API keys are forwarded.
 if(type==='payment')return receiveWebPayment({...context,request:new Request(target,init)});
 try{
  const response=await fetch(target,{...init,redirect:'manual',signal:AbortSignal.timeout(20000)});
  if(!response.headers.get('content-type')?.includes('application/json'))return json({error:'No se pudo confirmar la orden en Manager.'},502);
  return json(await response.json(),response.status);
 }catch{return json({error:'Verificación de la orden pendiente.'},503);}
}
