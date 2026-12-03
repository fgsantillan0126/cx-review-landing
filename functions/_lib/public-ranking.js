import {digest} from '../api/client-area.js';
export const rankingKey=(url,date)=>digest(new URL(url).href+'\n'+date);
export async function publishedStores(env){
 const query=await env.CXR_COMMERCE_DB.prepare("SELECT name,url,substr(approved_at,1,10) AS date,score FROM ranking_publications r WHERE state='published' AND NOT EXISTS(SELECT 1 FROM ranking_publications newer WHERE newer.host=r.host AND (newer.approved_at,newer.id)>(r.approved_at,r.id)) ORDER BY score DESC,name COLLATE NOCASE,host,id").all();
 return Promise.all(query.results.map(async row=>({...row,key:await rankingKey(row.url,row.date)})));
}
