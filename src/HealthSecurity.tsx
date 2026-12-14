import type { ReactNode } from 'react';
import type { Device } from './types';
import { activityState, certificateState, mobileIntegrityState, reportedEncryption } from './inventoryIntelligence';
import type { InventorySummary } from './inventoryIntelligence';

export type HealthSelection={label:string;detail:string;deviceIds:string[]};
type Inspect=(selection:HealthSelection)=>void;
type Tone='good'|'bad'|'warn'|'neutral';
type Icon='compliance'|'encryption'|'activity'|'certificate'|'integrity';
type Segment={label:string;deviceIds:string[];tone:Tone};
const colors:Record<Tone,string>={good:'#12855c',bad:'#c74450',warn:'#bb7c14',neutral:'#8796a8'};
const fmt=(n:number)=>n.toLocaleString();
const percent=(n:number,total:number)=>total?new Intl.NumberFormat(undefined,{style:'percent',maximumFractionDigits:1}).format(n/total):'—';
function rate(n:number,total:number){
  return n>0&&total>0&&n/total<.001?'<'+percent(1,1000):percent(n,total);
}
const width=(n:number,total:number)=>total?n/total*100:0;
const segment=(label:string,tone:Tone,devices:Device[]):Segment=>({label,tone,deviceIds:devices.map(d=>d.id)});
const complianceKey=(d:Device)=>(d.compliance??'').trim().toLowerCase().replace(/[\s_-]/g,'');

function CardIcon({name}:{name:Icon}){
  const paths:Record<Icon,ReactNode>={
    compliance:<><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
    encryption:<><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2"/></>,
    activity:<><path d="M3 12h4l3-7 4 14 3-7h4"/></>,
    certificate:<><path d="M13 3H5v18h7M13 3v6h6l-6-6M19 9v3M8 7h2M8 12h4"/><circle cx="17" cy="16" r="3"/><path d="m15 18.5-1 3 3-1 3 1-1-3"/></>,
    integrity:<><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M10 18.5h4M12 6l-4 1.5v3c0 2.5 1.5 4 4 5 2.5-1 4-2.5 4-5v-3L12 6Z"/><path d="m10.5 10.5 1 1 2-2"/></>
  };
  return <span className="healthCardIcon" data-icon={name} aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg></span>;
}

function Card({title,subtitle,icon,children}:{title:string;subtitle:string;icon:Icon;children:ReactNode}){
  return <article className="healthOverviewCard"><header className="healthOverviewHead"><CardIcon name={icon}/><div><h2>{title}</h2><p>{subtitle}</p></div></header>{children}</article>;
}

function StatusRows({rows,total,detail,onInspect,bars=false}:{rows:Segment[];total:number;detail:string;onInspect:Inspect;bars?:boolean}){
  return <div className={'healthStatusRows'+(bars?' withBars':'')}>{rows.map(row=>{
    const n=row.deviceIds.length;
    return <button type="button" className="healthStatusRow" disabled={!n} key={row.label} onClick={()=>onInspect({label:row.label,detail,deviceIds:row.deviceIds})} aria-label={row.label+': '+fmt(n)+' devices ('+rate(n,total)+')'}><span className="healthStatusDot" style={{background:colors[row.tone]}} aria-hidden="true"/><span className="healthStatusLabel">{row.label}</span><strong>{fmt(n)}</strong><span className="healthStatusPercent">{rate(n,total)}</span>{bars&&<span className="healthStatusTrack" aria-hidden="true"><span style={{width:width(n,total)+'%',background:colors[row.tone]}}/></span>}</button>;
  })}</div>;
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
      <Card title="Compliance status" subtitle="Reported device compliance state" icon="compliance">
        <div className="healthDonutLayout"><StatusDonut rows={shownCompliance} total={total} headline={summary.compliant} label="compliant"/><StatusRows rows={shownCompliance} total={total} detail="Reported compliance status" onInspect={onInspect}/></div>
        {!total&&<p className="healthCardNote">No devices in the selected scope.</p>}
      </Card>
      <Card title="Encryption status" subtitle="Reported device encryption state" icon="encryption">
        <div className="healthDonutLayout"><StatusDonut rows={encryptionRows} total={total} headline={summary.encryption.encrypted} label="encrypted"/><StatusRows rows={encryptionRows} total={total} detail="Reported encryption status" onInspect={onInspect}/></div>
      </Card>
      <Card title="Compliance by activity" subtitle="Compliance rate within each check-in group" icon="activity">
        <div className="healthActivityRows">{(['active','inactive','unknown'] as const).map(state=>{
          const values=summary.complianceByActivity[state],n=summary.activity[state];
          const label=state==='active'?'Recently active':state==='inactive'?'Inactive':'Unknown check-in';
          const group=devices.filter(d=>activityState(d,assessmentTime)===state);
          return <button type="button" className="healthActivityRow" key={state} disabled={!n} onClick={()=>onInspect({label,detail:'All devices in this check-in group',deviceIds:group.map(d=>d.id)})} aria-label={label+': '+fmt(values.compliant)+' compliant of '+fmt(n)+' devices. Inspect all devices in this group.'}><span>{label}</span><strong>{fmt(values.compliant)} / {fmt(n)}</strong><span className="healthStatusPercent">{rate(values.compliant,n)}</span><span className="healthActivityTrack" aria-hidden="true"><span style={{width:width(values.compliant,n)+'%',background:colors.good}}/><span style={{width:width(values.noncompliant,n)+'%',background:colors.bad}}/><span style={{width:width(values.other,n)+'%',background:colors.neutral}}/></span></button>;
        })}</div>
        <div className="healthActivityLegend">{(['good','bad','neutral'] as const).map((tone,i)=><span key={tone}><i style={{background:colors[tone]}}/>{['Compliant','Noncompliant','Other'][i]}</span>)}</div>
        <p className="healthCardNote">{fmt(summary.complianceByActivity.active.noncompliant)} active noncompliant · {fmt(summary.complianceByActivity.inactive.noncompliant)} inactive noncompliant</p>
      </Card>
    </div>
    <div className={'healthOverviewGrid healthOverviewSecondary'+(mobile.length?'':' singleCard')}>
      <Card title="Management certificates" subtitle="Reported expiry relative to assessment time" icon="certificate">
        <StatusRows rows={certificateRows} total={total} detail="Reported management certificate status" onInspect={onInspect} bars/>
        <p className="healthCardNote">{fmt(total-summary.certificates.unknown)} of {fmt(total)} devices report a valid expiry date.</p>
      </Card>
      {mobile.length>0&&<Card title="Mobile device integrity" subtitle={'Reported jailbreak / root status · '+fmt(mobile.length)+' mobile devices'} icon="integrity">
        <StatusRows rows={integrityRows} total={mobile.length} detail="Reported mobile device integrity status" onInspect={onInspect} bars/>
        <p className="healthCardNote">Unknown means the status was not established by the export.</p>
      </Card>}
    </div>
  </div>;
}
