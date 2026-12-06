import { analyze, analyzeBatch, address, exportHistory, markdown, uint, verifyLicense,
  type AuditEntry, type License, type Options, type Report } from '../../core/src/index.js';
import config from '../merchant.json';
import { samples } from './samples.js';

const el = <T extends HTMLElement=HTMLElement>(id:string) => document.getElementById(id) as T;
const input = (id:string) => el<HTMLInputElement | HTMLTextAreaElement>(id);
const storage = chrome.storage.local;
let license: License|null = null;
let policy: Options = {};
let current: Report|null = null;
let batch: Report[] = [];
let page = 'inspect';
let initialized = false;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;
const defaultThreshold = (1n<<128n).toString();
const message = (s:string) => { el('status').textContent=s; el('status').hidden=!s; };
function item(tag:string, text:string) {
  const node=document.createElement(tag); node.textContent=text; return node;
}
function policyFrom(trusted:string, threshold:string, days:string, verifier:string): Options {
  const trustedSpenders=trusted.split(/[\s,]+/).filter(Boolean).map(address);
  if (trustedSpenders.length>256) throw Error('Use up to 256 trusted spenders.');
  const hugeAllowance=uint(threshold).toString(), deadlineDays=Number(days);
  if (hugeAllowance==='0' || !Number.isInteger(deadlineDays) || deadlineDays<1 || deadlineDays>36500)
    throw Error('Enter a positive allowance and a deadline from 1–36500 days.');
  return {trustedSpenders,hugeAllowance,deadlineDays,...(verifier.trim() ? {expectedVerifier:address(verifier.trim())} : {})};
}
function activePolicy() {
  return license && (!license.exp || license.exp>Date.now()/1000) ? policy : {};
}
function inspect() {
  const data=input('payload').value;
  current = data.trim() ? analyze(data,activePolicy()) : null;
  el('verdict').hidden=!current; el('inspection-detail').hidden=!current; el('empty').hidden=!!current;
  document.querySelectorAll<HTMLButtonElement>('#samples button').forEach((b,i)=>b.setAttribute('aria-pressed',String(data===samples[i].payload)));
  if (!current) return;
  const r=current;
  el('verdict').dataset.tone = r.riskScore>=65 ? 'red' : r.riskScore>=35 ? 'amber' : 'green';
  el('badge').textContent=r.riskLevel; el('action').textContent=r.action;
  el('score').textContent=String(r.riskScore); el('bars').style.width=r.riskScore+'%';
  el('summary').textContent=r.plainEnglishSummary; el('format').textContent=samples.some(s=>s.payload===data) ? 'Sample / '+r.format : r.format;
  el('coverage').textContent=r.coverage==='partial' ? 'Partial decode' : 'Local decode';
  el('fields').replaceChildren(...Object.entries(r.decoded).flatMap(([k,v])=>[item('dt',k),item('dd',v)]));
  el('findings').replaceChildren(...r.findings.map(f=>item('li',f.id+' · '+f.detail)));
  el('checklist').replaceChildren(...r.safetyChecklist.map(c=>item('li',c)));
}
function reviewRow(r:Report, label:string) {
  const details=document.createElement('details');
  details.append(item('summary',label+' · '+r.riskLevel+' · '+r.action),item('p',r.plainEnglishSummary));
  const dl=document.createElement('dl');
  for(const [k,v] of Object.entries(r.decoded)) dl.append(item('dt',k),item('dd',v));
  details.append(dl,item('p',r.safetyChecklist.join(' ')));
  return details;
}
async function history():Promise<AuditEntry[]> { return (await storage.get('history')).history ?? []; }
async function showHistory() {
  const entries=license ? await history() : [];
  el('history-info').textContent=license ? (entries.length ? entries.length+' of 100 saved inspections.' : 'Save an inspection to start your local history.') :
    'Pro lets you save inspections and export audit history as CSV or JSON.';
  el('entries').replaceChildren(...entries.map(e=>reviewRow(e.report,new Date(e.time).toLocaleString())));
}
function updateLicenseUI() {
  el('tier').textContent=license ? 'Pro active' : 'Free';
  el<HTMLFieldSetElement>('policy').disabled=!license;
  el<HTMLFieldSetElement>('batch-tools').disabled=!license;
  el('deactivate').hidden=!license;
  el('save').textContent=license ? 'Save to history' : 'Save to history · Pro';
  if(!license) resetBatch();
}
async function sync() {
  const state=await storage.get(['license','policy']);
  license=await verifyLicense(state.license ?? '');
  clearTimeout(expiryTimer);
  if(license?.exp) expiryTimer=setTimeout(()=>void sync().catch(showError),Math.min(2147483647,Math.max(1,license.exp*1000-Date.now())));
  const p=state.policy ?? {};
  policy=policyFrom((p.trustedSpenders ?? []).join('\n'),p.hugeAllowance ?? defaultThreshold,String(p.deadlineDays ?? 365),p.expectedVerifier ?? '');
  input('trusted').value=policy.trustedSpenders!.join('\n'); input('threshold').value=policy.hugeAllowance!;
  input('days').value=String(policy.deadlineDays); input('verifier').value=policy.expectedVerifier ?? '';
  updateLicenseUI(); inspect(); if(page==='history') await showHistory();
}
async function navigate(next:string) {
  page=next; message('');
  for (const id of ['inspect','history','settings']) el(id).hidden=id!==next;
  document.querySelectorAll<HTMLButtonElement>('nav button').forEach(b=>{
    if(b.dataset.page===next) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
  });
  if(next==='history') await showHistory();
  window.scrollTo(0,0);
}
async function pro() {
  const state=await storage.get('license');
  if(await verifyLicense(state.license ?? '')) return true;
  license=null; updateLicenseUI(); inspect(); await navigate('settings'); message('Activate Pro to use this feature.');
  return false;
}
async function save(reports:Report[]) {
  await navigator.locks.request('tx-shield-history',async()=>{
    const time=new Date().toISOString(), entries=[...reports.map(report=>({time,report})),...await history()].slice(0,100);
    // Keep well below chrome.storage.local quota, including older Chrome releases.
    const bytes=(value:unknown)=>new TextEncoder().encode(JSON.stringify(value)).length;
    let size=0, count=0;
    for(const e of entries) { size+=bytes(e)+1; if(size>3500000) break; count++; }
    if(count<reports.length) throw Error('This batch exceeds the local history size limit. Save fewer inspections.');
    await storage.set({history:entries.slice(0,count)});
  });
  message('Saved '+reports.length+' inspection'+(reports.length===1 ? '.' : 's.'));
}
function resetBatch() {batch=[];el('batch-results').replaceChildren();el('save-batch').hidden=true;}
function showError(e:unknown) {message(e instanceof Error ? e.message : 'Operation could not be completed.');}
function click(id:string,fn:()=>unknown) {
  el(id).addEventListener('click',()=>{if(initialized) void Promise.resolve().then(fn).catch(showError);});
}
for(const sample of samples) {
  const b=item('button',sample.label);
  b.addEventListener('click',()=>{input('payload').value=sample.payload;message('');inspect();});
  el('samples').append(b);
}
document.querySelectorAll<HTMLButtonElement>('nav button').forEach(b=>b.onclick=()=>void navigate(b.dataset.page!).catch(showError));
input('payload').addEventListener('input',()=>{message('');inspect();});
input('batch').addEventListener('input',resetBatch);
click('clear-input',()=>{input('payload').value='';message('');inspect();input('payload').focus();});
click('copy',async()=>{if(current) {await navigator.clipboard.writeText(markdown(current));message('Markdown audit note copied.');}});
click('save',async()=>{if(await pro() && current) await save([current]);});
const merchant: {
  checkoutUrl?: string; paddleCheckout?: string; paypalEnabled?: boolean; fulfillmentContact: string;
  usdc: {network: string; token: string; recipient: string}[];
} = config;
for (const [id, url] of [['checkout', merchant.checkoutUrl], ['paddle', merchant.paddleCheckout]] as const) {
  if (url) {
    el(id).hidden = false;
    click(id, () => chrome.tabs.create({url}));
  }
}
el('paypal-info').hidden = !(merchant.checkoutUrl && merchant.paypalEnabled);
for (const route of merchant.usdc) {
  const details = document.createElement('details');
  const tokenLabel = route.network === 'Solana mainnet' ? 'USDC mint' : 'USDC contract';
  const rows = [['Network', route.network], ['Amount', '39 USDC'], [tokenLabel, route.token], ['Recipient', route.recipient]];
  const fields = document.createElement('dl');
  fields.append(...rows.flatMap(([label, value]) => [item('dt', label), item('dd', value)]));
  const copy = item('button', 'Copy ' + route.network + ' details');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(rows.map(([k, v]) => k + ': ' + v).join('\n'));
      message(route.network + ' payment details copied.');
    } catch (error) { showError(error); }
  });
  details.append(item('summary', '39 USDC on ' + route.network), fields, copy);
  el('usdc-routes').append(details);
}
if (merchant.usdc.length) {
  el('usdc-routes').append(item('p', 'After payment, email support with the network, transaction hash or signature, and delivery email.'));
}
el('fulfillment').textContent = merchant.fulfillmentContact
  ? 'Support and license delivery: ' + merchant.fulfillmentContact + '. The seller checks the payment and emails your offline license.'
  : 'Contact the seller for license support.';
el('support').hidden = !merchant.fulfillmentContact;
click('support', async () => {
  await navigator.clipboard.writeText(merchant.fulfillmentContact);
  message('Support email copied.');
});
click('activate',async()=>{
  const token=input('license').value.trim();
  if(!await verifyLicense(token)) throw Error('License verification failed. Check the complete key and its expiry.');
  await storage.set({license:token});input('license').value='';await sync();message('Pro activated on this device.');
});
click('deactivate',async()=>{await storage.remove('license');await sync();message('License removed from this device.');});
click('apply',async()=>{
  if(!await pro()) return;
  const next=policyFrom(input('trusted').value,input('threshold').value,input('days').value,input('verifier').value);
  await storage.set({policy:next});resetBatch();await sync();message('Inspection policy saved.');
});
click('run-batch',async()=>{
  if(!await pro()) return;
  resetBatch();batch=analyzeBatch(input('batch').value,activePolicy());
  el('batch-results').replaceChildren(...batch.map((r,i)=>reviewRow(r,'Payload '+(i+1))));
  el('save-batch').hidden=false;message('Inspected '+batch.length+' payloads.');
});
click('save-batch',async()=>{if(await pro() && batch.length) await save(batch);});
for(const format of ['csv','json'] as const) click(format,async()=>{
  if(!await pro()) return;
  const entries=await history();
  if(!entries.length) throw Error('Save an inspection before exporting.');
  const url=URL.createObjectURL(new Blob([exportHistory(entries,format)],{type:format==='csv'?'text/csv':'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='tx-shield-audit.'+format;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);message('Exported '+entries.length+' inspections.');
});
click('clear-history',async()=>{
  if(!(await history()).length) {message('History is empty.');return;}
  if(!confirm('Permanently clear all saved inspections on this device?')) return;
  await navigator.locks.request('tx-shield-history',()=>storage.remove('history'));await showHistory();message('History cleared.');
});
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local') return;
  if(changes.license || changes.policy) {resetBatch();void sync().catch(showError);}
  else if(changes.history && page==='history') void showHistory().catch(showError);
});
input('payload').value=samples[0].payload;inspect();
void sync().then(()=>{initialized=true;}).catch(showError);
