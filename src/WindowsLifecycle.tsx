import { useState } from 'react';
import InsightCardHeader from './InsightCardHeader';
import { ExpandRowsButton, useExpandableRows } from './DashboardPresentation';
import { getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';
import type { Device } from './types';
import type { HealthSelection } from './HealthSecurity';

type Edition='Home / Pro'|'Enterprise / Education'|'Unknown / specialist';
type LifecycleTone='healthy'|'warning'|'expired'|'unknown';
type LifecycleRow={key:string;label:string;edition:Edition;releaseName:string|null;build:number|null;deviceIds:string[];endDate:string|null;remaining:string;percentage:number;tone:LifecycleTone};
type LifecycleSortKey='release'|'edition'|'devices'|'endDate'|'remaining'|'share';
type LifecycleSort={field:LifecycleSortKey;direction:'asc'|'desc'};
const lifecycleColumns:{field:LifecycleSortKey;label:string}[]=[
  {field:'release',label:'Windows release'},{field:'edition',label:'Edition'},{field:'devices',label:'Devices'},
  {field:'endDate',label:'End of support'},{field:'remaining',label:'Support remaining'},{field:'share',label:'Share'}
];
const initialSort:LifecycleSort={field:'endDate',direction:'asc'};
const releaseCollator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
const nextSort=(field:LifecycleSortKey,current:LifecycleSort):LifecycleSort=>({field,direction:field===current.field?(current.direction==='asc'?'desc':'asc'):field==='devices'||field==='share'?'desc':'asc'});
function SortIndicator({direction}:{direction?:'asc'|'desc'}){
  return <svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={direction==='asc'?'M8 13V3m-4 4 4-4 4 4':direction==='desc'?'M8 3v10m-4-4 4 4 4-4':'m5 6 3-3 3 3m-6 4 3 3 3-3'}/></svg>;
}
const formatCount=(n:number)=>n.toLocaleString();
const formatPercentage=(n:number)=>new Intl.NumberFormat(undefined,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1}).format(n);
function editionFamily(device:Device):Edition{
  const sku=Object.entries(device.raw).find(([name])=>/^SkuFamily$|^OS SKU$|^SKU$/i.test(name))?.[1]?.trim().toLowerCase()||'';
  if(/lts[bc]|iot|server|multi.?session|enterprise.?s$/.test(sku))return 'Unknown / specialist';
  if(/enterprise|education/.test(sku)&&!/pro.?education|professional.?education/.test(sku))return 'Enterprise / Education';
  return /home|pro|professional|^core/.test(sku)?'Home / Pro':'Unknown / specialist';
}
function endOfDay(value:string|null){return value&&/^\d{4}-\d{2}-\d{2}$/.test(value)?Date.parse(value+'T23:59:59.999Z'):NaN}
function monthsRemaining(value:string|null,assessmentTime:number){const end=endOfDay(value);if(!Number.isFinite(end))return null;if(end<assessmentTime)return -1;const a=new Date(assessmentTime),b=new Date(end);return Math.max(0,(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth()-(b.getUTCDate()<a.getUTCDate()?1:0))}
function describeRemaining(months:number|null){if(months===null)return 'Unknown';if(months<0)return 'Expired';if(months===0)return '< 1 month';if(months<12)return months+' month'+(months===1?'':'s');const years=Math.floor(months/12),rest=months%12;return years+' year'+(years===1?'':'s')+(rest?' '+rest+' month'+(rest===1?'':'s'):'')}
function formatDate(value:string|null){return Number.isFinite(endOfDay(value))?new Intl.DateTimeFormat(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(endOfDay(value))):'Unknown'}
export function buildWindowsLifecycleRows(devices:Device[],assessmentTime=Date.now()):LifecycleRow[]{
  const groups=new Map<string,LifecycleRow>();
  for(const device of devices){
    const release=getWindowsIntelligence(device.osVersion)?.release, edition=editionFamily(device);
    const key=release?release.product+'|'+release.version+'|'+edition:'unknown|'+edition;
    let group=groups.get(key);
    if(!group){
      const date=release?(edition==='Home / Pro'?release.endOfUpdatesHomePro:edition==='Enterprise / Education'?release.endOfUpdatesEnterpriseEducation:null):null;
      const endDate=Number.isFinite(endOfDay(date))?date:null,months=monthsRemaining(endDate,assessmentTime);
      group={key,label:release?release.product+' '+release.version:'Unmapped Windows version',edition,releaseName:release?.displayName??null,build:release?.build??null,deviceIds:[],endDate,remaining:describeRemaining(months),percentage:0,tone:months===null?'unknown':months<0?'expired':months<6?'warning':'healthy'};
      groups.set(key,group);
    }
    group.deviceIds.push(device.id);
  }
  return [...groups.values()].map(row=>({...row,percentage:row.deviceIds.length/devices.length})).sort((a,b)=>(a.endDate??'9999').localeCompare(b.endDate??'9999')||a.label.localeCompare(b.label)||a.edition.localeCompare(b.edition));
}

// Sort raw dates and counts (not their localized display strings); unknown values
// remain last in either direction. Support remaining follows the actual end date.
export function sortWindowsLifecycleRows(rows:LifecycleRow[],sort:LifecycleSort):LifecycleRow[]{
  const value=(row:LifecycleRow):string|number|null=>{
    switch(sort.field){
      case 'release':return row.releaseName===null?null:row.label;
      case 'edition':return row.edition==='Unknown / specialist'?null:row.edition;
      case 'devices':return row.deviceIds.length;
      case 'endDate':case 'remaining':return row.endDate;
      case 'share':return row.percentage;
    }
  };
  return [...rows].sort((a,b)=>{
    const av=value(a),bv=value(b);
    if(av===null||bv===null)return av===bv?0:av===null?1:-1;
    const comparison=typeof av==='number'&&typeof bv==='number'?av-bv:releaseCollator.compare(String(av),String(bv));
    return (sort.direction==='asc'?1:-1)*comparison;
  });
}

export default function WindowsLifecycle({devices,title='Release lifecycle',onInspect,onReleaseClick,assessmentTime=Date.now()}:{devices:Device[];title?:string;onInspect?:(selection:HealthSelection)=>void;onReleaseClick?:(releaseName:string)=>void;assessmentTime?:number}){
  const rows=buildWindowsLifecycleRows(devices,assessmentTime);
  const [sort,setSort]=useState<LifecycleSort>(initialSort);
  const expansion=useExpandableRows(sortWindowsLifecycleRows(rows,sort));
  const changeSort=(field:LifecycleSortKey)=>setSort(current=>nextSort(field,current));
  if(!rows.length)return null;
  const releaseCount=new Set(rows.filter(row=>row.releaseName!==null).map(row=>row.label)).size;
  const hasUnmapped=rows.some(row=>row.releaseName===null);
  const releaseCountLabel=releaseCount===0?'No mapped releases':formatCount(releaseCount)+(hasUnmapped?' mapped':'')+' release'+(releaseCount===1?'':'s');
  return <article className="dashboardCard windowsLifecycleCard standardInsightCard">
    <InsightCardHeader title={title} subtitle="Support by release and edition" icon="windows" className="dashboardCardHead windowsLifecycleHead" aside={releaseCountLabel}/>
    <div className="windowsLifecycleList">
      <div className="windowsLifecycleColumns" role="group" aria-label="Sort Windows lifecycle">
        {lifecycleColumns.map(({field,label})=>{
          const active=sort.field===field;
          const direction=nextSort(field,sort).direction;
          return <button key={field} type="button" className={`lifecycleSortHeader${field==='share'?' lifecycleNumber':''}`} aria-pressed={active} aria-label={`${label}: ${active?`sorted ${sort.direction==='asc'?'ascending':'descending'}. `:''}Sort ${direction==='asc'?'ascending':'descending'}`} onClick={()=>changeSort(field)}><span>{label}</span><SortIndicator direction={active?sort.direction:undefined}/></button>;
        })}
      </div>
      <div className="osVersionSortGlobal windowsLifecycleMobileSort">
        <span>Sort by</span>
        <select aria-label="Sort Windows lifecycle by" value={sort.field} onChange={event=>changeSort(event.target.value as LifecycleSortKey)}>
          {lifecycleColumns.map(({field,label})=><option key={field} value={field}>{label}</option>)}
        </select>
        <button type="button" aria-label={`Sorted ${sort.direction==='asc'?'ascending':'descending'}. Sort ${sort.direction==='asc'?'descending':'ascending'}`} onClick={()=>changeSort(sort.field)}><SortIndicator direction={sort.direction}/></button>
      </div>
      <div id={expansion.listId} className="windowsLifecycleRows" role="list" aria-label="Windows lifecycle by release and edition">
        {expansion.visible.map(row=>{
          const clickable=Boolean(onInspect||onReleaseClick&&row.releaseName);
          const activate=()=>{if(onInspect)onInspect({label:row.label+' · '+row.edition,detail:'Windows lifecycle group',deviceIds:row.deviceIds});else if(row.releaseName)onReleaseClick?.(row.releaseName)};
          const count=formatCount(row.deviceIds.length), date=formatDate(row.endDate), share=formatPercentage(row.percentage);
          const Row=clickable?'button':'div';
          return <div key={row.key} role="listitem">
            <Row className={`windowsLifecycleRow ${row.tone}${clickable?' clickable':''}`} {...(clickable?{type:'button' as const,onClick:activate,'aria-label':`Show ${row.label}, ${row.edition} devices · ${count} devices, end of support ${date}, support remaining ${row.remaining}, share ${share}`}:{})}>
              <span className="lifecycleField"><span className="lifecycleFieldLabel">Windows release</span><span className="lifecycleRelease">{row.label}</span></span>
              <span className="lifecycleField lifecycleEdition"><span className="lifecycleFieldLabel">Edition</span>{row.edition}</span>
              <span className="lifecycleField lifecycleDevices"><span className="lifecycleFieldLabel">Devices</span><strong className="lifecycleCount">{count}</strong></span>
              <span className="lifecycleField lifecycleDate"><span className="lifecycleFieldLabel">End of support</span>{date}</span>
              <span className="lifecycleField"><span className="lifecycleFieldLabel">Support remaining</span><span className="lifecycleRemaining">{row.remaining}</span></span>
              <span className="lifecycleField lifecycleNumber"><span className="lifecycleFieldLabel">Share</span>{share}</span>
            </Row>
          </div>
        })}
      </div>
    </div>
    <ExpandRowsButton {...expansion} label="release and edition combinations"/>
    <p className="dashboardListNote">Reference: {windowsReferenceDate}. Unknown or specialist editions require separate validation.</p>
  </article>;
}
