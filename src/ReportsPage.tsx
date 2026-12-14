import { useMemo, useState } from 'react';
import { getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';
import { platformGroup, summarizeInventory, primaryUserKey, rawField } from './inventoryIntelligence';
import type { InventorySummary } from './inventoryIntelligence';
import type { Device } from './types';

type Props={devices:Device[];demoMode:boolean;summary?:InventorySummary;assessmentTime?:number;scopeLabel?:string};
type Metric={label:string;value:string;detail:string};
type Row=[string,number];
type ReportSection={id:string;title:string;description:string;narrative:string;metrics:Metric[];charts:{label:string;rows:Row[];total:number}[]};
const fmt=(n:number)=>n.toLocaleString();
const percent=(n:number,d:number)=>d?(n/d*100).toFixed(1)+'%':'—';
const platformLabel:Record<string,string>={windows:'Windows',android:'Android / AOSP',applemobile:'iOS / iPadOS',macos:'macOS',linux:'Linux',unknown:'Unknown'};
const count=(values:string[]):Row[]=>{const counts=new Map<string,number>();for(const value of values)counts.set(value,(counts.get(value)??0)+1);return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
const metric=(label:string,value:string,detail:string):Metric=>({label,value,detail});

function buildSections(devices:Device[],s:InventorySummary):ReportSection[]{
  const total=s.total, a=s.activity, e=s.encryption,c=s.certificates,p=s.androidPatches;
  const windows=devices.filter(d=>d.platform==='windows'), android=devices.filter(d=>d.platform==='android');
  const platforms=count(devices.map(d=>platformLabel[platformGroup(d.platform)]??'Unknown'));
  const manufacturers=count(devices.map(d=>d.manufacturer?.trim()||'Unknown'));
  const models=count(devices.map(d=>d.model?.trim()||'Unknown'));
  const knownModels=models.filter(([label])=>label!=='Unknown');
  const topFive=knownModels.slice(0,5).reduce((sum,[,n])=>sum+n,0);
  const knownModelCount=knownModels.reduce((sum,[,n])=>sum+n,0);
  const windowsBehind=windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='behind').length;
  const windowsCurrent=windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='current').length;
  const userAssigned=devices.filter(d=>primaryUserKey(d)).length;
  const ownership=count(devices.map(d=>d.ownership?.trim()||'Unknown'));
  const findings=s.findings.filter(f=>f.deviceIds.length>0);
  const signal=(id:string)=>s.findings.find(f=>f.id===id)?.deviceIds.length??0;
  const biosReported=windows.filter(d=>rawField(d,/^SystemManagementBIOSVersion$/i)).length;
  return [
    {id:'executive',title:'Executive summary',description:'Inventory scope, headline metrics and priorities',
      narrative:total?fmt(total)+' managed device registrations are included in this assessment. '+fmt(a.active)+' checked in within 30 days. Compliance is '+percent(s.compliant,total)+' across this scope and '+percent(s.complianceByActivity.active.compliant,a.active)+' among recently active devices. Review the findings below; individual devices may appear in multiple findings.':'No devices match the selected scope.',
      metrics:[metric('Managed devices',fmt(total),'Selected scope'),metric('Compliance',percent(s.compliant,total),fmt(s.compliant)+' compliant'),metric('Reported encryption',percent(e.encrypted,total),fmt(e.unknown)+' unknown')],
      charts:[{label:'Platform distribution',rows:platforms,total},{label:'Priority findings (may overlap)',rows:findings.slice(0,6).map(f=>[f.label,f.deviceIds.length]),total}]},
    {id:'security',title:'Security & Compliance',description:'Compliance, encryption and the effect of check-in age',
      narrative:fmt(s.complianceByActivity.active.noncompliant)+' recently active devices are noncompliant. '+fmt(s.complianceByActivity.inactive.noncompliant)+' noncompliant registrations have not checked in within 30 days. Reported encryption is not a policy-level assessment.',
      metrics:[metric('Active compliance',percent(s.complianceByActivity.active.compliant,a.active),fmt(a.active)+' recently active'),metric('Not encrypted',fmt(e.notEncrypted),fmt(signal('active-unencrypted'))+' recently active'),metric('Unknown encryption',fmt(e.unknown),'Not counted as encrypted')],
      charts:[{label:'Compliance',rows:[['Compliant',s.compliant],['Noncompliant',s.noncompliant],['Other states',total-s.compliant-s.noncompliant]],total},{label:'Reported encryption',rows:[['Encrypted',e.encrypted],['Not encrypted',e.notEncrypted],['Unknown',e.unknown]],total}]},
    {id:'servicing',title:'OS servicing & patch management',description:'Known Windows build positions and Android patch freshness',
      narrative:'Windows build classifications use reference data dated '+windowsReferenceDate+'. Android patch age is a separate signal, not proof of OS lifecycle status or a specific vulnerability. A device outside the known Windows reference tracks remains unclassified.',
      metrics:[metric('Windows behind reference',fmt(windowsBehind),fmt(windows.length)+' Windows devices'),metric('Android patch >90 days',fmt(p.old),fmt(signal('android-patch-old'))+' recently active'),metric('Android patch unknown',fmt(p.unknown),fmt(android.length)+' Android / AOSP devices')],
      charts:[{label:'Windows build reference',rows:[['Current known build',windowsCurrent],['Behind reference',windowsBehind],['Other / edition review / unknown',windows.length-windowsBehind-windowsCurrent]],total:windows.length},{label:'Android patch age',rows:[['90 days or less',p.fresh],['Over 90 days',p.old],['Unknown',p.unknown]],total:android.length}]},
    {id:'hardware',title:'Hardware & Standardization',description:'Manufacturers, models and hardware reporting coverage',
      narrative:fmt(knownModels.length)+' distinct reported models are present. The five largest known models represent '+percent(topFive,knownModelCount)+' of registrations with a known model. BIOS inventory alone does not establish whether firmware is current.',
      metrics:[metric('Known models',fmt(knownModels.length),fmt(total-knownModelCount)+' registrations without known model'),metric('Top five model share',percent(topFive,knownModelCount),'Known models only'),metric('Windows BIOS reported',fmt(biosReported),fmt(windows.length)+' Windows devices')],
      charts:[{label:'Top manufacturers',rows:manufacturers.slice(0,8),total},{label:'Top known models',rows:knownModels.slice(0,8),total:knownModelCount}]},
    {id:'hygiene',title:'Inventory Hygiene',description:'Stale registrations, duplicates and data gaps',
      narrative:fmt(a.inactive)+' registrations have not checked in for more than 30 days. '+fmt(a.unknown)+' have an unknown check-in. Matching serial numbers are candidates for investigation, not automatic deletion instructions.',
      metrics:[metric('Inactive >30 days',fmt(a.inactive),percent(a.inactive,total)+' of scope'),metric('Inactive >90 days',fmt(s.stale90),'Subset of inactive devices'),metric('Potential duplicate serials',fmt(signal('duplicate-serial')),'Registrations, not duplicate groups')],
      charts:[{label:'Check-in state',rows:[['Recently active',a.active],['Inactive',a.inactive],['Unknown',a.unknown]],total}]},
    {id:'management',title:'Management Health',description:'Certificates and registration actions',
      narrative:fmt(c.expired)+' reported management certificates are expired and '+fmt(c.due30)+' expire within 30 days. '+fmt(c.unknown)+' have no valid reported certificate date. Validate device state before remediation.',
      metrics:[metric('Expired certificates',fmt(c.expired),'Reported expiry'),metric('Expires within 30 days',fmt(c.due30),'Not yet expired'),metric('Approval pending',fmt(signal('approval-pending')),fmt(signal('wipe-pending'))+' wipe pending')],
      charts:[{label:'Certificate status',rows:[['Expired',c.expired],['Expires within 30 days',c.due30],['Valid over 30 days',c.valid],['Unknown',c.unknown]],total}]},
    {id:'users',title:'Users & Ownership',description:'Primary user coverage and reported ownership',
      narrative:fmt(userAssigned)+' registrations have an identified primary user. Missing primary users may be expected for shared, dedicated or userless devices; the inventory does not establish whether an assignment is required.',
      metrics:[metric('Identified primary users',fmt(s.identifiedUsers),'Unique normalized user keys'),metric('Primary user coverage',percent(userAssigned,total),fmt(userAssigned)+' registrations'),metric('No primary user',fmt(total-userAssigned),'Review context')],
      charts:[{label:'Ownership',rows:ownership,total}]}
  ];
}
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]??ch));
function downloadReport(sections:ReportSection[],scope:string,assessment:string,demo:boolean){
  const esc=escapeHtml;
  const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Intune Inventory Assessment</title><style>body{font:15px/1.6 system-ui,sans-serif;color:#142b4b;max-width:980px;margin:40px auto;padding:0 24px}header{border-bottom:2px solid #3978cc;padding-bottom:20px}section{margin:28px 0;break-inside:avoid}h1,h2,h3{line-height:1.2}small{font-size:14px;color:#425b79}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px}.metric{border:1px solid #dce6f1;border-radius:10px;padding:12px}.metric strong{display:block;font-size:23px}.chart{margin:18px 0}.bar{height:8px;background:#e8eef5;border-radius:4px;overflow:hidden}.bar i{display:block;background:#3978cc;height:100%}.row{display:flex;justify-content:space-between;gap:12px}.item{margin:8px 0}@media print{body{margin:0;max-width:none}section{break-inside:auto}.chart,.metrics{break-inside:avoid}}</style><body><header><small>INTUNE INVENTORY ANALYZER'+(demo?' · DEMO DATA':'')+'</small><h1>Endpoint Inventory Assessment</h1><p>'+esc(scope)+' · '+esc(assessment)+'</p></header>'+
    sections.map(s=>'<section><h2>'+esc(s.title)+'</h2><p>'+esc(s.narrative)+'</p><div class="metrics">'+s.metrics.map(m=>'<div class="metric"><small>'+esc(m.label)+'</small><strong>'+esc(m.value)+'</strong><small>'+esc(m.detail)+'</small></div>').join('')+'</div>'+s.charts.map(c=>'<div class="chart"><h3>'+esc(c.label)+'</h3>'+c.rows.map(([label,n])=>'<div class="item"><div class="row"><span>'+esc(label)+'</span><span>'+fmt(n)+' · '+percent(n,c.total)+'</span></div><div class="bar"><i style="width:'+Math.min(100,c.total?n/c.total*100:0)+'%"></i></div></div>').join('')+'</div>').join('')+'</section>').join('')+'<footer><small>Source: imported Microsoft Intune inventory. Assessment reflects reported values, not live tenant state. Generated locally on IntuneInventory.com.</small></footer></body></html>';
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='intune-inventory-assessment.html';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function ReportsPage({devices,demoMode,assessmentTime=Date.now(),summary,scopeLabel='All devices'}:Props){
  const s=useMemo(()=>summary??summarizeInventory(devices,assessmentTime),[summary,devices,assessmentTime]);
  const sections=useMemo(()=>buildSections(devices,s),[devices,s]);
  const [selected,setSelected]=useState(['executive','security','servicing','hygiene']);
  const chosen=sections.filter(section=>selected.includes(section.id));
  const assessment=new Date(assessmentTime).toLocaleString();
  return <section className="reportStudio reportBuilder">
    <header className="reportStudioHero reportBuilderControls">
      <div><h2>Report Builder</h2><p>Select the sections for your management report. All charts and figures use the inventory scope above.</p></div>
      <div className="reportPlanCard"><span>{demoMode?'Demo inventory':'Current inventory'}</span><strong>{fmt(s.total)} devices</strong><small>{fmt(s.identifiedUsers)} identified users</small></div>
    </header>
    <section className="reportSelection reportBuilderControls"><h3>Report sections</h3><div className="reportSelectionGrid">{sections.map(section=><label key={section.id}><input type="checkbox" checked={selected.includes(section.id)} onChange={event=>setSelected(current=>event.target.checked?[...current,section.id]:current.filter(id=>id!==section.id))}/><span><strong>{section.title}</strong><small>{section.description}</small></span></label>)}</div><div className="reportBuilderActions"><small>{chosen.length} sections selected · Aggregate figures only</small><button type="button" disabled={!chosen.length} onClick={()=>downloadReport(chosen,scopeLabel,assessment,demoMode)}>Download HTML</button><button type="button" disabled={!chosen.length} onClick={()=>window.print()}>Print / Save as PDF</button></div></section>
    <div className="reportDocument">
      <header className="reportDocumentHeader"><small>INTUNE INVENTORY ANALYZER {demoMode?'· DEMO DATA':''}</small><h2>Endpoint Inventory Assessment</h2><p>{scopeLabel} · {fmt(s.total)} devices</p><p>Assessment: {assessment}</p></header>
      {!chosen.length?<p>Select at least one report section.</p>:chosen.map((section,i)=><article className="reportStory" key={section.id}><header><span>{String(i+1).padStart(2,'0')}</span><div><h3>{section.title}</h3></div></header><p className="reportNarrative">{section.narrative}</p><div className="reportMetricRow">{section.metrics.map(m=><div key={m.label} className="reportMetric"><span>{m.label}</span><strong>{m.value}</strong><small>{m.detail}</small></div>)}</div><div className="reportVisualPair">{section.charts.map(c=><div className="reportBars" key={c.label}><h4>{c.label}</h4>{c.rows.map(([label,n])=><div key={label}><div><span>{label}</span><strong>{fmt(n)}</strong><small>{percent(n,c.total)}</small></div><i><b style={{width:Math.min(100,c.total?n/c.total*100:0)+'%'}}/></i></div>)}</div>)}</div></article>)}
      <footer className="reportDocumentFooter">Source: imported Microsoft Intune inventory. Assessment reflects reported values, not live tenant state. Generated locally on IntuneInventory.com.</footer>
    </div>
  </section>;
}
