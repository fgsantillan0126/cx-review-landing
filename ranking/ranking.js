const format=new Intl.NumberFormat('es-AR',{minimumFractionDigits:1,maximumFractionDigits:1});
const search=document.querySelector('#store-search'),status=document.querySelector('#ranking-status'),results=document.querySelector('#ranking-results');
const node=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text,...(cls?{className:cls}:{})});
function lockedRow(position){
 const item=node('li','','ranking-row ranking-locked');
 item.value=position;
 item.setAttribute('aria-label','Puesto '+position+'. Desbloqueá el Top 10 para ver la tienda.');
 const place=node('span',String(position),'ranking-position');
 const brand=node('span','','rank-mask rank-mask-brand');
 const score=node('span','','rank-mask rank-mask-score');
 for(const part of [place,brand,score])part.setAttribute('aria-hidden','true');
 item.append(place,brand,score);
 return item;
}
function render(stores){
 results.replaceChildren();const query=search.value.trim().toLocaleLowerCase('es-AR');
 if(!unlocked && !query){
  for(let position=1;position<=Math.min(10,total);position++)results.append(lockedRow(position));
 }
 for(const store of stores){
  const score=format.format(store.score);const position=store.position;if(limit&&position>limit)continue;
  if(!(store.name+' '+store.url).toLocaleLowerCase('es-AR').includes(query))continue;
  const item=node('li','','ranking-row');item.value=position;
  const place=node('span',String(position),'ranking-position');place.setAttribute('aria-label','Puesto '+position);
  const storeLink=node('a','','ranking-store');storeLink.href=store.url;storeLink.target='_blank';storeLink.rel='noopener noreferrer';storeLink.append(node('strong',store.name),node('span',store.url));
  const result=node('strong',score+'/100','ranking-score');
  const unlock=node('a','Ver resultados','ranking-unlock');unlock.href='/ranking/informe/?informe='+encodeURIComponent(store.key);unlock.setAttribute('aria-label','Ver resultados de '+store.name);
  item.append(place,storeLink,result,unlock);results.append(item);
 }
 status.textContent=total===0?'Todavía no hay auditorías publicadas.':results.children.length===0?(unlocked?'No encontramos tiendas para esta búsqueda.':'Sin coincidencias entre los puestos visibles.'):'';
}
let limit=0,stores=[],total=0,unlocked=false;
const access=document.querySelector('#rank-access'),form=document.querySelector('#rank-form'),message=document.querySelector('#rank-message');
async function load(){
 try{const response=await fetch('/api/ranking',{cache:'no-store'});if(!response.ok)throw Error();
 ({stores,total,unlocked}=await response.json());render(stores);search.disabled=false;access.hidden=unlocked||total===0;
 }catch{results.replaceChildren();status.textContent='El ranking no está disponible. Volvé a intentar en unos minutos.';}
}
document.querySelector('#rank-limit').addEventListener('change',event=>{limit=Number(event.target.value);render(stores);});
search.addEventListener('input',()=>render(stores));
form.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;
 try{const data=Object.fromEntries(new FormData(form));const r=await fetch('/api/ranking',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...data,accepted:true,marketing:true})});if(!r.ok)throw Error((await r.json()).error);await load();}
 catch(error){message.textContent=error.message||'No se pudo completar el registro.';}finally{button.disabled=false;}
});void load();