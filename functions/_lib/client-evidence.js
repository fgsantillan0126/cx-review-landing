const types=new Set(['image/jpeg','image/png','image/webp','application/pdf']);
const auditOrigin='https://cx-review-audit.higgsfield.app';
const headers={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow, noarchive'};
const reply=(error,status)=>Response.json({error},{status,headers});
export function normalizeEvidence(value,points){
 if(!Array.isArray(value)||value.length>500)return null;
 const controls=new Set(points.map(p=>p.id)),seen=new Set(),out=[];
 for(const f of value){
  if(!f||!controls.has(f.controlId)||typeof f.id!=='string'||!/^[a-f0-9-]{36}$/i.test(f.id)||seen.has(f.id)||typeof f.name!=='string'||!f.name.trim()||f.name.length>200||!types.has(f.mimeType)||!Number.isInteger(f.size)||f.size<1||f.size>8*1024*1024||typeof f.grant!=='string'||!/^[a-f0-9]{64}$/.test(f.grant))return null;
  seen.add(f.id);out.push(f);
 }
 return out;
}
export async function listClientEvidence(db,clientId,orderId=null){
 return (await db.prepare('SELECT e.order_id,r.reference,e.evidence_id,e.control_id,e.original_name,e.mime_type,e.size_bytes FROM client_evidence e JOIN client_reports r ON r.order_id=e.order_id WHERE r.client_id=? AND r.released_at IS NOT NULL AND (? IS NULL OR r.order_id=?)').bind(clientId,orderId,orderId).all()).results;
}
export async function serveClientEvidence(request,env,db,clientId,orderId=null){
 const params=new URL(request.url).searchParams,id=params.get('evidence'),reference=params.get('reference');
 const f=await db.prepare('SELECT e.*,r.reference FROM client_evidence e JOIN client_reports r ON r.order_id=e.order_id WHERE e.evidence_id=? AND r.reference=? AND r.client_id=? AND r.released_at IS NOT NULL AND (? IS NULL OR r.order_id=?)').bind(id,reference,clientId,orderId,orderId).first();
 if(!f)return reply('Adjunto no disponible para este acceso.',404);
 if(!env.CX_CLIENT_PUBLISH_TOKEN||env.CX_CLIENT_PUBLISH_TOKEN.length<32)return reply('Los adjuntos no están disponibles en este momento.',503);
 const url=new URL('/api',auditOrigin);url.search=new URLSearchParams({action:'clientEvidence',id:f.evidence_id,reference:f.reference,controlId:f.control_id}).toString();
 let response;
 try{response=await fetch(url,{headers:{authorization:'Bearer '+env.CX_CLIENT_PUBLISH_TOKEN,'x-cx-evidence-grant':f.source_grant},redirect:'manual',signal:AbortSignal.timeout(15000)});}catch{return reply('No se pudo abrir el adjunto. Intentá nuevamente.',502);}
 if(!response.ok)return reply('El adjunto ya no está disponible.',response.status===404?404:502);
 if(response.headers.get('content-type')!==f.mime_type||Number(response.headers.get('content-length'))!==f.size_bytes)return reply('El adjunto no coincide con el archivo autorizado.',502);
 // The source validates R2 size and allows only immutable files of at most 8 MB.
 const bytes=await response.arrayBuffer();if(bytes.byteLength!==f.size_bytes)return reply('El adjunto no coincide con el archivo autorizado.',502);
 return new Response(bytes,{headers:{...headers,'content-type':f.mime_type,'content-disposition':`inline; filename*=UTF-8''${encodeURIComponent(f.original_name)}`,'content-security-policy':"sandbox; default-src 'none'; frame-ancestors 'self'"}});
}
