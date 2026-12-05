import {gauge} from '/assets/report-charts.js';
const names={compliance:'Compliance y Cumplimiento',cx:'Customer Experience',commercial:'Calidad Comercial',operations:'Operaciones E-commerce',technology:'Tecnología y Performance'};
const $=id=>document.getElementById(id),node=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text,...(cls?{className:cls}:{})});
const format=new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
let email='',token='',reports=[],selected=null;
const evidenceUrls=new Set();
function clearEvidence(){for(const url of evidenceUrls)URL.revokeObjectURL(url);evidenceUrls.clear();}
function evidencePanel(point,body){if(!point.evidence?.length)return;body.append(node('h3','Evidencias compartidas'));for(const file of point.evidence){const box=node('div','','client-evidence'),button=node('button','Ver '+(file.mimeType==='application/pdf'?'PDF':'imagen')+' · '+file.name),preview=node('div','','evidence-preview');button.type='button';button.addEventListener('click',async()=>{if(preview.childElementCount){preview.replaceChildren();return;}const accessAtStart=token,reference=selected.reference;button.disabled=true;try{const res=await api('?reference='+encodeURIComponent(reference)+'&evidence='+encodeURIComponent(file.id));const blob=await res.blob();if(blob.size>8*1024*1024||blob.type!==file.mimeType)throw Error('No se pudo validar el adjunto.');if(!box.isConnected||token!==accessAtStart||selected?.reference!==reference)return;const url=URL.createObjectURL(blob);evidenceUrls.add(url);const media=document.createElement(file.mimeType==='application/pdf'?'iframe':'img');media.src=url;if(media.tagName==='IMG')media.alt=file.name;else media.title='Evidencia PDF: '+file.name;const download=node('a','Descargar '+file.name);download.href=url;download.download=file.name;preview.replaceChildren(media,download);}catch(e){if(box.isConnected&&token===accessAtStart)preview.replaceChildren(node('p',e.message,'muted'));}finally{button.disabled=false;}});box.append(button,node('p',Math.ceil(file.size/1024)+' KB · Archivo compartido por Supervisión','muted'),preview);body.append(box);}}

function message(value){$('status').textContent=value;}
async function api(query=''){const response=await fetch('/api/client-area'+query,{headers:{authorization:'Bearer '+token,'x-client-email':email},cache:'no-store'});if(!response.ok){const d=await response.json().catch(()=>null);throw Error(d?.error||'No se pudo consultar tu información.');}return response;}

function titleBlock(title,body,target){
 target.append(node('h3',title),node('p',body));
}
function summary(){
 const panel=$('panel'), top=node('div','','summary-banner'),heading=node('div','');
 heading.append(node('h2','Resumen ejecutivo'),node('strong',format.format(selected.score)+' / 100'));
 top.append(heading);panel.append(top);
 const cards=node('div','','gauges');
 for(const a of selected.areas){
   const card=node('button','','gauge-link');
   card.innerHTML=gauge(a.key,a.score);
   card.addEventListener('click',()=>showArea(a.key,true));cards.append(card);
 }
 panel.append(cards,node('h3','Prioridades de gestión'));
 const priorities=selected.areas.flatMap(a=>a.results.map((r,i)=>({a,r,i}))).filter(x=>x.r.score<5).sort((x,y)=>Number(y.r.critical)-Number(x.r.critical)||x.r.score-y.r.score).slice(0,3);
 const list=node('div','','priorities');for(const {a,r,i} of priorities){
   const btn=node('button','','priority');btn.append(node('b',names[a.key]),node('span',r.action||r.finding));btn.onclick=()=>{showArea(a.key);$('result-'+i).click();$('result-'+i).focus();};list.append(btn);
 }
 panel.append(priorities.length?list:node('p','Sin acciones correctivas prioritarias.'));
}
function showArea(key,focus=false){
 clearEvidence();
 for(const btn of $('tabs').children)btn.setAttribute('aria-pressed',String(btn.dataset.area===key));
 if(focus)Array.from($('tabs').children).find(b=>b.dataset.area===key)?.focus();
 const panel=$('panel');panel.replaceChildren();
 if(!key){summary();return;}
 const area=selected.areas.find(a=>a.key===key);
 const head=node('div','','area-heading');
 head.append(node('h2',names[key]),node('b',format.format(area.score)+' / 100'));
 const grid=node('div','','result-grid'),detail=node('aside','','detail'),body=node('div','','area-body');
 detail.id='result-detail';let open=-1;
 function intro(){
   const photo=node('img','');photo.src='/assets/report-photography/'+key+'.jpg';photo.alt='';
   detail.replaceChildren(photo,node('p',area.role));titleBlock('Qué hacer',area.do,detail);titleBlock('Qué evitar',area.avoid,detail);
 }
 intro();
 for(const [i,r] of area.results.entries()){
   const label='Resultado '+String(i+1).padStart(2,'0'),btn=node('button','','point');btn.id='result-'+i;
   btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls',detail.id);
   const snippet=node('span',r.observation||r.finding);btn.append(node('small',String(i+1).padStart(2,'0')),snippet,node('b',r.score+'/5'));
   if(r.critical){btn.classList.add('critical');btn.setAttribute('aria-label',label+' crítico. '+snippet.textContent+' · '+r.score+' sobre 5');}
   btn.onclick=()=>{
     clearEvidence();if(open>=0)$('result-'+open).setAttribute('aria-expanded','false');
     if(open===i){open=-1;intro();return;}
     open=i;btn.setAttribute('aria-expanded','true');detail.replaceChildren(node('h3',label+' · '+r.score+'/5'+(r.critical?' · Crítico':'')));
     titleBlock('Observación',r.observation||'Sin observación registrada.',detail);titleBlock('Hallazgo',r.finding,detail);
     if(r.action)titleBlock('Acción recomendada',r.action,detail);
     if(r.location){const link=node('a',r.location);link.href=r.location;link.target='_blank';link.rel='noopener noreferrer';detail.append(node('h3','Página evaluada'),link);}
     if(r.evidence.length)evidencePanel(r,detail);else detail.append(node('p','Sin evidencia compartida.','muted'));
     detail.scrollTop=0;
     if(matchMedia('(max-width:760px)').matches)detail.scrollIntoView({block:'start'});
   };grid.append(btn);
 }
 body.append(grid,detail);panel.append(head,body);
}
function render(){
 selected=reports.find(r=>r.reference===$('report-select').value)||reports[0];if(!selected)return;
 $('client-name').textContent=selected.storeName;$('report-date').textContent='Entrega · '+String(selected.releasedAt).slice(0,10).split('-').reverse().join('/');
 $('tabs').replaceChildren();for(const key of ['',...selected.areas.map(a=>a.key)]){
   const tab=node('button',key?names[key]:'Resumen ejecutivo');tab.dataset.area=key;tab.onclick=()=>showArea(key);$('tabs').append(tab);
 }
 showArea('');
}
let loadNumber=0;
async function load(){const attempt=++loadNumber;message('Cargando tus informes…');try{const data=await (await api()).json();if(attempt!==loadNumber)return;reports=data.reports;$('report-select').replaceChildren();for(const r of reports)$('report-select').append(new Option(r.reference+' · '+r.storeName,r.reference));$('access').hidden=true;$('workspace').hidden=!reports.length;$('exit').hidden=false;message(reports.length?'':'Todavía no hay informes entregados para este acceso.');render();}catch(e){if(attempt!==loadNumber)return;clearEvidence();reports=[];selected=null;$('panel').replaceChildren();$('workspace').hidden=true;$('access').hidden=false;message(e.message);}}
$('access-key').addEventListener('paste',e=>{
 const pasted=e.clipboardData?.getData('text').replace(/\s/g,'');
 if(pasted && /^[a-f0-9]{64}$/.test(pasted)){e.preventDefault();$('access-key').value=pasted;}
});
$('access-form').addEventListener('submit',e=>{e.preventDefault();email=$('access-email').value.trim().toLowerCase();token=$('access-key').value.trim();$('access-key').value='';void load();});
$('refresh').addEventListener('click',()=>void load());$('report-select').addEventListener('change',render);
$('exit').addEventListener('click',()=>{++loadNumber;clearEvidence();token='';email='';$('access-email').value='';reports=[];selected=null;$('workspace').hidden=true;$('access').hidden=false;$('exit').hidden=true;for(const id of ['panel','tabs','client-name','report-date','report-select'])$(id).replaceChildren();message('Acceso cerrado.');});
$('document').addEventListener('click',async()=>{if(!selected)return;const tab=window.open('about:blank','_blank');if(!tab){message('Permití abrir la pestaña del informe para continuar.');return;}try{const res=await api('?document='+encodeURIComponent(selected.reference));const html=await res.text(),blob=new Blob([html],{type:'text/html'}),url=URL.createObjectURL(blob);tab.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),120000);}catch(e){tab.close();message(e.message);}});
const fragment=new URLSearchParams(location.hash.slice(1)),key=fragment.get('access');if(key&&/^[a-f0-9]{64}$/.test(key)){$('access-key').value=key;history.replaceState(null,'',location.pathname);$('access-email').focus();}
