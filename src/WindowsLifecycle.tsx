import InsightCardHeader from './InsightCardHeader';
import { ExpandRowsButton, useExpandableRows } from './DashboardPresentation';
import { getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';
import type { Device } from './types';
import type { HealthSelection } from './HealthSecurity';

type Edition='Home / Pro'|'Enterprise / Education'|'Unknown / specialist';
type LifecycleTone='healthy'|'warning'|'expired'|'unknown';
type LifecycleRow={key:string;label:string;edition:Edition;releaseName:string|null;build:number|null;deviceIds:string[];endDate:string|null;remaining:string;percentage:number;tone:LifecycleTone};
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

export default function WindowsLifecycle({devices,title='Release lifecycle',onInspect,onReleaseClick,assessmentTime=Date.now()}:{devices:Device[];title?:string;onInspect?:(selection:HealthSelection)=>void;onReleaseClick?:(releaseName:string)=>void;assessmentTime?:number}){
  const rows=buildWindowsLifecycleRows(devices,assessmentTime);
  const expansion=useExpandableRows(rows);
  if(!rows.length)return null;
  const releaseCount=new Set(rows.filter(row=>row.releaseName!==null).map(row=>row.label)).size;
  const hasUnmapped=rows.some(row=>row.releaseName===null);
  const releaseCountLabel=releaseCount===0?'No mapped releases':formatCount(releaseCount)+(hasUnmapped?' mapped':'')+' release'+(releaseCount===1?'':'s');
  return <article className="dashboardCard windowsLifecycleCard standardInsightCard">
    <InsightCardHeader title={title} subtitle="Support by release and edition" icon="windows" className="dashboardCardHead windowsLifecycleHead" aside={releaseCountLabel}/>
    <div className="windowsLifecycleList">
      <div className="windowsLifecycleColumns" aria-hidden="true">
        <span>Windows release</span><span>Edition</span><span className="lifecycleNumber">Devices</span><span>End of support</span><span>Support remaining</span><span className="lifecycleNumber">Share</span>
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
              <span className="lifecycleField lifecycleNumber"><span className="lifecycleFieldLabel">Devices</span><strong className="lifecycleCount">{count}</strong></span>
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
