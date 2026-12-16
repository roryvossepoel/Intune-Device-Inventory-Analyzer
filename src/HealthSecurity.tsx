import InsightCardHeader from './InsightCardHeader';
import { chartColors, ExpandRowsButton, useExpandableRows } from './DashboardPresentation';
import type { ReactNode } from 'react';
import type { Device } from './types';
import { activityState, certificateState, complianceKey, mobileIntegrityState, reportedEncryption } from './inventoryIntelligence';
import type { InventorySummary } from './inventoryIntelligence';

export type HealthSelection={label:string;detail:string;deviceIds:string[]};
type Inspect=(selection:HealthSelection)=>void;
type Tone='good'|'bad'|'warn'|'neutral';
type Icon='compliance'|'encryption'|'activity'|'certificate'|'integrity';
type Segment={label:string;deviceIds:string[];tone:Tone};
const colors:Record<Tone,string>=chartColors;
const fmt=(n:number)=>n.toLocaleString();
const percent=(n:number,total:number)=>total?new Intl.NumberFormat(undefined,{style:'percent',maximumFractionDigits:1}).format(n/total):'—';
function rate(n:number,total:number){
  return n>0&&total>0&&n/total<.001?'<'+percent(1,1000):percent(n,total);
}
const width=(n:number,total:number)=>total?n/total*100:0;
const segment=(label:string,tone:Tone,devices:Device[]):Segment=>({label,tone,deviceIds:devices.map(d=>d.id)});

function Card({title,subtitle,icon,children}:{title:string;subtitle:string;icon:Icon;children:ReactNode}){
  return <article className="healthOverviewCard standardInsightCard"><InsightCardHeader title={title} subtitle={subtitle} icon={icon} className="healthOverviewHead"/>{children}</article>;
}

function StatusRows({rows,total,detail,onInspect,bars=false}:{rows:Segment[];total:number;detail:string;onInspect:Inspect;bars?:boolean}){
  const expansion=useExpandableRows(rows);
  return <><div id={expansion.listId} className={'healthStatusRows'+(bars?' withBars':'')}>{expansion.visible.map(row=>{
    const n=row.deviceIds.length;
    return <button type="button" className="healthStatusRow" disabled={!n} key={row.label} onClick={()=>onInspect({label:row.label,detail,deviceIds:row.deviceIds})} aria-label={row.label+': '+fmt(n)+' devices ('+rate(n,total)+')'}>{!bars&&<span className="healthStatusDot" style={{background:colors[row.tone]}} aria-hidden="true"/>}<span className="healthStatusLabel">{row.label}</span><strong>{fmt(n)}</strong><span className="healthStatusPercent">{rate(n,total)}</span>{bars&&<span className="healthStatusTrack" aria-hidden="true"><span style={{width:width(n,total)+'%',background:colors[row.tone]}}/></span>}</button>;
  })}</div><ExpandRowsButton {...expansion} label="statuses"/></>;
}

function StatusDonut({rows,total,headline,label}:{rows:Segment[];total:number;headline:number;label:string}){
  let position=0;
  const stops=rows.filter(row=>row.deviceIds.length).map(row=>{const start=position;position+=width(row.deviceIds.length,total);return colors[row.tone]+' '+start+'% '+position+'%'});
  return <div className="healthStatusDonut" style={{background:total&&stops.length?'conic-gradient('+stops.join(',')+')':'#e5eaf0'}} role="img" aria-label={rate(headline,total)+' '+label}><div><strong>{rate(headline,total)}</strong><span>{label}</span></div></div>;
}

export default function HealthSecurity({devices,summary,assessmentTime,onInspect}:{devices:Device[];summary:InventorySummary;assessmentTime:number;onInspect:Inspect}){
  const total=devices.length;
  const complianceDefinitions:[string,string,Tone][]=[
    ['compliant','Compliant','good'],['noncompliant','Noncompliant','bad'],['ingraceperiod','In grace period','warn'],['notevaluated','Not evaluated','neutral'],['notapplicable','Not applicable','neutral'],['error','Error','bad'],['unknown','Unknown','neutral']
  ];
  const known=new Set(complianceDefinitions.map(([key])=>key));
  const complianceRows=complianceDefinitions.map(([key,label,tone])=>segment(label,tone,devices.filter(d=>(complianceKey(d)||'unknown')===key)));
  const other=devices.filter(d=>!known.has(complianceKey(d)||'unknown'));
  if(other.length)complianceRows.push(segment('Other reported status','neutral',other));
  const shownCompliance=complianceRows.filter(row=>row.deviceIds.length>0);
  const encryptionRows=[segment('Encrypted','good',devices.filter(d=>reportedEncryption(d)===true)),segment('Not encrypted','bad',devices.filter(d=>reportedEncryption(d)===false)),segment('Unknown','neutral',devices.filter(d=>reportedEncryption(d)===null))];
  const certificateRows=[
    segment('Expired','bad',devices.filter(d=>certificateState(d,assessmentTime)==='expired')),
    segment('Expires within 30 days','warn',devices.filter(d=>certificateState(d,assessmentTime)==='due30')),
    segment('Valid for over 30 days','good',devices.filter(d=>certificateState(d,assessmentTime)==='valid')),
    segment('Unknown','neutral',devices.filter(d=>certificateState(d,assessmentTime)==='unknown'))
  ];
  const mobile=devices.filter(d=>['android','ios','ipados'].includes(d.platform));
  const integrityRows=[segment('Reported compromised','bad',mobile.filter(d=>mobileIntegrityState(d)==='compromised')),segment('Reported not compromised','good',mobile.filter(d=>mobileIntegrityState(d)==='notCompromised')),segment('Unknown','neutral',mobile.filter(d=>mobileIntegrityState(d)==='unknown'))];
  return <div className="healthOverview">
    <div className="healthOverviewGrid">
      <Card title="Compliance status" subtitle="Reported compliance state" icon="compliance">
        <div className="healthDonutLayout"><StatusDonut rows={shownCompliance} total={total} headline={summary.compliant} label="compliant"/><StatusRows rows={shownCompliance} total={total} detail="Reported compliance status" onInspect={onInspect}/></div>
        <p className="healthCardNote healthDonutNote">{total?summary.grace?fmt(summary.grace)+' in grace period · not counted as compliant':'Compliance reflects the reported Intune device state.':'No devices in the selected scope.'}</p>
      </Card>
      <Card title="Encryption status" subtitle="Reported encryption state" icon="encryption">
        <div className="healthDonutLayout"><StatusDonut rows={encryptionRows} total={total} headline={summary.encryption.encrypted} label="encrypted"/><StatusRows rows={encryptionRows} total={total} detail="Reported encryption status" onInspect={onInspect}/></div>
        <p className="healthCardNote healthDonutNote">{total?fmt(total-summary.encryption.unknown)+' of '+fmt(total)+' devices report an encryption state.':'No devices in the selected scope.'}</p>
      </Card>
      <Card title="Compliance by activity" subtitle="Compliance by check-in group" icon="activity">
        <div className="healthActivityRows">{(['active','inactive','unknown'] as const).map(state=>{
          const values=summary.complianceByActivity[state],n=summary.activity[state];
          const label=state==='active'?'Recently active':state==='inactive'?'Inactive':'Unknown check-in';
          const group=devices.filter(d=>activityState(d,assessmentTime)===state);
          return <button type="button" className="healthActivityRow" key={state} disabled={!n} onClick={()=>onInspect({label,detail:'All devices in this check-in group',deviceIds:group.map(d=>d.id)})} aria-label={label+': '+fmt(values.compliant)+' compliant of '+fmt(n)+' devices; '+fmt(values.noncompliant)+' noncompliant, '+fmt(values.grace)+' in grace period, '+fmt(values.other)+' other. Inspect all devices in this group.'}><span>{label}</span><strong>{fmt(values.compliant)} / {fmt(n)}</strong><span className="healthStatusPercent">{rate(values.compliant,n)}</span><span className="healthActivityTrack" aria-hidden="true"><span style={{width:width(values.compliant,n)+'%',background:colors.good}}/><span style={{width:width(values.noncompliant,n)+'%',background:colors.bad}}/><span style={{width:width(values.grace,n)+'%',background:colors.warn}}/><span style={{width:width(values.other,n)+'%',background:colors.neutral}}/></span></button>;
        })}</div>
        <div className="healthActivityLegend">{(['good','bad','warn','neutral'] as const).map((tone,i)=><span key={tone}><i style={{background:colors[tone]}}/>{['Compliant','Noncompliant','In grace period','Other'][i]}</span>)}</div>
        <p className="healthCardNote">{fmt(summary.complianceByActivity.active.noncompliant)} active noncompliant · {fmt(summary.complianceByActivity.inactive.noncompliant)} inactive noncompliant</p>
      </Card>
    </div>
    <div className={'healthOverviewGrid healthOverviewSecondary'+(mobile.length?'':' singleCard')}>
      <Card title="Management certificates" subtitle="Expiry at assessment date" icon="certificate">
        <StatusRows rows={certificateRows} total={total} detail="Reported management certificate status" onInspect={onInspect} bars/>
        <p className="healthCardNote">{fmt(total-summary.certificates.unknown)} of {fmt(total)} devices report a valid expiry date.</p>
      </Card>
      {mobile.length>0&&<Card title="Mobile device integrity" subtitle={'Jailbreak / root · '+fmt(mobile.length)+' mobile devices'} icon="integrity">
        <StatusRows rows={integrityRows} total={mobile.length} detail="Reported mobile device integrity status" onInspect={onInspect} bars/>
        <p className="healthCardNote">Unknown means the status was not established by the export.</p>
      </Card>}
    </div>
  </div>;
}
