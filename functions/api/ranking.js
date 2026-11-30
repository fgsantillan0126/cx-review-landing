import {publishedStores} from '../_lib/public-ranking.js';
export async function onRequestGet({env}){
 try{return Response.json({stores:await publishedStores(env)},{headers:{'cache-control':'no-store'}});}
 catch{return Response.json({error:'Ranking temporalmente no disponible.'},{status:503,headers:{'cache-control':'no-store'}});}
}
