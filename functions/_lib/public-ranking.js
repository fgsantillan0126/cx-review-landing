import {digest} from '../api/client-area.js';
export const rankingKey=(url,date)=>digest(new URL(url).href+'\n'+date);
export async function publishedStores(env){
 const origin=env.CXR_WORKSPACE_MODE==='development'?'https://cx-manager-order-relay.fgsantillan0126.workers.dev':'https://cx-operational-relay.fgsantillan0126.workers.dev';
 const response=await fetch(origin+'/ranking/v1',{signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('Ranking no disponible');
 const data=await response.json();if(!Array.isArray(data.stores))throw Error('Ranking inválido');
 const stores=[];
 for(const s of data.stores){try{const u=new URL(s.url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||typeof s.name!=='string'||!s.name.trim()||s.name.length>200||!/^\d{4}-\d{2}-\d{2}$/.test(s.date)||!Number.isFinite(s.score)||s.score<0||s.score>100||!['compliance','cx','technology','commercial'].every(k=>Number.isFinite(s.areas?.[k])&&s.areas[k]>=0&&s.areas[k]<=100))continue;stores.push({key:await rankingKey(u.href,s.date),name:s.name,url:u.href,date:s.date,score:s.score});}catch{}}
 return stores.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'es'));
}
