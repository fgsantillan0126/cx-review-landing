const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store'}});
export async function onRequest({request,env}){
 const auth=request.headers.get('authorization');
 const matches=token=>token?.length>=32 && auth==='Bearer '+token;
 const manager=matches(env.CX_WEB_COMMERCIAL_TOKEN), audit=matches(env.CX_CLIENT_PUBLISH_TOKEN);
 if(!manager&&!audit)return reply({error:'Acceso no autorizado.'},401);
 const db=env.CXR_COMMERCE_DB;
 if(manager&&request.method==='GET'){
  if(new URL(request.url).searchParams.get('view')==='states'){
   const states=await db.prepare("SELECT id,CASE WHEN EXISTS(SELECT 1 FROM ranking_publications newer WHERE newer.host=r.host AND (newer.approved_at,newer.id)>(r.approved_at,r.id)) THEN 'superseded' ELSE state END AS state FROM ranking_publications r").all();
   return reply({states:states.results});
  }
  const [entries,history,contacts]=await Promise.all([
   db.prepare("SELECT id,name,url,approved_at,score,state,version FROM ranking_publications r WHERE NOT EXISTS(SELECT 1 FROM ranking_publications newer WHERE newer.host=r.host AND (newer.approved_at,newer.id)>(r.approved_at,r.id)) ORDER BY approved_at DESC,id").all(),
   db.prepare("SELECT entry_id,state,actor,occurred_at FROM ranking_publication_events ORDER BY seq DESC LIMIT 200").all(),
   db.prepare("SELECT full_name,email,phone,registered_at FROM ranking_registrations r WHERE withdrawn_at IS NULL AND id=(SELECT id FROM ranking_registrations WHERE email=r.email ORDER BY registered_at DESC,id DESC LIMIT 1) ORDER BY registered_at DESC,email").all()]);
  return reply({entries:entries.results,history:history.results,contacts:contacts.results});
 }
 if(request.method!=='POST')return reply({error:'Método no permitido.'},405);
 const b=await request.json().catch(()=>null);
 if(!b||typeof b.id!=='string'||!b.id||b.id.length>(b.action==='withdraw'?160:100)||typeof b.actor!=='string'||!b.actor||b.actor.length>120)return reply({error:'Solicitud inválida.'},400);
 if(manager&&b.action==='withdraw'){
  const email=b.id.trim().toLowerCase();
  const changed=await db.batch([db.prepare('UPDATE ranking_registrations SET withdrawn_at=CURRENT_TIMESTAMP WHERE email=? AND withdrawn_at IS NULL').bind(email),db.prepare("INSERT INTO ranking_publication_events(entry_id,state,actor) SELECT ?, 'withdrawn', ? WHERE changes()>0").bind(email,b.actor)]);
  return changed[0].meta.changes?reply({ok:true}):reply({error:'La baja ya estaba registrada.'},409);
 }
 let statement;
 if(audit&&b.action==='approve'){
  let u;try{u=new URL(b.url)}catch{return reply({error:'Dirección inválida.'},400)}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.')||/(?:^|\.)(?:invalid|test|example|localhost|example\.(?:com|org|net))$/i.test(u.hostname)||typeof b.name!=='string'||!b.name.trim()||b.name.length>200||/\b(?:qa|prueba|test|fictici[oa])\b/i.test(b.name)||!Number.isFinite(b.score)||b.score<0||b.score>100||!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/.test(b.approvedAt)||b.scope!==80||b.auditType!=='public'||b.outputMode!=='ranking')return reply({error:'Ficha no apta para publicación.'},422);
  statement=db.prepare("INSERT INTO ranking_publications(id,name,url,host,approved_at,score,actor) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING").bind(b.id,b.name.trim(),u.href,u.hostname.toLowerCase().replace(/^www\./,''),b.approvedAt,b.score,b.actor);
 }else if(manager&&['publish','pause'].includes(b.action)&&Number.isInteger(b.version)){
  statement=db.prepare('UPDATE ranking_publications SET state=?,actor=?,version=version+1 WHERE id=? AND version=? AND state<>?').bind(b.action==='publish'?'published':'paused',b.actor,b.id,b.version,b.action==='publish'?'published':'paused');
 }else return reply({error:'Acción inválida.'},400);
 const changed=await db.batch([statement,db.prepare('INSERT INTO ranking_publication_events(entry_id,state,actor) SELECT id,state,actor FROM ranking_publications WHERE id=? AND changes()=1').bind(b.id)]);
 if(manager&&!changed[0].meta.changes)return reply({error:'La ficha cambió. Actualizá el ranking.'},409);
 return reply({ok:true});
}
