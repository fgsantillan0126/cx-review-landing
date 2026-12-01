export const areaNames = {compliance:'Cumplimiento', cx:'Experiencia de compra', commercial:'Calidad comercial', operations:'Operaciones', technology:'Tecnología'};

function publicLocation(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return '';
    return url.origin + url.pathname;
  } catch { return ''; }
}

export function ownerReport(source, files = []) {
  const findings = new Map();
  const attachments = files.filter(f => f.reference === source.reference);
  for (const p of [...source.points].sort((a,b) => a.level - b.level || a.number - b.number)) {
    if (p.level >= 5) continue;
    const location = publicLocation(p.url);
    const key = JSON.stringify([p.area,p.evaluation,p.action,location]);
    if (!findings.has(key)) findings.set(key, {
      area:p.area, evaluation:p.evaluation, action:p.action, location,
      impact:p.impact && !/^(El banco|El nivel|No cuantificable)/i.test(p.impact) ? p.impact : '',
      priority:p.level <= 2 ? 'Prioritaria' : p.level === 3 ? 'Programada' : 'Mejora'
    });
  }
  const items = [...findings.values()];
  const first = items[0];
  const summary = first ? 'Primera acción recomendada en ' + areaNames[first.area] + ': ' + first.action : 'La evaluación aprobada no identificó acciones correctivas.';
  return {reference:source.reference,storeName:source.storeName,approvedAt:source.approvedAt,score:source.score,areas:source.areas,summary,findings:items,
    evidence:attachments.map(f=>({id:f.evidence_id,name:f.mime_type==='application/pdf'?'Documento compartido':'Imagen compartida',mimeType:f.mime_type,size:f.size_bytes}))};
}

const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function ownerDocument(report) {
  const score = n => Number(n).toLocaleString('es-AR',{maximumFractionDigits:1});
  const areas = report.areas.map(a=>'<li><span>'+escape(areaNames[a.key])+'</span><meter min="0" max="100" value="'+Number(a.score)+'"></meter><b>'+score(a.score)+'</b></li>').join('');
  const details = report.areas.map(a=>{
    const rows = report.findings.filter(f=>f.area===a.key);
    if (!rows.length) return '';
    return '<section><h2>'+escape(areaNames[a.key])+'</h2>'+rows.map(f=>'<article><strong>'+escape(f.priority)+'</strong><p>'+escape(f.evaluation)+'</p>'+(f.location?'<p class="url">'+escape(f.location)+'</p>':'')+(f.impact?'<p>'+escape(f.impact)+'</p>':'')+'<p class="action"><b>Acción recomendada</b><br>'+escape(f.action)+'</p></article>').join('')+'</section>';
  }).join('');
  return '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Informe ejecutivo · '+escape(report.storeName)+'</title><style>@page{size:A4;margin:18mm}*{box-sizing:border-box}body{max-width:840px;margin:0 auto;padding:32px;color:#102e48;font:16px/1.5 Arial,sans-serif}header{border-top:6px solid #123951;border-bottom:1px solid #b9cbd1;padding:22px 0}header b,strong{color:#006a62}h1{font-size:clamp(32px,5vw,52px);line-height:1.06;margin:12px 0}h2{font-size:23px;margin:32px 0 10px;break-after:avoid}ul{padding:0}li{display:grid;grid-template-columns:minmax(100px,1fr) minmax(50px,2fr) 4ch;align-items:center;gap:12px;border-bottom:1px solid #dae4e7;padding:5px 0}meter{width:100%;height:12px;accent-color:#00776a}li b{text-align:right}article{border-top:1px solid #a6bec5;padding:14px 0;break-inside:avoid}p{margin:8px 0;overflow-wrap:anywhere}.action{border-left:3px solid #00776a;padding-left:12px}.url,small{color:#435d69}.score{font-size:32px}footer{border-top:1px solid #bdcdd1;margin-top:32px;padding-top:10px}@media print{body{padding:0;font-size:10.5pt}header{padding:5px 0 8px}h1{font-size:28pt;margin:5px 0}h2{font-size:15pt;margin:15px 0 5px}article{padding:8px 0}p{margin:4px 0}li{padding:3px 0}footer{margin-top:15px}}</style><header><b>CX-Review</b><h1>'+escape(report.storeName)+'</h1><p>Informe ejecutivo de comercio electrónico</p><small>'+escape(report.reference)+' · '+escape((report.approvedAt||'').slice(0,10))+'</small></header><main><h2>Resultado de la tienda</h2><b class="score">'+score(report.score)+' / 100</b><ul>'+areas+'</ul><h2>Prioridad de gestión</h2><p>'+escape(report.summary)+'</p>'+details+(report.findings.some(f=>f.area==='compliance')?'<p><small>Los aspectos normativos identificados requieren validación jurídica profesional.</small></p>':'')+'</main><footer>CX-Review · '+escape(report.reference)+'</footer></html>';
}
