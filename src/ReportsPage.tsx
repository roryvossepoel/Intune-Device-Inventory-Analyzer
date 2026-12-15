import { useMemo, useState } from 'react';
import { getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';
import { summarizeInventory, primaryUserKey, rawField } from './inventoryIntelligence';
import type { InventorySummary, FindingId } from './inventoryIntelligence';
import { buildWindowsLifecycleRows } from './WindowsLifecycle';
import type { Device } from './types';

type Props={devices:Device[];demoMode:boolean;summary?:InventorySummary;assessmentTime?:number;scopeLabel?:string};
type Measure={label:string;value:string;detail:string};
type ReportSection={id:string;title:string;description:string;narrative:string;measures:Measure[];action:string;priorities?:{label:string;count:number;action:string}[]};
const fmt=(n:number)=>n.toLocaleString();
const percent=(n:number,d:number)=>d?(n/d*100).toFixed(1)+'%':'—';
const measure=(label:string,value:string,detail:string):Measure=>({label,value,detail});
const recommendations:Record<FindingId,string>={
 'active-noncompliant':'Review active noncompliant devices and their policy failures.',
 'active-unencrypted':'Validate reported encryption and remediate confirmed gaps.',
 'android-patch-old':'Review Android update availability and patch deployment.',
 'certificate-expired':'Validate device enrollment and certificate renewal.',
 'certificate-due':'Plan renewal for certificates nearing expiration.',
 'critical-storage':'Investigate storage constraints that may affect servicing.',
 'approval-pending':'Review pending registration requests.',
 'wipe-pending':'Validate pending wipe actions and their intended scope.',
 'inactive-90':'Confirm ownership and activity before retiring stale registrations.',
 'unknown-checkin':'Investigate missing or invalid check-in information.',
 'duplicate-serial':'Validate candidate duplicate registrations before removing any records.'
};
export function buildManagementSections(devices:Device[],s:InventorySummary,assessmentTime:number):ReportSection[]{
 const total=s.total,a=s.activity,e=s.encryption,c=s.certificates,p=s.androidPatches;
 const windows=devices.filter(d=>d.platform==='windows'),android=devices.filter(d=>d.platform==='android');
 const behind=windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='behind').length;
 const current=windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='current').length;
 const lifecycle=buildWindowsLifecycleRows(windows,assessmentTime);
 const expired=lifecycle.filter(r=>r.tone==='expired').reduce((n,r)=>n+r.deviceIds.length,0);
 const unknownLifecycle=lifecycle.filter(r=>r.tone==='unknown').reduce((n,r)=>n+r.deviceIds.length,0);
 const users=devices.filter(d=>primaryUserKey(d)).length;
 const models=new Map<string,number>();
 for(const d of devices){const model=d.model?.trim();if(model&&!/^(unknown|n\/a|none)$/i.test(model))models.set(model,(models.get(model)??0)+1)}
 const knownModels=[...models.values()].sort((a,b)=>b-a),knownCount=knownModels.reduce((n,v)=>n+v,0),topFive=knownModels.slice(0,5).reduce((n,v)=>n+v,0);
 const bios=windows.filter(d=>rawField(d,/^SystemManagementBIOSVersion$/i)).length;
 const signal=(id:FindingId)=>s.findings.find(f=>f.id===id)?.deviceIds.length??0;
 const rank={bad:0,warn:1,neutral:2};
 const priorities=s.findings.filter(f=>f.deviceIds.length>0).sort((a,b)=>rank[a.tone]-rank[b.tone]||b.deviceIds.length-a.deviceIds.length).slice(0,3).map(f=>({label:f.label,count:f.deviceIds.length,action:recommendations[f.id]}));
 return [
 {id:'executive',title:'Executive summary',description:'Headline indicators and recommended priorities',
 narrative:total?fmt(total)+' managed device registrations are included in this assessment. '+percent(a.active,total)+' checked in within 30 days. Overall compliance is '+percent(s.compliant,total)+'; compliance among recently active devices is '+percent(s.complianceByActivity.active.compliant,a.active)+'. Comparing these rates helps distinguish current operational exposure from older inventory records.':'No devices match the selected inventory scope.',
 measures:[measure('Managed registrations',fmt(total),'Selected scope'),measure('Overall compliance',percent(s.compliant,total),fmt(s.compliant)+' compliant'),measure('Reported encryption',percent(e.encrypted,total),fmt(e.unknown)+' unknown'),measure('Recently active',percent(a.active,total),fmt(a.active)+' checked in within 30 days')],
 action:priorities.length?'Focus on the priority findings below. Counts may overlap; validate the underlying devices before making changes.':total?'No prioritized inventory findings were detected. Unknown or unreported attributes do not establish compliance.':'Select a scope with devices before drawing conclusions.',priorities},
 {id:'security',title:'Security & compliance',description:'Protection posture and active exceptions',
 narrative:fmt(s.complianceByActivity.active.noncompliant)+' recently active devices are noncompliant; '+fmt(s.complianceByActivity.inactive.noncompliant)+' noncompliant registrations have not checked in within 30 days. '+fmt(e.notEncrypted)+' report no encryption; '+fmt(e.unknown)+' have unknown encryption status.',
 measures:[measure('Active compliance',percent(s.complianceByActivity.active.compliant,a.active),fmt(a.active)+' recently active registrations'),measure('Active devices not encrypted',fmt(signal('active-unencrypted')),'Explicitly reported'),measure('Unknown encryption',fmt(e.unknown),'Not counted as encrypted')],
 action:'Prioritize active compliance and confirmed encryption exceptions. Distinguish stale records from current exposure and validate unknown states.'},
 {id:'servicing',title:'Lifecycle & servicing',description:'Windows support position and Android patch freshness',
 narrative:fmt(expired)+' Windows registrations map to an expired release and edition family; '+fmt(unknownLifecycle)+' require separate lifecycle review. '+fmt(behind)+' are behind the known Windows build reference, while '+fmt(current)+' match a known current build. Android patch age is a separate signal, not a vulnerability assessment.',
 measures:[measure('Windows support expired',fmt(expired),fmt(windows.length)+' Windows devices; '+fmt(unknownLifecycle)+' unknown lifecycle'),measure('Windows behind build reference',fmt(behind),fmt(windows.length-behind-current)+' other / unknown / edition review'),measure('Android patch over 90 days',fmt(p.old),fmt(android.length)+' Android devices; '+fmt(p.unknown)+' unknown patch age')],
 action:'Review confirmed support and servicing gaps, validate specialist or unknown Windows editions, and confirm patch availability. Windows reference: '+windowsReferenceDate+'.'},
 {id:'hardware',title:'Hardware & standardization',description:'Model diversity and reporting coverage',
 narrative:fmt(knownModels.length)+' distinct known models are reported. The five largest known models represent '+percent(topFive,knownCount)+' of registrations with a known model. Firmware reporting coverage does not establish current firmware status.',
 measures:[measure('Known models',fmt(knownModels.length),fmt(total-knownCount)+' registrations without a known model'),measure('Top-five model share',percent(topFive,knownCount),'Known models only'),measure('Windows BIOS reporting',percent(bios,windows.length),fmt(bios)+' Windows registrations')],
 action:'Assess purchasing and support standards if model diversity adds operational complexity. Validate firmware status using manufacturer references.'},
 {id:'hygiene',title:'Inventory hygiene',description:'Inactive registrations and data quality',
 narrative:fmt(a.inactive)+' registrations have not checked in for more than 30 days; '+fmt(a.unknown)+' have an unknown check-in. Matching serials can indicate duplicate registrations but are not proof that a record can be removed.',
 measures:[measure('Inactive over 30 days',percent(a.inactive,total),fmt(a.inactive)+' registrations'),measure('Inactive over 90 days',fmt(s.stale90),'Subset of inactive registrations'),measure('Potential duplicate serials',fmt(signal('duplicate-serial')),'Registrations, not duplicate groups')],
 action:'Reconcile inactive registrations against ownership and device state. Investigate duplicate candidates and data gaps before cleanup.'},
 {id:'management',title:'Management health',description:'Certificate expiry and registration actions',
 narrative:fmt(c.expired)+' reported management certificates are expired; '+fmt(c.due30)+' expire within 30 days and '+fmt(c.unknown)+' have unknown expiry.',
 measures:[measure('Expired certificates',fmt(c.expired),'Reported expiry'),measure('Expiring within 30 days',fmt(c.due30),'Not yet expired'),measure('Registration / wipe pending',fmt(signal('approval-pending'))+' / '+fmt(signal('wipe-pending')),'Reported by Intune')],
 action:'Validate certificate renewal and enrollment state. Review pending actions before remediation.'},
 {id:'users',title:'Users & ownership',description:'Primary user coverage',
 narrative:fmt(s.identifiedUsers)+' distinct primary user keys were identified across '+fmt(users)+' registrations. Missing primary users may be normal for shared, dedicated or userless devices.',
 measures:[measure('Identified primary users',fmt(s.identifiedUsers),'Unique normalized user keys'),measure('Primary user coverage',percent(users,total),fmt(users)+' registrations'),measure('No primary user',fmt(total-users),'Review device context')],
 action:'Review missing assignments only where a primary user is expected; avoid treating shared devices as exceptions by default.'}
 ];
}
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]??ch));
const REPORT_CSS=`
.managementDocument{box-sizing:border-box;max-width:980px;width:100%;margin:0 auto;padding:clamp(22px,4vw,48px);background:#fff;border:1px solid #cddbea;border-radius:12px;box-shadow:0 6px 25px #18324f0a;color:#142b4b;font:15px/1.6 system-ui,sans-serif}
.managementDocument *{box-sizing:border-box}
.managementDocument header,.managementDocument section,.managementDocument footer{display:block}
.managementDocument h1,.managementDocument h2,.managementDocument h3,.managementDocument p{margin:0;color:inherit}
.managementDocument h1{font-size:clamp(26px,4vw,36px);line-height:1.2;font-weight:650;letter-spacing:-.02em;color:#0b1f44;margin:8px 0 14px}
.managementDocument h2{font-size:23px;line-height:1.3;font-weight:650;color:#0b1f44;margin-bottom:12px}
.managementDocument h3{font-size:17px;font-weight:650;line-height:1.4;margin:0 0 8px}
.managementDocument p{font-size:15px;line-height:1.65;color:#354f70;margin:0 0 16px}
.managementDocument .managementDocumentHeading{border-bottom:3px solid #3269c9;padding-bottom:24px;margin-bottom:30px}
.managementDocument .managementDocumentHeading small{font-size:14px;color:#425b79;font-weight:600}
.managementDocument .managementDocumentHeading p{margin:5px 0 0}
.managementDocument .managementSection{margin:0 0 28px;padding:0 0 26px;border-bottom:1px solid #dfe7ef}
.managementDocument .managementMeasures{width:100%;border-collapse:collapse;table-layout:auto;margin:18px 0}
.managementDocument .managementMeasures th,.managementDocument .managementMeasures td{border-bottom:1px solid #e1e9f2;text-align:left;padding:10px 12px;vertical-align:top;font-size:14px;line-height:1.5;color:#354f70}
.managementDocument .managementMeasures thead th{background:#f1f5fa;color:#18324f;font-weight:650;text-transform:none;letter-spacing:normal;position:static}
.managementDocument .managementMeasures tbody th{color:#18324f;font-weight:600;background:#fff;text-transform:none;letter-spacing:normal;position:static}
.managementDocument .managementMeasures td:nth-child(2){font-weight:700;font-variant-numeric:tabular-nums;color:#0b1f44;white-space:nowrap}
.managementDocument .managementAction{border-left:3px solid #3269c9;background:#f5f8fc;padding:14px 16px;margin:18px 0 0}
.managementDocument .managementAction p{margin:0}
.managementDocument .managementPriorities{margin:20px 0 0}
.managementDocument .managementPriorities ol{margin:0;padding-left:22px}
.managementDocument .managementPriorities li{padding:8px 0;color:#354f70}
.managementDocument .managementPriorities li strong{color:#0b1f44;display:block}
.managementDocument footer{font-size:14px;line-height:1.55;color:#425b79}
@media(max-width:600px){.managementDocument{padding:18px}.managementDocument .managementMeasures th,.managementDocument .managementMeasures td{padding:9px 5px;overflow-wrap:anywhere}.managementDocument .managementMeasures td:nth-child(2){white-space:normal}}
@media print{@page{size:A4;margin:15mm}body{margin:0!important;background:white!important}.managementDocument{max-width:none!important;width:100%!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;font-size:14px!important}.managementDocument .managementSection{break-inside:avoid;page-break-inside:avoid;margin-bottom:20px;padding-bottom:18px}.managementDocument h2,.managementDocument h3{break-after:avoid}.managementDocument .managementAction,.managementDocument .managementMeasures{print-color-adjust:exact;-webkit-print-color-adjust:exact}.managementDocument .managementDocumentHeading{break-inside:avoid}.managementDocument .managementMeasures tr{break-inside:avoid}}
`;
export function reportMarkup(sections:ReportSection[],scope:string,assessment:string,demo:boolean,total:number){
 const e=escapeHtml;
 return '<header class="managementDocumentHeading"><small>INTUNE INVENTORY ANALYZER'+(demo?' · DEMO DATA':'')+'</small><h1>Endpoint Inventory Assessment</h1><p>'+e(scope)+' · '+fmt(total)+' registrations</p><p>Assessment: '+e(assessment)+'</p></header>'+
 (sections.length?sections.map(s=>'<section class="managementSection"><h2>'+e(s.title)+'</h2><p>'+e(s.narrative)+'</p><table class="managementMeasures"><thead><tr><th>Indicator</th><th>Result</th><th>Context</th></tr></thead><tbody>'+s.measures.map(m=>'<tr><th scope="row">'+e(m.label)+'</th><td>'+e(m.value)+'</td><td>'+e(m.detail)+'</td></tr>').join('')+'</tbody></table><div class="managementAction"><h3>Recommended focus</h3><p>'+e(s.action)+'</p></div>'+(s.priorities?.length?'<div class="managementPriorities"><h3>Priority findings</h3><ol>'+s.priorities.map(p=>'<li><strong>'+e(p.label)+' · '+fmt(p.count)+' registrations</strong>'+e(p.action)+'</li>').join('')+'</ol></div>':'')+'</section>').join(''):'<p>Select at least one report section.</p>')+
 '<footer>Source: imported Microsoft Intune inventory. Figures describe reported inventory at the assessment time, not live tenant state. Unknown values are not assumed compliant. Generated locally on IntuneInventory.com.</footer>';
}
function downloadReport(markup:string){
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Endpoint Inventory Assessment</title><style>body{margin:28px 12px;background:#f4f7fb}'+REPORT_CSS+'</style></head><body><main class="managementDocument">'+markup+'</main></body></html>';
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='intune-inventory-assessment.html';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function ReportsPage({devices,demoMode,assessmentTime=Date.now(),summary,scopeLabel='All devices'}:Props){
 const s=useMemo(()=>summary??summarizeInventory(devices,assessmentTime),[summary,devices,assessmentTime]);
 const sections=useMemo(()=>buildManagementSections(devices,s,assessmentTime),[devices,s,assessmentTime]);
 const [selected,setSelected]=useState(['executive','security','servicing','hygiene']);
 const chosen=sections.filter(section=>selected.includes(section.id));
 const markup=reportMarkup(chosen,scopeLabel,new Date(assessmentTime).toLocaleString(),demoMode,s.total);
 return <section className="reportStudio reportBuilder managementBuilder">
   <style>{REPORT_CSS}</style>
   <section className="managementControls reportBuilderControls">
     <header><h2>Report Builder</h2><p>Select the management topics to include. All figures reflect the inventory scope above; no device-level details are included.</p></header>
     <div className="managementOptions">{sections.map(section=><label key={section.id}><input type="checkbox" checked={selected.includes(section.id)} onChange={event=>setSelected(current=>event.target.checked?[...current,section.id]:current.filter(id=>id!==section.id))}/><span><strong>{section.title}</strong><small>{section.description}</small></span></label>)}</div>
     <div className="managementActions"><small>{chosen.length} sections selected · {fmt(s.total)} registrations</small><button type="button" disabled={!chosen.length} onClick={()=>downloadReport(markup)}>Download HTML</button><button type="button" disabled={!chosen.length} onClick={()=>window.print()}>Print / Save as PDF</button></div>
   </section>
   <div className="reportDocument managementDocument" dangerouslySetInnerHTML={{__html:markup}}/>
 </section>;
}
