import InsightCardHeader from './InsightCardHeader';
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
  if(!rows.length)return null;
  return <article className="dashboardCard windowsLifecycleCard standardInsightCard">
    <InsightCardHeader title={title} subtitle="Support lifecycle by Windows release and reported edition family" icon="windows" className="dashboardCardHead windowsLifecycleHead" aside={<>{rows.length} groups</>}/>
    <div className="windowsLifecycleTableWrap"><table className="windowsLifecycleTable"><thead><tr><th>Windows version / edition</th><th>Devices</th><th>End of support</th><th>Support remaining</th><th>Percentage</th></tr></thead><tbody>{rows.map(row=>{
      const clickable=Boolean(onInspect||onReleaseClick&&row.releaseName);
      const activate=()=>{if(onInspect)onInspect({label:row.label+' · '+row.edition,detail:'Windows lifecycle group',deviceIds:row.deviceIds});else if(row.releaseName)onReleaseClick?.(row.releaseName)};
      return <tr key={row.key} className={`windowsLifecycleRow ${row.tone}${clickable?' clickable':''}`} role={clickable?'button':undefined} tabIndex={clickable?0:undefined} aria-label={clickable?`Show ${row.label}, ${row.edition} devices`:undefined} onClick={clickable?activate:undefined} onKeyDown={clickable?event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();activate()}}:undefined}><td><strong>{row.label}</strong><small className="lifecycleEdition">{row.edition}</small></td><td>{formatCount(row.deviceIds.length)}</td><td>{formatDate(row.endDate)}</td><td>{row.remaining}</td><td>{formatPercentage(row.percentage)}</td></tr>
    })}</tbody></table></div>
    <p className="dashboardListNote">Reference: {windowsReferenceDate}. Unknown or specialist editions require separate validation.</p>
  </article>;
}