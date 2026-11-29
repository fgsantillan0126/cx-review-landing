import {recordVerifiedPayment} from '../_lib/contracting-payments.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
export async function onRequestPost({request,env}){
 if(!env.MP_ACCESS_TOKEN||!env.MP_WEBHOOK_SECRET||!env.CXR_COMMERCE_DB)return json({error:'Servicio no configurado.'},503);
 const url=new URL(request.url),id=url.searchParams.get('data.id')||'',requestId=request.headers.get('x-request-id')||'',parts=Object.fromEntries((request.headers.get('x-signature')||'').split(',').map(p=>p.trim().split('='))),{ts,v1}=parts;
 if(!/^\d{1,30}$/.test(id)||!requestId||!/^\d{10,16}$/.test(ts||'')||!/^[a-f0-9]{64}$/i.test(v1||''))return json({error:'Firma inválida.'},401);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.MP_WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);const sig=Uint8Array.from(v1.match(/.{2}/g),h=>parseInt(h,16));
 if(!await crypto.subtle.verify('HMAC',key,sig,new TextEncoder().encode(`id:${id};request-id:${requestId};ts:${ts};`)))return json({error:'Firma inválida.'},401);
 try{const result=await recordVerifiedPayment(env,id);return json(result,result.status||200);}catch{return json({error:'Verificación pendiente.'},503);}
}
