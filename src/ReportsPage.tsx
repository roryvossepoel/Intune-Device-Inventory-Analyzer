import { useMemo, useState } from 'react';
import { InsightGlyph, type InsightIcon } from './InsightCardHeader';
import { getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';
import { summarizeInventory, primaryUserKey, rawField, platformGroup } from './inventoryIntelligence';
import type { InventorySummary, FindingId } from './inventoryIntelligence';
import { buildWindowsLifecycleRows } from './WindowsLifecycle';
import { hardwareType } from './hardwareClassification';
import type { Device } from './types';

type Props={devices:Device[];demoMode:boolean;summary?:InventorySummary;assessmentTime?:number;scopeLabel?:string};
type Measure={label:string;value:string;detail:string};
type TopicId='executive'|'security'|'servicing'|'hardware'|'hygiene'|'management'|'users'|'fleet';
type ReportSection={id:TopicId;title:string;description:string;narrative:string;measures:Measure[];action:string;priorities?:{label:string;count:number;action:string}[]};
const fmt=(n:number)=>n.toLocaleString();
const percent=(n:number,d:number)=>d?(n/d*100).toFixed(1)+'%':'—';
const measure=(label:string,value:string,detail:string):Measure=>({label,value,detail});
const topicIcons:Record<TopicId,InsightIcon>={executive:'signals',security:'compliance',servicing:'lifecycle',hardware:'devices',hygiene:'quality',management:'certificate',users:'users',fleet:'composition'};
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
 const corporate=devices.filter(d=>d.ownership?.trim().toLowerCase()==='corporate').length;
 const personal=devices.filter(d=>d.ownership?.trim().toLowerCase()==='personal').length;
 const otherOwnership=total-corporate-personal;
 const models=new Map<string,number>();
 for(const d of devices){const model=d.model?.trim();if(model&&!/^(unknown|n\/a|none)$/i.test(model))models.set(model,(models.get(model)??0)+1)}
 const knownModels=[...models.values()].sort((a,b)=>b-a),knownCount=knownModels.reduce((n,v)=>n+v,0),topFive=knownModels.slice(0,5).reduce((n,v)=>n+v,0);
 const bios=windows.filter(d=>rawField(d,/^SystemManagementBIOSVersion$/i)).length;
 const signal=(id:FindingId)=>s.findings.find(f=>f.id===id)?.deviceIds.length??0;
 const rank={bad:0,warn:1,neutral:2};
 const priorities=s.findings.filter(f=>f.deviceIds.length>0).sort((a,b)=>rank[a.tone]-rank[b.tone]||b.deviceIds.length-a.deviceIds.length).slice(0,3).map(f=>({label:f.label,count:f.deviceIds.length,action:recommendations[f.id]}));
 // Group platforms and infer form factors exactly as the inventory dashboard does.
 const platforms=new Map<string,number>(),types=new Map<string,number>();
 const platformNames:Record<string,string>={windows:'Windows',android:'Android',applemobile:'iOS / iPadOS',macos:'macOS',linux:'Linux',unknown:'Unknown'};
 for(const device of devices){
   const platform=platformNames[platformGroup(device.platform)]??'Unknown';
   const type=hardwareType(device);
   platforms.set(platform,(platforms.get(platform)??0)+1);
   types.set(type,(types.get(type)??0)+1);
 }
 const platformRows=[...platforms].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const knownPlatforms=platformRows.filter(([label])=>label!=='Unknown');
 const leading=knownPlatforms[0];
 const typeCount=(type:string)=>types.get(type)??0;
 const computers=typeCount('Laptop')+typeCount('Desktop');
 const handhelds=typeCount('Smartphone')+typeCount('Tablet');
 const otherTypes=[...types].filter(([type])=>!['Laptop','Desktop','Smartphone','Tablet'].includes(type)).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const breakdown=(rows:[string,number][])=>rows.map(([label,count])=>label+': '+fmt(count)+' ('+percent(count,total)+')').join(' · ');
 const result:ReportSection[]=[
 {id:'executive',title:'Executive summary',description:'Key figures, priority findings and recommended actions.',
 narrative:total?'Overall compliance is '+percent(s.compliant,total)+' compared with '+percent(s.complianceByActivity.active.compliant,a.active)+' among recently active devices. '+(a.inactive||a.unknown?'Review current protection separately from stale or unreported inventory.':'All registrations have a recent check-in.'):'No devices match the selected inventory scope.',
 measures:[measure('Managed registrations',fmt(total),'Selected scope'),measure('Overall compliance',percent(s.compliant,total),fmt(s.compliant)+' compliant'),measure('Reported encryption',percent(e.encrypted,total),fmt(e.notEncrypted)+' not encrypted · '+fmt(e.unknown)+' unknown'),measure('Recently active',percent(a.active,total),fmt(a.active)+' checked in within 30 days')],
 action:priorities.length?'Focus on the priority findings above. Counts may overlap; validate the underlying devices before making changes.':total?'No prioritized inventory findings were detected. Unknown or unreported attributes do not establish compliance.':'Select a scope with devices before drawing conclusions.',priorities},
 {id:'security',title:'Security & compliance',description:'Compliance, encryption and active security exceptions.',
 narrative:total?fmt(s.complianceByActivity.active.noncompliant)+' recently active devices are noncompliant, compared with '+fmt(s.complianceByActivity.inactive.noncompliant)+' inactive noncompliant registrations. Review current exposure first; reported exceptions do not in themselves establish a vulnerability.':'No devices match the selected inventory scope.',
 measures:[measure('Active compliance',percent(s.complianceByActivity.active.compliant,a.active),fmt(a.active)+' recently active registrations'),measure('Active devices not encrypted',fmt(signal('active-unencrypted')),fmt(e.notEncrypted)+' not encrypted across scope'),measure('Unknown encryption',fmt(e.unknown),'Not counted as encrypted')],
 action:'Prioritize active compliance and confirmed encryption exceptions. Distinguish stale records from current exposure and validate unknown states.'},
 {id:'servicing',title:'Lifecycle & servicing',description:'Windows support and build status, Android patch freshness.',
 narrative:[windows.length?fmt(expired)+' Windows registrations map to an expired release and edition family. '+fmt(unknownLifecycle)+' require separate lifecycle review.':'',android.length?fmt(p.old)+' Android registrations report a patch older than 90 days. Patch age is not a vulnerability assessment.':''].filter(Boolean).join(' ')||'No Windows or Android registrations are in the selected scope. The report does not assess vendor support for other platforms.',
 measures:[...(windows.length?[measure('Windows support expired',fmt(expired),percent(expired,windows.length)+' of Windows · '+fmt(unknownLifecycle)+' unknown lifecycle'),measure('Windows behind build reference',fmt(behind),percent(behind,windows.length)+' of Windows · '+fmt(windows.length-behind-current)+' other / unknown / edition review')]:[]),...(android.length?[measure('Android patch over 90 days',fmt(p.old),percent(p.old,android.length)+' of Android · '+fmt(p.unknown)+' unknown patch age')]:[])],
 action:[windows.length?'Review Windows support and servicing gaps. Validate unknown editions. Reference: '+windowsReferenceDate+'.':'',android.length?'Confirm Android patch availability and plan servicing.':''].filter(Boolean).join(' ')||'No Windows or Android servicing recommendation applies to this scope.'},
 {id:'hardware',title:'Hardware & standardization',description:'Model diversity, standardization and Windows BIOS reporting.',
 narrative:fmt(knownModels.length)+' distinct known models are reported. The five largest known models represent '+percent(topFive,knownCount)+' of registrations with a known model. Firmware reporting coverage does not establish current firmware status.',
 measures:[measure('Known models',fmt(knownModels.length),fmt(total-knownCount)+' registrations without a known model'),measure('Top-five model share',percent(topFive,knownCount),'Known models only'),...(windows.length?[measure('Windows BIOS reporting',percent(bios,windows.length),fmt(bios)+' Windows registrations')]:[])],
 action:'Assess purchasing and support standards if model diversity adds operational complexity. Validate firmware status using manufacturer references.'},
 {id:'hygiene',title:'Inventory hygiene',description:'Stale registrations, duplicate candidates and data gaps.',
 narrative:fmt(a.inactive)+' registrations have not checked in for more than 30 days; '+fmt(a.unknown)+' have an unknown check-in. Matching serials can indicate duplicate registrations but are not proof that a record can be removed.',
 measures:[measure('Inactive over 30 days',percent(a.inactive,total),fmt(a.inactive)+' registrations'),measure('Inactive over 90 days',fmt(s.stale90),'Subset of inactive registrations'),measure('Potential duplicate serials',fmt(signal('duplicate-serial')),'Registrations, not duplicate groups')],
 action:'Reconcile inactive registrations against ownership and device state. Investigate duplicate candidates and data gaps before cleanup.'},
 {id:'management',title:'Management health',description:'Management certificate expiry and pending device actions.',
 narrative:fmt(c.expired)+' reported management certificates are expired; '+fmt(c.due30)+' expire within 30 days and '+fmt(c.unknown)+' have unknown expiry.',
 measures:[measure('Expired certificates',fmt(c.expired),'Reported expiry'),measure('Expiring within 30 days',fmt(c.due30),'Not yet expired'),measure('Registration / wipe pending',fmt(signal('approval-pending'))+' / '+fmt(signal('wipe-pending')),'Reported by Intune')],
 action:'Validate certificate renewal and enrollment state. Review pending actions before remediation.'},
 {id:'users',title:'Users & ownership',description:'Primary user coverage and corporate or personal ownership.',
 narrative:'Missing primary users may be normal for shared, dedicated or userless devices. '+fmt(otherOwnership)+(otherOwnership===1?' registration reports':' registrations report')+' unknown or other ownership.',
 measures:[measure('Identified primary users',fmt(s.identifiedUsers),'Unique normalized user keys'),measure('Primary user coverage',percent(users,total),fmt(users)+' assigned · '+fmt(total-users)+' without primary user'),measure('Corporate ownership',percent(corporate,total),fmt(corporate)+' registrations'),measure('Personal ownership',percent(personal,total),fmt(personal)+' registrations')],
 action:'Review missing assignments only where a primary user is expected; avoid treating shared devices as exceptions by default.'},
 {id:'fleet',title:'Fleet composition',description:'Operating system distribution and the mix of device types.',
 narrative:(leading?leading[0]+' is the largest reported platform, accounting for '+percent(leading[1],total)+' of the selected registrations.':'No known operating system family is reported in this scope.')+' Laptops and desktops represent '+percent(computers,total)+'; smartphones and tablets represent '+percent(handhelds,total)+'. Device types are inferred from inventory and model information.',
 measures:[
   measure('Operating system families',fmt(knownPlatforms.length),breakdown(platformRows)),
   measure('Laptops & desktops',percent(computers,total),breakdown([['Laptop',typeCount('Laptop')],['Desktop',typeCount('Desktop')]])),
   measure('Smartphones & tablets',percent(handhelds,total),breakdown([['Smartphone',typeCount('Smartphone')],['Tablet',typeCount('Tablet')]])),
   ...(otherTypes.length?[measure('Other / unknown device types',percent(total-computers-handhelds,total),breakdown(otherTypes))]:[])
 ],
 action:'Use the platform and device mix to plan endpoint support, management capacity and purchasing standards within the selected scope.'+(typeCount('Unknown')?' Validate unclassified devices before using the figures for planning.':'')}
 ];
 return total?result:result.map(section=>({...section,narrative:'No devices match the selected inventory scope.',measures:[],action:'Select a scope with devices before drawing conclusions.',priorities:[]}));
}
const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]??ch));
const REPORT_CSS=`
.managementDocument{box-sizing:border-box;min-width:0;max-width:none;width:100%;margin:0 auto;padding:clamp(24px,4vw,48px);background:#fff;border:1px solid #cddbea;border-radius:16px;box-shadow:0 4px 16px #18324f0a;color:#142b4b;font:15px/1.6 system-ui,sans-serif}
.managementDocument *{box-sizing:border-box}
.managementDocument header,.managementDocument section,.managementDocument footer{display:block}
.managementDocument h1,.managementDocument h2,.managementDocument h3,.managementDocument p{margin:0;color:inherit}
.managementDocument h1{font-size:clamp(26px,4vw,34px);line-height:1.2;font-weight:650;letter-spacing:-.02em;color:#0b1f44;margin:8px 0 16px}
.managementDocument h2{font-size:21px;line-height:1.3;font-weight:650;color:#0b1f44;margin-bottom:12px}
.managementDocument h3{font-size:15px;font-weight:650;line-height:1.4;margin:0 0 8px}
.managementDocument p{font-size:15px;line-height:1.65;color:#354f70;margin:0 0 16px}
.managementDocument .managementDocumentHeading{border-bottom:2px solid #3269c9;padding-bottom:24px;margin-bottom:28px}
.managementDocument .managementDocumentHeading small{font-size:14px;color:#425b79;font-weight:500;line-height:1.5}
.managementDocument .managementDocumentHeading .managementDemoLabel{display:inline-block;margin-left:10px;padding:2px 7px;border-radius:5px;background:#fff2d5;color:#79541b;font-size:14px;font-weight:600;letter-spacing:0}
.managementDocument .managementScope{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14px;line-height:1.6;color:#425b79}
.managementDocument .managementScope span{min-width:0;overflow-wrap:anywhere}
.managementDocument .managementScope strong{font-weight:600;color:#18324f}
.managementDocument .managementSection{margin:0 0 30px;padding:0 0 26px;border-bottom:1px solid #dfe7ef}
.managementDocument .managementHighlights{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px;margin:20px 0 24px;padding:18px 0;border-block:1px solid #dfe7ef}
.managementDocument .managementHighlights>div{min-width:0;display:grid;gap:5px;align-content:start;overflow-wrap:anywhere}
.managementDocument .managementHighlights span,.managementDocument .managementHighlights small{font-size:14px;line-height:1.45;color:#425b79}
.managementDocument .managementHighlights strong{font-size:25px;line-height:1.2;font-weight:650;font-variant-numeric:tabular-nums;color:#0b1f44}
@media(max-width:760px){.managementDocument .managementHighlights{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}}
.managementDocument .managementMeasures{width:100%;border-collapse:collapse;table-layout:fixed;margin:18px 0;white-space:normal}
.managementDocument .managementMeasures th,.managementDocument .managementMeasures td{border-bottom:1px solid #e6edf3;text-align:left;padding:11px 10px;vertical-align:top;font-size:14px;line-height:1.5;color:#354f70;white-space:normal;overflow-wrap:anywhere;word-break:normal}
.managementDocument .managementMeasures thead th{background:#f1f5fa;color:#18324f;font-weight:600;text-transform:none;letter-spacing:normal;position:static}
.managementDocument .managementMeasures tbody th{color:#18324f;font-weight:500;background:#fff;text-transform:none;letter-spacing:normal;position:static}
.managementDocument .managementMeasures th:nth-child(1){width:39%}
.managementDocument .managementMeasures th:nth-child(2){width:19%}
.managementDocument .managementMeasures td:nth-child(2){font-weight:650;font-variant-numeric:tabular-nums;color:#0b1f44}
.managementDocument .managementAction{border-left:3px solid #6596d5;background:#f5f8fc;padding:14px 16px;margin:18px 0 0}
.managementDocument .managementAction p{margin:0}
.managementDocument .managementPriorities{margin:20px 0 0}
.managementDocument .managementPriorities ol{margin:0;padding:0 0 0 22px}
.managementDocument .managementPriorities li{padding:9px 0 10px 4px;color:#354f70}
.managementDocument .managementPriorities li:not(:last-child){border-bottom:1px solid #e6edf3}
.managementDocument .managementPriorityHead{display:flex;justify-content:space-between;align-items:baseline;gap:4px 16px;flex-wrap:wrap;margin-bottom:3px}
.managementDocument .managementPriorityHead strong{color:#0b1f44;font-weight:600}
.managementDocument .managementPriorityHead span{color:#18324f;font-weight:600;font-variant-numeric:tabular-nums}
.managementDocument footer{font-size:14px;line-height:1.6;color:#425b79}
@media(max-width:600px){.managementDocument{padding:18px}.managementDocument .managementMeasures th,.managementDocument .managementMeasures td{padding:9px 5px}.managementDocument .managementMeasures th:nth-child(1){width:36%}.managementDocument .managementMeasures th:nth-child(2){width:23%}}
@media print{@page{size:A4;margin:15mm}body{margin:0!important;background:white!important}.managementDocument{max-width:none!important;width:100%!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;font-size:14px!important}.managementDocument .managementSection{break-inside:auto;margin-bottom:20px;padding-bottom:18px}.managementDocument h2,.managementDocument h3,.managementDocument .managementMeasures thead{break-after:avoid}.managementDocument .managementAction,.managementDocument .managementDocumentHeading,.managementDocument .managementPriorities li,.managementDocument .managementMeasures tr,.managementDocument .managementHighlights{break-inside:avoid}.managementDocument .managementAction,.managementDocument .managementMeasures,.managementDocument .managementDemoLabel{print-color-adjust:exact;-webkit-print-color-adjust:exact}.managementDocument .managementMeasures thead{display:table-header-group}}
`;
export function reportMarkup(sections:ReportSection[],scope:string,assessment:string,demo:boolean,total:number){
 const e=escapeHtml;
 const priorities=(s:ReportSection)=>s.priorities?.length?'<div class="managementPriorities"><h3>Priority findings</h3><ol>'+s.priorities.map(p=>'<li><div class="managementPriorityHead"><strong>'+e(p.label)+'</strong><span>'+fmt(p.count)+' registrations</span></div>'+e(p.action)+'</li>').join('')+'</ol></div>':'';
 const measures=(s:ReportSection)=>s.measures.length?'<table class="managementMeasures"><thead><tr><th scope="col">Indicator</th><th scope="col">Result</th><th scope="col">Context</th></tr></thead><tbody>'+s.measures.map(m=>'<tr><th scope="row">'+e(m.label)+'</th><td>'+e(m.value)+'</td><td>'+e(m.detail)+'</td></tr>').join('')+'</tbody></table>':'';
 const highlights=(s:ReportSection)=>s.measures.length?'<div class="managementHighlights">'+s.measures.map(m=>'<div><span>'+e(m.label)+'</span><strong>'+e(m.value)+'</strong><small>'+e(m.detail)+'</small></div>').join('')+'</div>':'';
 const focus=(s:ReportSection)=>'<div class="managementAction"><h3>Recommended focus</h3><p>'+e(s.action)+'</p></div>';
 return '<header class="managementDocumentHeading"><small>Intune Inventory Analyzer</small>'+(demo?'<span class="managementDemoLabel">DEMO DATA</span>':'')+'<h1>Endpoint Inventory Assessment</h1><div class="managementScope"><span><strong>Scope:</strong> '+e(scope)+'</span><span><strong>'+fmt(total)+'</strong> registrations</span><span><strong>Assessment:</strong> '+e(assessment)+'</span></div></header>'+
 (sections.length?sections.map(s=>'<section class="managementSection'+(s.id==='executive'?' managementExecutive':'')+'"><h2>'+e(s.title)+'</h2><p>'+e(s.narrative)+'</p>'+(s.id==='executive'?highlights(s)+priorities(s)+focus(s):measures(s)+focus(s))+'</section>').join(''):'<p>Select at least one report section.</p>')+
 '<footer>Source: '+(demo?'Synthetic demo inventory (fictional data).':'Imported Microsoft Intune inventory.')+' Figures describe reported inventory at the assessment time, not live tenant state. Unknown values are not assumed compliant. Generated locally on IntuneInventory.com.</footer>';
}
function downloadReport(markup:string){
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;; base-uri &apos;none&apos;; form-action &apos;none&apos;"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Endpoint Inventory Assessment</title><style>body{margin:28px 12px;background:#f4f7fb}'+REPORT_CSS+'</style></head><body><main class="managementDocument">'+markup+'</main></body></html>';
 const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='intune-inventory-assessment.html';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function ReportsPage({devices,demoMode,assessmentTime=Date.now(),summary,scopeLabel='All devices'}:Props){
 const s=useMemo(()=>summary??summarizeInventory(devices,assessmentTime),[summary,devices,assessmentTime]);
 const sections=useMemo(()=>buildManagementSections(devices,s,assessmentTime),[devices,s,assessmentTime]);
 const [selected,setSelected]=useState<TopicId[]>(()=>sections.map(section=>section.id));
 const chosen=useMemo(()=>sections.filter(section=>selected.includes(section.id)),[sections,selected]);
 const markup=useMemo(()=>reportMarkup(chosen,scopeLabel,new Date(assessmentTime).toLocaleString(),demoMode,s.total),[chosen,scopeLabel,assessmentTime,demoMode,s.total]);
 const allSelected=chosen.length===sections.length;
 return <section className="reportStudio reportBuilder managementBuilder">
   <style>{REPORT_CSS}</style>
   <section className="managementControls reportBuilderControls">
     <header className="managementControlsHeading"><div><h2>Report Builder</h2><p>Choose the topics for your management assessment. No individual device details are included.</p></div><div className="managementSelectionTools"><button type="button" onClick={()=>setSelected(allSelected?[]:sections.map(section=>section.id))}>{allSelected?'Clear all':'Select all'}</button></div></header>
     <div className="managementOptions">{sections.map(section=><label key={section.id} className="managementTopic"><span className="managementTopicIcon" aria-hidden="true"><InsightGlyph icon={topicIcons[section.id]}/></span><strong className="managementTopicTitle">{section.title}</strong><small className="managementTopicDescription">{section.description}</small><input type="checkbox" checked={selected.includes(section.id)} onChange={event=>setSelected(current=>event.target.checked?[...current,section.id]:current.filter(id=>id!==section.id))}/></label>)}</div>
     <div className="managementActions"><small aria-live="polite"><strong>{chosen.length} of {sections.length}</strong> sections selected</small><button type="button" disabled={!chosen.length} onClick={()=>downloadReport(markup)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/></svg>Download HTML</button><button type="button" disabled={!chosen.length} onClick={()=>window.print()}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V3h12v6M6 17H3v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6h-3M6 14h12v7H6z"/></svg>Print / Save as PDF</button></div>
   </section>
   <div className="reportDocument managementDocument" dangerouslySetInnerHTML={{__html:markup}}/>
 </section>;
}
