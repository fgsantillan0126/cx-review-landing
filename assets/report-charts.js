const names={compliance:'Compliance y cumplimiento',cx:'Customer Experience',technology:'Tecnología y performance',commercial:'Calidad comercial',operations:'Operaciones e-commerce'};
export function auditDay(value,reference){
 const date=value?.match(/^(\d{4}-\d{2}-\d{2})/)?.[1];
 if(date)return date;
 const match=reference?.match(/^AUD-(\d{4})(\d{2})(\d{2})-/);
 return match?match.slice(1,4).join('-'):'';
}
export const formatDay=day=>day?day.split('-').reverse().join('/'):'';
export function siteLabel(value){
 try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.hostname:'';}catch{return '';}
}
const gaugePoint=(score,r)=>{const a=Math.PI*(1-score/100);return [100+r*Math.cos(a),99-r*Math.sin(a)].map(n=>n.toFixed(2)).join(' ');};
export function gauge(area,score){
 const colors=['#ba3b36','#db7137','#e3ac36','#92ae4c','#258263'];
 const arcs=colors.map((color,i)=>'<path d="M '+gaugePoint(i*20,83)+' A 83 83 0 0 1 '+gaugePoint((i+1)*20,83)+'" stroke="'+color+'" stroke-width="18" fill="none"/>').join('');
 const needle='<path d="M 100 99 L '+gaugePoint(Math.max(0,Math.min(100,score)),84)+'" stroke="#122e47" stroke-width="4" stroke-linecap="round"/><circle cx="100" cy="99" r="6" fill="#122e47"/>';
 return '<figure class="gauge"><svg aria-hidden="true" viewBox="0 0 200 109">'+arcs+needle+'</svg><figcaption>'+names[area]+'</figcaption><strong>'+score.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})+' / 100</strong></figure>';
}
export function trend(key,current,day,history=[]){
 if(!day)return '';
 const points=history.filter(p=>p.day && p.day<=day && Number.isFinite(p.areas?.find(a=>a.key===key)?.score)).slice(-5)
 .map(p=>({day:p.day,score:p.areas.find(a=>a.key===key).score}));
 if(!points.length)return '';
 points.push({day,score:current});
 const x=i=>7+86*i/(points.length-1),y=v=>58-v*.43;
 const line=points.map((p,i)=>x(i)+','+y(p.score)).join(' ');
 return '<div class="trend"><h3>Evolución del área</h3><svg aria-hidden="true" viewBox="0 0 100 64" preserveAspectRatio="none"><polyline points="'+line+'" fill="none" stroke="#087c70" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div>'+points.map((p,i)=>'<span style="left:'+x(i)+'%"><b>'+p.score.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2})+'/100</b> · '+formatDay(p.day)+'</span>').join('')+'</div></div>';
}
