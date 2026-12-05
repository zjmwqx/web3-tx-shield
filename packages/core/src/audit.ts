import type { Report } from './risk.js';
export interface AuditEntry { time: string; report: Report }
function literal(s: string) {
  return s.replace(/[\x00-\x1f\x7f]/g,' ').replace(/[\\`*_{}\[\]()<>#!|~]/g,'\\$&');
}
export function markdown(r: Report): string {
  return ['## TX Shield audit', '', literal(r.action)+' · '+r.format, '**'+r.riskLevel+'** · '+r.riskScore+'/100 · '+r.coverage,
    '',literal(r.plainEnglishSummary),'',...Object.entries(r.decoded).map(([k,v])=>'- '+literal(k)+': '+literal(v)),
    '', 'Matched rules: '+(r.ruleIds.join(', ') || 'none'), '', ...r.safetyChecklist.map(c=>'- [ ] '+literal(c))].join('\n');
}
export function exportHistory(entries: AuditEntry[], format: 'json'|'csv') {
  if (format==='json') return JSON.stringify(entries,null,2);
  function cell(value: string) {
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? "'"+value : value;
    return '"'+safe.replace(/"/g,'""')+'"';
  }
  const rows = entries.map(({time,report:r})=>[time,r.format,r.action,r.coverage,String(r.riskScore),r.riskLevel,
    r.plainEnglishSummary,JSON.stringify(r.decoded),r.ruleIds.join(' '),r.safetyChecklist.join(' | ')]);
  return [['time','format','action','coverage','score','level','summary','decoded','rules','checklist'],...rows]
    .map(row=>row.map(cell).join(',')).join('\r\n');
}
