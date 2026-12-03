import {sections} from './report-sections.js';

function pageUrl(value) {
  try {
    const u = new URL(value);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) return '';
    return u.origin + u.pathname;
  } catch { return ''; }
}

export function clientResults(report, files, releasedAt) {
  const areas = report.areas.map(({key, score}) => {
    const profile = sections[key];
    const results = report.points.filter(p => p.area === key).sort((a,b) => a.number-b.number).map(p => {
      const clean = value => String(value || '').replaceAll(new RegExp(p.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'este aspecto');
      return {
        score:p.level, observation:clean(p.observation), finding:clean(p.evaluation), action:clean(p.action),
        location:pageUrl(p.url), critical:p.level===1 || (p.level===2 && /^(alto|alta|cr[ií]tic[oa])$/i.test(p.severity)),
        evidence:files.filter(f=>f.control_id===p.id && f.reference===report.reference).map(f=>({
          id:f.evidence_id,name:f.mime_type==='application/pdf'?'Documento compartido':'Imagen compartida',mimeType:f.mime_type,size:f.size_bytes
        }))
      };
    });
    return {key,score,role:profile.role,do:profile.do,avoid:profile.avoid,results};
  });
  return {reference:report.reference,storeName:report.storeName,score:report.score,areas,releasedAt};
}
