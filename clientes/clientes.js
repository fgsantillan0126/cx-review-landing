const names={compliance:'Compliance y Cumplimiento',cx:'Customer Experience',commercial:'Calidad Comercial',operations:'Operaciones E-commerce',technology:'Tecnología y Performance'};
const $=id=>document.getElementById(id),node=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text,...(cls?{className:cls}:{})});
const format=new Intl.NumberFormat('es-AR',{maximumFractionDigits:1,minimumFractionDigits:1});
let token='',reports=[],selected=null;
const evidenceUrls=new Set();
function clearEvidence(){for(const url of evidenceUrls)URL.revokeObjectURL(url);evidenceUrls.clear();}
function evidencePanel(point,body){if(!point.evidence?.length)return;body.append(node('h3','Evidencias compartidas'));for(const file of point.evidence){const box=node('div','','client-evidence'),button=node('button','Ver '+(file.mimeType==='application/pdf'?'PDF':'imagen')+' · '+file.name),preview=node('div','','evidence-preview');button.type='button';button.addEventListener('click',async()=>{if(preview.childElementCount){preview.replaceChildren();return;}const accessAtStart=token,reference=selected.reference;button.disabled=true;try{const res=await api('?reference='+encodeURIComponent(reference)+'&evidence='+encodeURIComponent(file.id));const blob=await res.blob();if(blob.size>8*1024*1024||blob.type!==file.mimeType)throw Error('No se pudo validar el adjunto.');if(!box.isConnected||token!==accessAtStart||selected?.reference!==reference)return;const url=URL.createObjectURL(blob);evidenceUrls.add(url);const media=document.createElement(file.mimeType==='application/pdf'?'iframe':'img');media.src=url;if(media.tagName==='IMG')media.alt=file.name;else media.title='Evidencia PDF: '+file.name;const download=node('a','Descargar '+file.name);download.href=url;download.download=file.name;preview.replaceChildren(media,download);}catch(e){if(box.isConnected&&token===accessAtStart)preview.replaceChildren(node('p',e.message,'muted'));}finally{button.disabled=false;}});box.append(button,node('p',Math.ceil(file.size/1024)+' KB · Archivo compartido por Supervisión','muted'),preview);body.append(box);}}

function message(value){$('status').textContent=value;}
async function api(query=''){const response=await fetch('/api/client-area'+query,{headers:{authorization:'Bearer '+token},cache:'no-store'});if(!response.ok){const d=await response.json().catch(()=>null);throw Error(d?.error||'No se pudo consultar tu información.');}return response;}
function bars(report){$('area-scores').replaceChildren();for(const area of report.areas){const row=node('div','','bar-row'),label=node('div',''),bar=node('div','','bar'),fill=node('i','');label.append(node('span',names[area.key]),node('strong',format.format(area.score)+' / 100'));fill.style.width=area.score+'%';bar.append(fill);row.append(label,bar);$('area-scores').append(row);}}
function renderPoints() {
 clearEvidence();
 if (!selected) return;
 const query = $('search').value.trim().toLocaleLowerCase('es-AR');
 const items = selected.findings.filter(f => (!$('area').value || f.area === $('area').value) &&
   (!$('level').value || f.priority === $('level').value) && [f.evaluation,f.location,f.action].join(' ').toLocaleLowerCase('es-AR').includes(query));
 $('points').replaceChildren();
 $('count').textContent = String(items.length);
 for (const f of items) {
   const card = node('article','','control client-evidence');
   card.append(node('small',names[f.area]+' · '+f.priority),node('p',f.evaluation));
   if (f.location) card.append(node('p',f.location,'muted'));
   if (f.impact) card.append(node('p',f.impact));
   card.append(node('h3','Acción recomendada'),node('p',f.action));
   $('points').append(card);
 }
 if (!items.length) $('points').append(node('p','No hay acciones para esta selección.','empty'));
 evidencePanel(selected,$('points'));
}
function render(){selected=reports.find(r=>r.reference===$('report-select').value)||reports[0];if(!selected)return;$('client-name').textContent=selected.storeName;$('metrics').replaceChildren();for(const [value,label] of [[format.format(selected.score),'Puntaje / 100'],[selected.areas.length,'Áreas incluidas'],[selected.findings.length,'Acciones recomendadas']]){const box=node('div','','metric');box.append(node('strong',value),node('span',label));$('metrics').append(box);}bars(selected);$('summary').textContent=selected.summary;$('history').replaceChildren();for(const report of reports){const row=node('div','','history-row');row.append(node('span',report.reference+' · '+new Date(report.releasedAt.replace(' ','T')+'Z').toLocaleDateString('es-AR')),node('strong',format.format(report.score)+' / 100'));$('history').append(row);}$('area').replaceChildren(new Option('Todas las áreas',''));for(const a of selected.areas)$('area').append(new Option(names[a.key],a.key));renderPoints();}
async function load(){message('Cargando tus informes…');try{reports=(await (await api()).json()).reports;$('report-select').replaceChildren();for(const r of reports)$('report-select').append(new Option(r.reference+' · '+r.storeName,r.reference));$('access').hidden=true;$('workspace').hidden=!reports.length;$('exit').hidden=false;message(reports.length?'':'Todavía no hay informes entregados para este acceso.');render();}catch(e){message(e.message);}}
$('access-key').addEventListener('paste',e=>{
 const pasted=e.clipboardData?.getData('text').replace(/\s/g,'');
 if(pasted && /^[a-f0-9]{64}$/.test(pasted)){e.preventDefault();$('access-key').value=pasted;}
});
$('access-form').addEventListener('submit',e=>{e.preventDefault();token=$('access-key').value.trim();$('access-key').value='';void load();});
$('refresh').addEventListener('click',()=>void load());$('report-select').addEventListener('change',render);for(const id of ['search','area','level'])$(id).addEventListener('input',renderPoints);
$('exit').addEventListener('click',()=>{clearEvidence();token='';reports=[];selected=null;$('workspace').hidden=true;$('access').hidden=false;$('exit').hidden=true;for(const id of ['points','summary','history','area-scores','metrics','client-name','report-select'])$(id).replaceChildren();message('Acceso cerrado.');});
$('document').addEventListener('click',async()=>{if(!selected)return;const tab=window.open('about:blank','_blank');if(!tab){message('Permití abrir la pestaña del informe para continuar.');return;}try{const res=await api('?document='+encodeURIComponent(selected.reference));const html=await res.text(),blob=new Blob([html],{type:'text/html'}),url=URL.createObjectURL(blob);tab.location.href=url;setTimeout(()=>URL.revokeObjectURL(url),120000);}catch(e){tab.close();message(e.message);}});
const fragment=new URLSearchParams(location.hash.slice(1)),key=fragment.get('access');if(key&&/^[a-f0-9]{64}$/.test(key)){token=key;history.replaceState(null,'',location.pathname);void load();}
