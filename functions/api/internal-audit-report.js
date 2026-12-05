export async function onRequest({request,env}){
  const fail=(error,status)=>Response.json({error},{status,headers:{'cache-control':'no-store'}});
  if(request.method!=='GET')return fail('M?todo no permitido.',405);
  const release=env.CX_CLIENT_RELEASE_TOKEN, publish=env.CX_CLIENT_PUBLISH_TOKEN;
  if(!release||release.length<32||!publish||publish.length<32||release===publish)return fail('Integraci?n no disponible.',503);
  if(request.headers.get('authorization')!=='Bearer '+release)return fail('Acceso interno requerido.',403);
  const id=new URL(request.url).searchParams.get('auditId')||'';
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id))return fail('Auditor?a inv?lida.',400);
  const time=String(Date.now()),enc=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',enc.encode(publish),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('cx-manager-approved-report/v1/'+id+'/'+time)));
  const proof=time+'.'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  try{
    const result=await fetch('https://cx-review-audit.higgsfield.app/api?action=managerApprovedReport&auditId='+id,{headers:{'x-report-proof':proof},redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!result.ok||!result.headers.get('content-type')?.startsWith('text/html'))return fail('Informe no disponible en Audit.',result.status===409?409:502);
    return new Response(result.body,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'private, no-store','x-audit-reference':result.headers.get('x-audit-reference')||id,'x-robots-tag':'noindex, nofollow'}});
  }catch{return fail('Conexi?n con Audit no disponible.',503)}
}
