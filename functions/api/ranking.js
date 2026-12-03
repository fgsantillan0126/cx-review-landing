import {publishedStores} from '../_lib/public-ranking.js';
import {digest} from './client-area.js';

const version='2026-12-03';
const headers={'cache-control':'private, no-store','vary':'Cookie','x-content-type-options':'nosniff'};
const reply=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
async function registered(request,db){
 const key=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-ranking=([a-f0-9]{64})(?:;|$)/)?.[1];
 return key && await db.prepare("SELECT 1 FROM ranking_registrations WHERE access_hash=? AND withdrawn_at IS NULL AND expires_at>CURRENT_TIMESTAMP").bind(await digest(key)).first();
}
export async function onRequestGet({request,env}){
 try{
  const unlocked=Boolean(await registered(request,env.CXR_COMMERCE_DB));
  const stores=await publishedStores(env);
  const ranked=stores.map((store,i)=>({...store,position:i+1}));
  return reply({stores:unlocked?ranked:ranked.slice(10),total:ranked.length,unlocked});
 }catch{return reply({error:'Ranking temporalmente no disponible.'},503);}
}
export async function onRequestPost({request,env}){
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'Origen inválido.'},403);
 const raw=await request.text();if(raw.length>2048)return reply({error:'Solicitud demasiado extensa.'},413);
 let b;try{b=JSON.parse(raw);}catch{return reply({error:'Datos inválidos.'},400);}
 const str=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():'';
 const name=str(b?.name,140),email=str(b?.email,160).toLowerCase(),phone=str(b?.phone,32);
 if(!name||!/^\S+@\S+\.\S+$/.test(email)||(b?.phone&&!/^[+\d() .-]{6,32}$/.test(phone))||b?.accepted!==true||b?.marketing!==true)return reply({error:'Revisá los datos y las dos aceptaciones.'},400);
 const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 await env.CXR_COMMERCE_DB.prepare("INSERT INTO ranking_registrations(id,full_name,email,phone,consent_version,access_hash,expires_at) VALUES(?,?,?,?,?,?,datetime('now','+30 days'))").bind(crypto.randomUUID(),name,email,phone,version,await digest(key)).run();
 return reply({ok:true},200,{'set-cookie':'__Host-ranking='+key+'; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax'});
}
