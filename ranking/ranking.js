const format=new Intl.NumberFormat('es-AR',{minimumFractionDigits:1,maximumFractionDigits:1});
const search=document.querySelector('#store-search'),status=document.querySelector('#ranking-status'),results=document.querySelector('#ranking-results');
const node=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text,...(cls?{className:cls}:{})});
function render(stores){
 results.replaceChildren();const query=search.value.trim().toLocaleLowerCase('es-AR');let previous,position;
 for(const [index,store] of stores.entries()){
  const score=format.format(store.score);if(previous!==score)position=index+1;previous=score;
  if(!(store.name+' '+store.url).toLocaleLowerCase('es-AR').includes(query))continue;
  const item=node('li','','ranking-row');item.value=position;
  const place=node('span',String(position),'ranking-position');place.setAttribute('aria-label','Puesto '+position);
  const storeLink=node('a','','ranking-store');storeLink.href=store.url;storeLink.target='_blank';storeLink.rel='noopener noreferrer';storeLink.append(node('strong',store.name),node('span',store.url));
  const result=node('strong',score+'/100','ranking-score');
  const unlock=node('a','Ver resultados','ranking-unlock');unlock.href='/ranking/informe/?informe='+encodeURIComponent(store.key);unlock.setAttribute('aria-label','Ver resultados de '+store.name);
  item.append(place,storeLink,result,unlock);results.append(item);
 }
 status.textContent=stores.length===0?'Todavía no hay auditorías publicadas.':results.children.length===0?'No encontramos tiendas para esta búsqueda.':'';
}
async function load(){try{const r=await fetch('/api/ranking');if(!r.ok)throw Error();const {stores}=await r.json();render(stores);search.disabled=false;search.addEventListener('input',()=>render(stores));}catch{results.replaceChildren();status.textContent='El ranking no está disponible en este momento. Volvé a intentar más tarde.';}}
void load();
