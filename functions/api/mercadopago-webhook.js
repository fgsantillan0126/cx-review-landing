import {onRequestPost as receiveWebPayment} from './contracting-webhook.js';
const managerOrders='https://cx-manager-interno.higgsfield.app/api/mercadopago/orders-webhook';
const json=(data,status)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow, noarchive'}});
export async function onRequestPost(context){
 const {request}=context,url=new URL(request.url),reader=request.body?.getReader(),decoder=new TextDecoder();let raw='',size=0;
 if(reader){while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>16000){await reader.cancel();return json({error:'Notificación demasiado grande.'},413);}raw+=decoder.decode(part.value,{stream:true});}raw+=decoder.decode();}
 let body;try{body=raw?JSON.parse(raw):{};}catch{return json({error:'Notificación inválida.'},400);}
 const queryType=url.searchParams.get('type'),type=queryType||body.type,id=url.searchParams.get('data.id')||String(body.data?.id||'');
 if((queryType&&body.type&&queryType!==body.type)||(body.data?.id!==undefined&&String(body.data.id)!==id))return json({error:'La notificación no coincide con su referencia.'},400);
 if(!['payment','order'].includes(type))return json({error:'Tipo de notificación no admitido.'},400);
 if(type==='payment'?!/^\d{1,30}$/.test(id):!/^ORD[A-Z0-9]{10,50}$/i.test(id))return json({error:'Identificador inválido.'},400);
 const signature=request.headers.get('x-signature')||'',requestId=request.headers.get('x-request-id')||'';
 if(!signature||signature.length>512||!requestId||requestId.length>200)return json({error:'Firma inválida.'},401);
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
