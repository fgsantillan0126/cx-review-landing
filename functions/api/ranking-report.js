import {digest,normalizeReport,hasEightExecutivePages} from './client-area.js';
import {publishedStores,rankingKey} from '../_lib/public-ranking.js';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'}});
export async function onRequest({request,env}){
 if(request.method!=='POST')return reply({error:'Método no permitido.'},405);
 const key=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!env.CX_CLIENT_PUBLISH_TOKEN||env.CX_CLIENT_PUBLISH_TOKEN.length<32||key!==env.CX_CLIENT_PUBLISH_TOKEN)return reply({error:'Acceso no autorizado.'},401);
 if(!env.CXR_CLIENT_DB)return reply({error:'Servicio no configurado.'},503);
 const raw=await request.text();if(new TextEncoder().encode(raw).length>1500000)return reply({error:'Informe demasiado grande.'},413);
 let b;try{b=JSON.parse(raw);}catch{return reply({error:'Informe inválido.'},400);}
 const report=normalizeReport(b.report);if(!report||report.scope!==80||!hasEightExecutivePages(b.executiveHtml)||b.executiveHtml.length>300000||typeof b.actor!=='string'||b.actor.length>100||!b.actor||!/^\d{4}-\d{2}-\d{2}$/.test(b.date||''))return reply({error:'Informe incompleto.'},400);
 let url;try{url=new URL(b.url);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error();}catch{return reply({error:'URL inválida.'},400);}
 // Independently require a matching public release; private client reports cannot enter this catalog.
 const ranking=await rankingKey(url.href,b.date);let published;
 try{published=(await publishedStores(env)).find(s=>s.key===ranking&&s.name===report.storeName&&Math.abs(s.score-report.score)<0.051);}catch{return reply({error:'No pudimos verificar la publicación del ranking.'},503);}
 if(!published)return reply({error:'Comercial debe publicar primero este resultado en el ranking.'},409);
 const content=JSON.stringify(report),edition=await digest(ranking+'\n'+content+'\n'+b.executiveHtml);
 await env.CXR_CLIENT_DB.prepare('INSERT OR IGNORE INTO ranking_report_editions(edition,ranking_key,reference,revision,store_name,store_url,audit_date,score,content_json,executive_html,prepared_by,first_public) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').bind(edition,ranking,report.reference,report.revision,report.storeName,url.href,b.date,report.score,content,b.executiveHtml,b.actor,b.firstPublic===true?1:0).run();
 return reply({ok:true,edition,message:'Informe habilitado para compra desde el ranking. El contenido solo se muestra después del pago verificado.'});
}
