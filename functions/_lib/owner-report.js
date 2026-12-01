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
