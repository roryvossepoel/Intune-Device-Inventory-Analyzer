import { useState } from 'react';
import InsightCardHeader, { InsightGlyph, deviceTypeGlyph, type InsightIcon } from './InsightCardHeader';
import { compareVersionValues } from './versionOrdering';
import DashboardSection from './DashboardSection';
import { categoryColor, chartColors, unknownCategory, ExpandRowsButton, useExpandableRows } from './DashboardPresentation';
import WindowsLifecycle from './WindowsLifecycle';
import HealthSecurity from './HealthSecurity';
import type { HealthSelection } from './HealthSecurity';
import { getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';
import { appleDeviceFamily, cellularCapability, hardwareType } from './hardwareClassification';
import type { Device } from './types';
import { inventoryAge, summarizeInventory, primaryUserKey } from './inventoryIntelligence';
import type { InventorySummary } from './inventoryIntelligence';

type DrillField='compliance'|'osVersion'|'manufacturer'|'model'|'user'|'encryption'|'checkInAge'|'enrollmentAge'|'inventoryQuality'|'deviceType'|'appleDeviceFamily'|'cellularCapability'|'windowsRelease'|'primaryUser'|'userDensity'|'ownership';
type Drill=(field:DrillField,label:string,value:string)=>void;
type Row=[string,number];
type SecurityTone='good'|'warn'|'bad';

const fmt=(n:number)=>n.toLocaleString();
const pct=(n:number,total:number)=>total?new Intl.NumberFormat(undefined,{style:'percent',maximumFractionDigits:1}).format(n/total):'—';
const clean=(v:string|null|undefined)=>v?.trim()||'Unknown';
const platformKey=(value:string)=>value==='ios'||value==='ipados'?'applemobile':value;

function rawValue(device:Device,patterns:RegExp[]){for(const [name,value] of Object.entries(device.raw)){if(patterns.some(p=>p.test(name))&&value?.trim())return value.trim()}return ''}
function countValues(values:string[]){return Object.entries(values.reduce<Record<string,number>>((a,v)=>{a[v]=(a[v]??0)+1;return a},Object.create(null))).sort((a,b)=>b[1]-a[1]) as Row[]}
function architecture(device:Device){return rawValue(device,[/^ProcessorArchitecture$/i,/^Architecture$/i])||'Unknown'}
function macArchitecture(device:Device){const value=architecture(device).toLowerCase();if(/arm64|aarch64/.test(value))return 'Apple Silicon';if(/x64|x86_64|amd64/.test(value))return 'Intel';return 'Unknown'}
function joinType(device:Device){return rawValue(device,[/^JoinType$/i,/^Join type$/i])||'Unknown'}
function sku(device:Device){return rawValue(device,[/^SkuFamily$/i,/^OS SKU$/i,/^SKU$/i])||'Unknown'}
function patchLevel(device:Device){return rawValue(device,[/^Security patch level$/i])}
function managedBy(device:Device){return clean(device.managedBy)}
function enrollmentDate(device:Device){return rawValue(device,[/^Enrollment date$/i,/^EnrollmentDateTime$/i,/^Enrolled date$/i])}

function androidMode(device:Device){
  const source=clean(device.sourceOS);
  const raw=rawValue(device,[/^ManagementMode$/i,/^Management mode$/i,/^EnrollmentType$/i,/^Enrollment type$/i]);
  const value=raw||source;
  if(/^aosp/i.test(value))return value.replace(/^AOSP\s*/i,'AOSP ');
  const match=value.match(/\((.+)\)/);
  if(match)return match[1];
  if(/corporate.*work profile|cope/i.test(value))return 'Corporate-owned work profile (COPE)';
  if(/fully managed|cobo/i.test(value))return 'Fully managed (COBO)';
  if(/dedicated|cosu/i.test(value))return 'Dedicated (COSU)';
  if(/personally.*work profile|byod/i.test(value))return 'Personally owned work profile (BYOD)';
  return value==='Android'?'Android / Unknown':value;
}
function supervision(device:Device){const value=rawValue(device,[/^Supervised$/i]);if(/^true$/i.test(value))return 'Supervised';if(/^false$/i.test(value))return 'Not supervised';return 'Unknown'}

function storageNumber(device:Device,name:'Total storage'|'Free storage'){
  const patterns=name==='Total storage'?[/^Total storage$/i]:[/^Free storage$/i];
  const value=rawValue(device,patterns);
  if(!value)return null;
  const parsed=Number(value.replace(/[^0-9.-]/g,''));
  return Number.isFinite(parsed)&&parsed>=0?parsed:null;
}
function storageAvailability(device:Device){
  const total=storageNumber(device,'Total storage'),free=storageNumber(device,'Free storage');
  if(total===null||free===null||total<=0||free>total)return 'Unknown';
  return free/total*100<10?'< 10% free':free/total*100<20?'10–20% free':'20%+ free';
}
function storageAvailabilityRows(devices:Device[]):Row[]{
  const counts=countValues(devices.map(storageAvailability));
  return ['20%+ free','10–20% free','< 10% free','Unknown'].map(label=>[label,counts.find(([name])=>name===label)?.[1]??0]);
}

function platformDevices(allDevices:Device[],selectedPlatform:string|null,target:string,currentScope:Device[]){
  if(selectedPlatform)return selectedPlatform===target?currentScope:[];
  return allDevices.filter(d=>platformKey(d.platform)===target);
}

function versionPositionRows(rows:Row[]):Row[]{
  const unknown=rows.filter(([label])=>/^unknown$/i.test(label)).reduce((sum,[,count])=>sum+count,0);
  const known=rows.filter(([label])=>!/^unknown$/i.test(label)).sort((a,b)=>compareVersionValues(a[0],b[0],'desc'));
  return [
    ['Newest observed version',known[0]?.[1]??0],
    ['Second newest observed',known[1]?.[1]??0],
    ['Older versions',known.slice(2).reduce((sum,[,count])=>sum+count,0)],
    ['Unknown',unknown]
  ];
}
export type VersionSort={field:'version'|'devices';direction:'asc'|'desc'};
const defaultVersionSort:VersionSort={field:'version',direction:'desc'};
export function sortVersionRows(rows:Row[],sort:VersionSort=defaultVersionSort){
  const direction=sort.direction==='asc'?1:-1;
  return [...rows].sort((a,b)=>{
    const versions=compareVersionValues(a[0],b[0],sort.direction),counts=direction*(a[1]-b[1]);
    return (sort.field==='devices'?counts||versions:versions||counts)||a[0].localeCompare(b[0]);
  });
}
function VersionSortControl({sort,onChange}:{sort:VersionSort;onChange:(sort:VersionSort)=>void}){
  const title=sort.field==='devices'?(sort.direction==='desc'?'Most devices first':'Fewest devices first'):(sort.direction==='desc'?'Newest version first':'Oldest version first');
  return <div className="osVersionSortGlobal"><span>Sort</span><select aria-label="Sort versions" value={sort.field} onChange={event=>onChange({field:event.target.value as VersionSort['field'],direction:'desc'})}><option value="version">Version</option><option value="devices">Devices</option></select><button type="button" data-direction={sort.direction} aria-label={title} title={title} onClick={()=>onChange({...sort,direction:sort.direction==='desc'?'asc':'desc'})}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11"/><path d="m4.75 6 3.25-3.5L11.25 6"/></svg></button></div>;
}
function versionCount(rows:Row[]){return rows.filter(([label])=>!/^unknown$/i.test(label)).length}
function hasKnownRows(rows:Row[]){return rows.some(([label,count])=>count>0&&!/^unknown$/i.test(label)&&!/^other \/ unknown$/i.test(label))}

export default function DashboardSections({devices,allDevices,total,compliance,compliant,noncompliant,grace,stale,platform,drill,assessmentTime=Date.now(),summary=summarizeInventory(devices,assessmentTime),onInspect}:{onInspect:(selection:HealthSelection)=>void;assessmentTime?:number;summary?:InventorySummary;devices:Device[];allDevices:Device[];total:number;compliance:Row[];compliant:number;noncompliant:number;grace:number;stale:number;platform:string|null;drill:Drill}){
  const inspect=(group:Device[],title:string,detail:string)=>onInspect({label:title,detail,deviceIds:group.map(d=>d.id)});
  const inspectCategory=(group:Device[],title:string,selector:(d:Device)=>string)=>(label:string)=>inspect(group.filter(d=>selector(d)===label),title+' · '+label,'Matching devices in the selected scope');
  const [versionSorts,setVersionSorts]=useState<Record<string,VersionSort>>({});
  const sortFor=(platform:string)=>versionSorts[platform]??defaultVersionSort;
  const sortControl=(platform:string)=><VersionSortControl sort={sortFor(platform)} onChange={value=>setVersionSorts(state=>({...state,[platform]:value}))}/>;
  const daysSince=(value:string|null)=>inventoryAge(value,assessmentTime);
  const daysOld=(value:string)=>inventoryAge(value,assessmentTime);
  const windows=platformDevices(allDevices,platform,'windows',devices);
  const android=platformDevices(allDevices,platform,'android',devices);
  const apple=platformDevices(allDevices,platform,'applemobile',devices);
  const macos=platformDevices(allDevices,platform,'macos',devices);
  const linux=platformDevices(allDevices,platform,'linux',devices);

  const staleBuckets:Row[]=[
    ['0–7 days',devices.filter(d=>{const age=daysSince(d.lastCheckIn);return age!==null&&age<=7}).length],
    ['8–30 days',devices.filter(d=>{const age=daysSince(d.lastCheckIn);return age!==null&&age>7&&age<=30}).length],
    ['31–90 days',devices.filter(d=>{const age=daysSince(d.lastCheckIn);return age!==null&&age>30&&age<=90}).length],
    ['90+ days',devices.filter(d=>{const age=daysSince(d.lastCheckIn);return age!==null&&age>90}).length],
    ['Unknown',devices.filter(d=>daysSince(d.lastCheckIn)===null).length]
  ];
  const enrollmentBuckets:Row[]=[
    ['0–30 days',devices.filter(d=>{const age=daysOld(enrollmentDate(d));return age!==null&&age<=30}).length],
    ['31–90 days',devices.filter(d=>{const age=daysOld(enrollmentDate(d));return age!==null&&age>30&&age<=90}).length],
    ['91–365 days',devices.filter(d=>{const age=daysOld(enrollmentDate(d));return age!==null&&age>90&&age<=365}).length],
    ['1+ year',devices.filter(d=>{const age=daysOld(enrollmentDate(d));return age!==null&&age>365}).length],
    ['Unknown',devices.filter(d=>daysOld(enrollmentDate(d))===null).length]
  ];
  const serials=devices.map(d=>d.serialNumber?.trim()).filter((v):v is string=>!!v);
  const names=devices.map(d=>d.deviceName?.trim()).filter((v):v is string=>!!v);
  const serialCounts=countValues(serials);
  const nameCounts=countValues(names);
  const duplicateSerialValues=new Set(serialCounts.filter(([,n])=>n>1).map(([value])=>value));
  const duplicateNameValues=new Set(nameCounts.filter(([,n])=>n>1).map(([value])=>value));
  const duplicateSerials=serialCounts.filter(([,n])=>n>1).reduce((sum,[,n])=>sum+n,0);
  const duplicateNames=nameCounts.filter(([,n])=>n>1).reduce((sum,[,n])=>sum+n,0);
  const inventoryQuality:Row[]=[
    ['Duplicate serial entries',duplicateSerials],
    ['Duplicate device names',duplicateNames],
    ['Missing serial number',total-serials.length],
    ['Missing manufacturer',devices.filter(d=>!d.manufacturer?.trim()).length],
    ['Missing model',devices.filter(d=>!d.model?.trim()).length],
    ['Unknown platform',devices.filter(d=>d.platform==='unknown').length],
    ['Missing / invalid last check-in',devices.filter(d=>daysSince(d.lastCheckIn)===null).length]
  ];
  const inventoryQualityAffected=devices.filter(device=>{
    const serial=device.serialNumber?.trim();
    const name=device.deviceName?.trim();
    return (!!serial&&duplicateSerialValues.has(serial))||
      (!!name&&duplicateNameValues.has(name))||
      !serial||
      !device.manufacturer?.trim()||
      !device.model?.trim()||
      device.platform==='unknown'||
      daysSince(device.lastCheckIn)===null;
  }).length;

  const manufacturers=countValues(devices.map(d=>clean(d.manufacturer))).filter(([label])=>label!=='Unknown');
  const knownManufacturerDevices=manufacturers.reduce((sum,[,n])=>sum+n,0);
  const topFiveManufacturers=manufacturers.slice(0,5).reduce((sum,[,n])=>sum+n,0);
  const models=countValues(devices.map(d=>clean(d.model))).filter(([label])=>label!=='Unknown');
  const knownModelDevices=models.reduce((sum,[,n])=>sum+n,0);
  const topFiveModels=models.slice(0,5).reduce((sum,[,n])=>sum+n,0);
  const biosDevices=windows.filter(d=>rawValue(d,[/^SystemManagementBIOSVersion$/i]));
  const biosModels=new Map<string,Set<string>>();
  for(const d of biosDevices){const model=d.model?.trim();if(!model)continue;const versions=biosModels.get(model)??new Set<string>();versions.add(rawValue(d,[/^SystemManagementBIOSVersion$/i]));biosModels.set(model,versions)}
  const biosVersionSpread:Row[]=models.filter(([model])=>biosModels.has(model)).map(([model])=>[model,biosModels.get(model)!.size]);
  const {types,modelTypes}=classifyFleetModelTypes(devices);
  const knownTypeDevices=types.filter(([label])=>label!=='Unknown').reduce((sum,[,n])=>sum+n,0);
  const computerDevices=types.filter(([label])=>label==='Laptop'||label==='Desktop').reduce((sum,[,n])=>sum+n,0);
  const ownership=countValues(devices.map(d=>clean(d.ownership)));
  const userCounts=countValues(devices.map(primaryUserKey).filter(Boolean));
  const noPrimaryUser=devices.filter(d=>!primaryUserKey(d)).length;
  const identifiedUsers=userCounts.length;
  const primaryUserCoverage:Row[]=[['Primary user assigned',Math.max(0,total-noPrimaryUser)],['No primary user',noPrimaryUser]];
  const userDensity:Row[]=[
    ['1 device',userCounts.filter(([,n])=>n===1).length],
    ['2 devices',userCounts.filter(([,n])=>n===2).length],
    ['3 devices',userCounts.filter(([,n])=>n===3).length],
    ['4 devices',userCounts.filter(([,n])=>n===4).length],
    ['5+ devices',userCounts.filter(([,n])=>n>=5).length]
  ];

  const windowsVersions=countValues(windows.map(d=>clean(d.osVersion)));
  const androidVersions=countValues(android.map(d=>clean(d.osVersion)));
  const appleVersions=countValues(apple.map(d=>clean(d.osVersion)));
  const macosVersions=countValues(macos.map(d=>clean(d.osVersion)));
  const linuxVersions=countValues(linux.map(d=>clean(d.osVersion)));
  const macPosition=versionPositionRows(macosVersions);
  const macKnown=macosVersions.filter(([label])=>!/^unknown$/i.test(label)).sort((a,b)=>compareVersionValues(a[0],b[0],'desc'));
  const macPositionFor=(d:Device)=>{const label=clean(d.osVersion);return /^unknown$/i.test(label)?'Unknown':label===macKnown[0]?.[0]?'Newest observed version':label===macKnown[1]?.[0]?'Second newest observed':'Older versions'};
  const osGroups:Record<string,Device[]>={'Windows':windows,'Android':android,'iOS / iPadOS':apple,'macOS':macos,'Linux':linux,'Other / Unknown':devices.filter(d=>!['windows','android','applemobile','macos','linux'].includes(platformKey(d.platform)))};


  const windowsSkus=countValues(windows.map(sku));
  const windowsArch=countValues(windows.map(architecture));
  const windowsOwnership=countValues(windows.map(d=>clean(d.ownership)));
  const windowsJoin=countValues(windows.map(joinType));
  const windowsManaged=countValues(windows.map(managedBy));
  const windowsStorage=storageAvailabilityRows(windows);
  const windowsBehind=windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='behind').length;
  const windowsEditionReview=windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='edition-review').length;

  const androidPatchFreshness:Row[]=[
    ['≤ 30 days',android.filter(d=>{const age=daysOld(patchLevel(d));return age!==null&&age<=30}).length],
    ['31–60 days',android.filter(d=>{const age=daysOld(patchLevel(d));return age!==null&&age>30&&age<=60}).length],
    ['61–90 days',android.filter(d=>{const age=daysOld(patchLevel(d));return age!==null&&age>60&&age<=90}).length],
    ['> 90 days',android.filter(d=>{const age=daysOld(patchLevel(d));return age!==null&&age>90}).length],
    ['Unknown',android.filter(d=>daysOld(patchLevel(d))===null).length]
  ];
  const androidOldPatch=androidPatchFreshness.find(([label])=>label==='> 90 days')?.[1]??0;
  const androidUnknownPatch=androidPatchFreshness.find(([label])=>label==='Unknown')?.[1]??0;
  const androidModes=countValues(android.map(androidMode));
  const androidCellular=countValues(android.map(cellularCapability));

  const appleFamilies=countValues(apple.map(appleDeviceFamily));
  const appleCellular=countValues(apple.map(cellularCapability));
  const appleSupervision=countValues(apple.map(supervision));
  const appleStorage=storageAvailabilityRows(apple);
  const macArch=countValues(macos.map(macArchitecture));
  const linuxArch=countValues(linux.map(architecture));
  const linuxJoin=countValues(linux.map(joinType));

  const knownPlatforms=windows.length+android.length+apple.length+macos.length+linux.length;
  const osBreakdown:Row[]=[
    ['Windows',windows.length],
    ['Android',android.length],
    ['iOS / iPadOS',apple.length],
    ['macOS',macos.length],
    ['Linux',linux.length],
    ['Other / Unknown',Math.max(0,total-knownPlatforms)]
  ];
  const versionSpread:Row[]=[
    ['Windows',versionCount(windowsVersions)],
    ['Android',versionCount(androidVersions)],
    ['iOS / iPadOS',versionCount(appleVersions)],
    ['macOS',versionCount(macosVersions)],
    ['Linux',versionCount(linuxVersions)]
  ];
  const osAttention:[number,string,string,(()=>void)|undefined][]=[
    [windowsBehind,'Windows behind known build','warn',()=>inspect(windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='behind'),'Windows behind known build','Reported reference signal')],
    [windowsEditionReview,'Windows edition review','neutral',()=>inspect(windows.filter(d=>getWindowsIntelligence(d.osVersion)?.updateHealth==='edition-review'),'Windows edition review','Reported reference signal')],
    [androidOldPatch,'Android patch older than 90 days','warn',()=>inspect(android.filter(d=>(daysOld(patchLevel(d))??0)>90),'Android patch older than 90 days','Reported reference signal')],
    [androidUnknownPatch,'Android patch date unknown','neutral',()=>inspect(android.filter(d=>daysOld(patchLevel(d))===null),'Android patch date unknown','Reported reference signal')],
    [Math.max(0,total-knownPlatforms),'Unknown operating system','warn',()=>inspect(osGroups['Other / Unknown'],'Unknown operating system','Reported operating system')]
  ];

  return <>
    <DashboardSection icon="security" title="Health & Security" subtitle="Reported compliance, encryption and security status.">
      <HealthSecurity devices={devices} summary={summary} assessmentTime={assessmentTime} onInspect={onInspect}/>
    </DashboardSection>

    <DashboardSection icon="activity" title="Inventory & Activity" subtitle="Inventory freshness, activity and data quality.">
      <div className="extendedInsightGrid inventoryActivityGrid">
        <Card title="Check-in age" icon="clock" subtitle="Time since last Intune check-in"><Distribution rows={staleBuckets} total={total} colorFor={label=>label==='Unknown'?chartColors.neutral:label==='90+ days'?chartColors.bad:label==='31–90 days'?chartColors.warn:chartColors.good} onClick={label=>drill('checkInAge','Check-in age',label)}/></Card>
        <Card title="Enrollment age" icon="calendar" subtitle="Time since Intune enrollment"><Distribution rows={enrollmentBuckets} total={total} colorFor={label=>label==='Unknown'?chartColors.neutral:chartColors.blue} onClick={label=>drill('enrollmentAge','Enrollment age',label)}/></Card>
        <Card title="Inventory quality" icon="quality" subtitle="Duplicates and missing data"><div className="inventoryQualitySummary"><strong>{fmt(inventoryQualityAffected)}</strong><span>{inventoryQualityAffected===1?'device needs':'devices need'} data-quality review</span></div><SignalList rows={inventoryQuality.map(([label,value])=>[value,label,value?'warn':'neutral',value?()=>drill('inventoryQuality','Inventory quality',label):undefined])}/></Card>
      </div>
    </DashboardSection>

    <DashboardSection icon="fleet" title="Fleet & Hardware" subtitle="Device types, manufacturers and models.">
      <div className="extendedInsightGrid fleetInsightGrid">
        <Card title="Device types" icon="devices" subtitle="Inferred from inventory & models"><Distribution rows={types} total={total} itemsLabel="device types" iconFor={deviceTypeGlyph} onClick={label=>drill('deviceType','Device type',label)}/><p className="dashboardListNote">{knownTypeDevices?`Laptop and desktop share: ${pct(computerDevices,knownTypeDevices)} of devices with a known type`:'No known device types'} · {fmt(total-knownTypeDevices)} unknown</p></Card>
        <Card className="fleetManufacturerCard" title="Manufacturers" icon="manufacturer" subtitle="Top reported manufacturers"><Distribution rows={manufacturers} total={total} itemsLabel="manufacturers" onClick={label=>drill('manufacturer','Manufacturer',label)}/><p className="dashboardListNote">{knownManufacturerDevices?`Top ${Math.min(5,manufacturers.length)} manufacturer share: ${pct(topFiveManufacturers,knownManufacturerDevices)} of devices with a known manufacturer`:'No known manufacturers'} · {fmt(total-knownManufacturerDevices)} unknown</p></Card>
        <Card title="Models" icon="model" subtitle="Most common reported models"><Distribution rows={models} total={total} itemsLabel="models" iconFor={label=>deviceTypeGlyph(modelTypes.get(label)??'Unknown')} iconDescriptionFor={label=>modelTypes.get(label)??'Unknown'} onClick={label=>drill('model','Model',label)}/><p className="dashboardListNote">{knownModelDevices?`Top ${Math.min(5,models.length)} model share: ${pct(topFiveModels,knownModelDevices)} of devices with a known model`:'No known models'} · {fmt(total-knownModelDevices)} unknown</p></Card>
      </div>
    </DashboardSection>

    <DashboardSection icon="users" title="Users & Ownership" subtitle="Primary users, device density and ownership.">
      <div className="extendedInsightGrid usersOwnershipGrid">
        <Card className="usersPrimaryCoverageCard" title="Primary user coverage" icon="user" subtitle="Devices with a primary user"><div className="usersDonutLayout"><Donut total={total} items={primaryUserCoverage} center={pct(total-noPrimaryUser,total)} label="assigned"/><Distribution rows={primaryUserCoverage} total={total} legend iconFor={primaryUserRowIcon} onClick={label=>drill('primaryUser','Primary user',label==='Primary user assigned'?'Has primary user':'No primary user')}/></div></Card>
        {identifiedUsers>0&&<Card className="usersDensityCard" title="Devices per user" icon="users" subtitle="Device count by primary user"><Distribution rows={userDensity} total={identifiedUsers} itemsLabel="device-count groups" iconFor={userDensityRowIcon} onClick={label=>drill('userDensity','Devices per user',label)}/><p className="dashboardListNote">{fmt(identifiedUsers)} identified users · {identifiedUsers?((total-noPrimaryUser)/identifiedUsers).toFixed(2):'—'} devices per user on average</p></Card>}
        <Card className="usersOwnershipCard" title="Ownership" icon="ownership" subtitle="Reported ownership states"><div className="usersDonutLayout"><Donut total={total} items={ownership} center={fmt(total)} label="devices"/><Distribution rows={ownership} total={total} legend iconFor={ownershipRowIcon} onClick={label=>drill('ownership','Ownership',label)}/></div></Card>
      </div>
    </DashboardSection>

    <DashboardSection icon="lifecycle" title="Operating Systems" subtitle="Operating system distribution, versions and reference signals.">
      <div className="dashboardMainGrid osOverviewGrid">
        <Card title="OS breakdown" icon="os" subtitle="Devices by operating system"><div className="hardwareDonutLayout"><Donut total={total} items={osBreakdown} center={fmt(total)} label="devices"/><Distribution rows={osBreakdown} total={total} legend iconFor={platformRowIcon} onClick={label=>inspect(osGroups[label],'OS breakdown · '+label,'Devices by operating system')}/></div></Card>
        <Card title="Version fragmentation" icon="versions" subtitle="Distinct versions per platform"><MetricList rows={versionSpread} iconFor={platformRowIcon}/></Card>
        <Card title="OS reference signals" icon="signals" subtitle="Patch and build observations"><SignalList rows={osAttention}/><p className="dashboardListNote">Windows reference: {windowsReferenceDate}. Observations are not a vulnerability assessment.</p></Card>
      </div>
    </DashboardSection>

    {windows.length>0&&<DashboardSection icon="lifecycle" title="Windows" subtitle={`${fmt(windows.length)} Windows devices · lifecycle, editions, hardware and management.`} className="platformCategory platformCategory-windows">
      <div className="extendedInsightGrid windowsLifecycleGrid" style={{gridTemplateColumns:'1fr'}}><WindowsLifecycle devices={windows} title="Windows lifecycle" onInspect={onInspect} assessmentTime={assessmentTime}/></div>
      <div className="extendedInsightGrid twoInsightGrid windowsSummaryGrid">
        {hasKnownRows(windowsSkus)&&<PlatformCard className="windowsCompositionCard windowsEditionCard" platform="windows" title="Windows edition" icon="os" subtitle="Reported Windows editions"><Distribution rows={windowsSkus} total={windows.length} onClick={label=>onInspect({label:'Windows edition · '+label,detail:'Reported windows edition',deviceIds:windows.filter(d=>(sku)(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(windowsArch)&&<PlatformCard className="windowsCompositionCard windowsArchitectureCard" platform="windows" title="Windows architecture" icon="architecture" subtitle="Reported CPU architecture"><Distribution rows={windowsArch} total={windows.length} onClick={label=>onInspect({label:'Windows architecture · '+label,detail:'Reported windows architecture',deviceIds:windows.filter(d=>(architecture)(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(windowsOwnership)&&<PlatformCard className="windowsCompositionCard windowsOwnershipCard" platform="windows" title="Ownership" icon="ownership" subtitle="Company vs. personal devices"><Distribution rows={windowsOwnership} total={windows.length} iconFor={ownershipRowIcon} onClick={label=>onInspect({label:'Windows ownership · '+label,detail:'Reported windows ownership',deviceIds:windows.filter(d=>(d=>clean(d.ownership))(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(windowsJoin)&&<PlatformCard className="windowsCompositionCard windowsJoinTypeCard" platform="windows" title="Windows join type" icon="join" subtitle="Microsoft Entra join states"><Distribution rows={windowsJoin} total={windows.length} onClick={label=>onInspect({label:'Windows join type · '+label,detail:'Reported windows join type',deviceIds:windows.filter(d=>(joinType)(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(windowsManaged)&&windowsManaged.length>1&&<PlatformCard className="windowsCompositionCard windowsManagedByCard" platform="windows" title="Managed by" icon="management" subtitle="Reported management agent"><Distribution rows={windowsManaged} total={windows.length} onClick={label=>onInspect({label:'Windows managed by · '+label,detail:'Reported windows managed by',deviceIds:windows.filter(d=>(managedBy)(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {biosDevices.length>0&&<PlatformCard platform="windows" title="BIOS inventory" icon="architecture" subtitle="BIOS versions per reported model"><MetricList rows={biosVersionSpread}/><p className="dashboardListNote">{fmt(biosDevices.length)} of {fmt(windows.length)} Windows devices report BIOS information. Version diversity is not a firmware compliance assessment.</p></PlatformCard>}
        {hasKnownRows(windowsStorage)&&<PlatformCard className="windowsCompositionCard windowsStorageCard storageAvailabilityCard" platform="windows" title="Storage availability" icon="storage" subtitle="Free share of reported capacity"><Distribution rows={windowsStorage} total={windows.length} colorFor={storageTone} onClick={inspectCategory(windows,'Windows storage availability',storageAvailability)}/></PlatformCard>}
      </div>
    </DashboardSection>}

    {android.length>0&&<DashboardSection icon="lifecycle" title="Android" subtitle={`${fmt(android.length)} Android devices · versions, patches and management.`} className="platformCategory platformCategory-android osVersionSortEnhanced reactVersionSort" aside={sortControl('android')}>
      <div className="extendedInsightGrid twoInsightGrid">
        <PlatformCard className="osVersionCard" platform="android" title="Android versions" icon="android" subtitle={`${fmt(android.length)} devices · ${androidVersions.length} version${androidVersions.length===1?'':'s'}`}><Distribution rows={sortVersionRows(androidVersions,sortFor('android'))} total={android.length} itemsLabel="versions" onClick={inspectCategory(android,'Android version',d=>clean(d.osVersion))}/></PlatformCard>
        {hasKnownRows(androidPatchFreshness)&&<PlatformCard platform="android" title="Security patch freshness" icon="lifecycle" subtitle="Age of reported patch level"><Distribution rows={androidPatchFreshness} total={android.length} showZero colorFor={label=>label==='Unknown'?chartColors.neutral:label==='> 90 days'?chartColors.bad:label==='61–90 days'?chartColors.warn:chartColors.good} onClick={label=>{const group=android.filter(d=>{const age=daysOld(patchLevel(d));return label==='Unknown'?age===null:age!==null&&(label==='≤ 30 days'?age<=30:label==='31–60 days'?age>30&&age<=60:label==='61–90 days'?age>60&&age<=90:age>90)});onInspect({label:'Android security patch · '+label,detail:'Reported patch age',deviceIds:group.map(d=>d.id)})}}/></PlatformCard>}
        {hasKnownRows(androidCellular)&&<PlatformCard platform="android" title="Cellular capability" icon="cellular" subtitle="Reported cellular support"><Distribution rows={androidCellular} total={android.length} onClick={label=>onInspect({label:'Android cellular capability · '+label,detail:'Reported device state',deviceIds:android.filter(d=>cellularCapability(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(androidModes)&&<PlatformCard platform="android" title="Android management type" icon="management" subtitle="Reported management modes"><Distribution rows={androidModes} total={android.length} onClick={inspectCategory(android,'Android management type',androidMode)}/></PlatformCard>}
      </div>
    </DashboardSection>}

    {apple.length>0&&<DashboardSection icon="lifecycle" title="iOS / iPadOS" subtitle={`${fmt(apple.length)} Apple mobile devices · versions, hardware and management.`} className="platformCategory platformCategory-applemobile osVersionSortEnhanced reactVersionSort" aside={sortControl('applemobile')}>
      <div className="extendedInsightGrid twoInsightGrid">
        <AppleFamilyVersionCards devices={apple} onInspect={onInspect} sort={sortFor('applemobile')}/>
        {hasKnownRows(appleFamilies)&&<PlatformCard platform="applemobile" title="Device family" icon="devices" subtitle="iPhone and iPad distribution"><Distribution rows={appleFamilies} total={apple.length} iconFor={appleFamilyRowIcon} onClick={label=>drill('appleDeviceFamily','Device family',label)}/></PlatformCard>}
        {hasKnownRows(appleCellular)&&<PlatformCard platform="applemobile" title="Cellular capability" icon="cellular" subtitle="Reported cellular support"><Distribution rows={appleCellular} total={apple.length} onClick={label=>onInspect({label:'Apple cellular capability · '+label,detail:'Reported device state',deviceIds:apple.filter(d=>cellularCapability(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(appleSupervision)&&<PlatformCard platform="applemobile" title="Supervision" icon="compliance" subtitle="Reported Intune supervision"><Distribution rows={appleSupervision} total={apple.length} onClick={label=>onInspect({label:'Apple supervision · '+label,detail:'Reported device state',deviceIds:apple.filter(d=>supervision(d)===label).map(d=>d.id)})}/></PlatformCard>}
        {hasKnownRows(appleStorage)&&<PlatformCard className="storageAvailabilityCard" platform="applemobile" title="Storage availability" icon="storage" subtitle="Free share of reported capacity"><Distribution rows={appleStorage} total={apple.length} colorFor={storageTone} onClick={inspectCategory(apple,'Apple storage availability',storageAvailability)}/></PlatformCard>}
      </div>
    </DashboardSection>}

    {macos.length>0&&<DashboardSection icon="lifecycle" title="macOS" subtitle={`${fmt(macos.length)} macOS devices · versions and architecture.`} className="platformCategory platformCategory-macos osVersionSortEnhanced reactVersionSort" aside={sortControl('macos')}>
      <div className="extendedInsightGrid twoInsightGrid">
        <PlatformCard className="osVersionCard" platform="macos" title="macOS versions" icon="macos" subtitle={`${fmt(macos.length)} devices · ${macosVersions.length} version${macosVersions.length===1?'':'s'}`}><Distribution rows={sortVersionRows(macosVersions,sortFor('macos'))} total={macos.length} itemsLabel="versions" onClick={inspectCategory(macos,'macOS version',d=>clean(d.osVersion))}/></PlatformCard>
        <PlatformCard platform="macos" title="Version position" icon="versions" subtitle="Compared with newest observed"><Distribution rows={macPosition} total={macos.length} onClick={inspectCategory(macos,'macOS version position',macPositionFor)}/></PlatformCard>
        {hasKnownRows(macArch)&&<PlatformCard platform="macos" title="Architecture" icon="architecture" subtitle="Apple Silicon and Intel"><Distribution rows={macArch} total={macos.length} onClick={inspectCategory(macos,'macOS architecture',macArchitecture)}/></PlatformCard>}
      </div>
    </DashboardSection>}

    {linux.length>0&&<DashboardSection icon="lifecycle" title="Linux" subtitle={`${fmt(linux.length)} Linux devices · versions, architecture and management.`} className="platformCategory platformCategory-linux osVersionSortEnhanced reactVersionSort" aside={sortControl('linux')}>
      <div className="extendedInsightGrid twoInsightGrid">
        <PlatformCard className="osVersionCard" platform="linux" title="Linux versions" icon="linux" subtitle={`${fmt(linux.length)} devices · ${linuxVersions.length} version${linuxVersions.length===1?'':'s'}`}><Distribution rows={sortVersionRows(linuxVersions,sortFor('linux'))} total={linux.length} itemsLabel="versions" onClick={inspectCategory(linux,'Linux version',d=>clean(d.osVersion))}/></PlatformCard>
        {hasKnownRows(linuxArch)&&<PlatformCard platform="linux" title="Architecture" icon="architecture" subtitle="Reported processor architecture"><Distribution rows={linuxArch} total={linux.length} onClick={inspectCategory(linux,'Linux architecture',architecture)}/></PlatformCard>}
        {hasKnownRows(linuxJoin)&&<PlatformCard platform="linux" title="Join state" icon="join" subtitle="Reported Microsoft Entra state"><Distribution rows={linuxJoin} total={linux.length} onClick={inspectCategory(linux,'Linux join state',joinType)}/></PlatformCard>}
      </div>
    </DashboardSection>}
  </>;
}

function Card({title,subtitle,icon,children,tone,className=''}:{title:string;subtitle:string;icon:InsightIcon;children:React.ReactNode;tone?:SecurityTone;className?:string}){return <article className={`dashboardCard extendedInsightCard standardInsightCard${tone?` tone-${tone}`:''}${className?` ${className}`:''}`}><InsightCardHeader title={title} subtitle={subtitle} icon={icon} className="dashboardCardHead insightCardHead"/>{children}</article>}
function PlatformCard({platform,title,subtitle,icon,children,className=''}:{platform:string;title:string;subtitle:string;icon:InsightIcon;children:React.ReactNode;className?:string}){return <article className={`dashboardCard extendedInsightCard standardInsightCard platformSpecificCard${className?` ${className}`:''}`}><InsightCardHeader title={title} subtitle={subtitle} icon={icon} platform={platformKey(platform)} className="dashboardCardHead insightCardHead"/>{children}</article>}
/** Partition Apple mobile registrations by hardware family and reported version.
 *  Normalise only the generic iOS/iPadOS display prefix, never the device scope. */
export function buildAppleFamilyVersionGroups(devices:Device[]){
  const families=['iPhone','iPad','Unknown'] as const;
  return families.map(family=>{
    const members=devices.filter(device=>appleDeviceFamily(device)===family);
    const versions=new Map<string,string[]>();
    for(const device of members){
      const raw=clean(device.osVersion);
      const label=family==='Unknown'?raw:raw.replace(/^iOS\s*\/\s*iPadOS(?=\s|$)/i,family==='iPhone'?'iOS':'iPadOS');
      const ids=versions.get(label)??[];ids.push(device.id);versions.set(label,ids);
    }
    const rows=[...versions.entries()].sort((a,b)=>compareVersionValues(a[0],b[0],'desc'));
    return {family,total:members.length,versions:rows};
  }).filter(group=>group.total>0);
}

export function AppleFamilyVersionCards({devices,onInspect,sort=defaultVersionSort}:{devices:Device[];onInspect:(selection:HealthSelection)=>void;sort?:VersionSort}){
  return <>{buildAppleFamilyVersionGroups(devices).map(group=>{
    const {family,total,versions}=group;
    const rows:Row[]=versions.map(([label,ids])=>[label,ids.length]);
    const knownVersions=versionCount(rows);
    const title=family==='Unknown'?'Unknown family versions':family+' versions';
    const icon:InsightIcon=family==='iPhone'?'phone':family==='iPad'?'tablet':'devices';
    const scopeLabel=family==='Unknown'?'devices with an unknown family':family+' devices';
    return <PlatformCard key={family} className="osVersionCard appleFamilyVersionCard" platform="applemobile" title={title} icon={icon} subtitle={`${fmt(total)} devices · ${knownVersions} reported version${knownVersions===1?'':'s'}`}>
      <Distribution rows={sortVersionRows(rows,sort)} total={total} itemsLabel="versions" onClick={label=>onInspect({label:(family==='Unknown'?'Unknown Apple device family':family)+' · '+label,detail:'Apple mobile version',deviceIds:versions.find(([version])=>version===label)?.[1]??[]})}/>
      <p className="dashboardListNote">Share of {fmt(total)} {scopeLabel}. Not a support assessment.</p>
    </PlatformCard>
  })}</>;
}
const storageTone=(label:string)=>label==='Unknown'?chartColors.neutral:label==='< 10% free'?chartColors.bad:label==='10–20% free'?chartColors.warn:chartColors.good;
const platformRowIcon=(label:string):InsightIcon=>({Windows:'windows',Android:'android','iOS / iPadOS':'applemobile',macOS:'macos',Linux:'linux'} as Record<string,InsightIcon>)[label]??'unknown';
// Classify each registration once, then aggregate by its exact displayed model.
// Unknown registrations cannot contradict a known type; conflicting known types remain mixed.
export function classifyFleetModelTypes(devices:Device[]){
  const encounteredTypes:string[]=[];
  const byModel=new Map<string,Set<string>>();
  for(const device of devices){
    const type=hardwareType(device),model=clean(device.model);
    encounteredTypes.push(type);
    if(model==='Unknown')continue;
    const set=byModel.get(model)??new Set<string>();
    if(type!=='Unknown')set.add(type);
    byModel.set(model,set);
  }
  const modelTypes=new Map<string,string>();
  for(const [model,types] of byModel)modelTypes.set(model,types.size===0?'Unknown':types.size===1?[...types][0]:'Mixed / uncertain');
  return {types:countValues(encounteredTypes),modelTypes};
}
export const primaryUserRowIcon=(label:string):InsightIcon=>label==='Primary user assigned'?'user':label==='No primary user'?'user-unassigned':'unknown';
export const userDensityRowIcon=(label:string):InsightIcon=>label==='1 device'?'desktop':label==='2 devices'?'devices':/^(?:3|4|5\+) devices$/.test(label)?'multiple-devices':'unknown';
export function ownershipRowIcon(label:string):InsightIcon{
  const name=label.trim().toLowerCase();
  return /^(?:corporate|company|company-owned|corporate-owned)$/.test(name)?'ownership':/^(?:personal|personally owned|personal-owned|byod)$/.test(name)?'user-personal':'unknown';
}
const appleFamilyRowIcon=(label:string):InsightIcon=>label==='iPhone'?'phone':label==='iPad'?'tablet':'unknown';
function Distribution({rows,total,onClick,itemsLabel='items',showZero=false,colorFor,legend=false,iconFor,iconDescriptionFor}:{rows:Row[];total:number;onClick?:(label:string)=>void;itemsLabel?:string;showZero?:boolean;colorFor?:(label:string)=>string;legend?:boolean;iconFor?:(label:string)=>InsightIcon;iconDescriptionFor?:(label:string)=>string}){
  const eligible=rows.map(([label,n],index)=>({label,n,index})).filter(row=>showZero||row.n>0);
  const expansion=useExpandableRows(eligible);
  return <><div id={expansion.listId} className={'distributionList unifiedDistribution'+(legend?' unifiedLegend':'')}>{expansion.visible.map(({label,n,index})=>{
    const color=colorFor?.(label)??(legend?categoryColor(label,index):unknownCategory(label)?chartColors.neutral:chartColors.blue);
    const icon=iconFor?.(label);
    const body=<>{legend&&<span className="distributionDot" style={{background:color}} aria-hidden="true"/>}<span className={'truncate'+(icon?' distributionLabelWithIcon':'')} data-row-icon={icon} title={iconDescriptionFor?label+' · '+iconDescriptionFor(label):label}>{icon&&<InsightGlyph icon={icon}/>}<span>{label}</span></span><strong>{fmt(n)}</strong><small>{pct(n,total)}</small>{!legend&&<i aria-hidden="true"><b style={{width:(total?Math.min(100,n/total*100):0)+'%','--distribution-color':color} as React.CSSProperties}/></i>}</>;
    return onClick&&n>0?<button type="button" className="distributionAction" key={label} onClick={()=>onClick(label)}>{body}</button>:<div key={label}>{body}</div>
  })}</div><ExpandRowsButton {...expansion} label={itemsLabel}/></>
}
function MetricList({rows,iconFor}:{rows:Row[];iconFor?:(label:string)=>InsightIcon}){
  const expansion=useExpandableRows(rows.filter(([,n])=>n>0));
  return <><div id={expansion.listId} className="platformSignalList">{expansion.visible.map(([label,n])=>{
    const icon=iconFor?.(label);
    return <div key={label} className="neutral">{icon?<span className="distributionLabelWithIcon"><InsightGlyph icon={icon}/><span>{label}</span></span>:<span>{label}</span>}<strong>{fmt(n)}</strong></div>;
  })}</div><ExpandRowsButton {...expansion}/></>
}
function SignalList({rows}:{rows:[number,string,string,(()=>void)|undefined][]}){const expansion=useExpandableRows(rows.filter(([n])=>n>0));return <><div id={expansion.listId} className="platformSignalList">{expansion.total?expansion.visible.map(([n,label,tone,onClick])=>onClick?<button type="button" key={label} className={`${tone} signalAction`} onClick={onClick}><span>{label}</span><strong>{fmt(n)}</strong></button>:<div key={label} className={tone}><span>{label}</span><strong>{fmt(n)}</strong></div>):<div className="clear"><span>No attention signals detected in this scope</span><strong>✓</strong></div>}</div><ExpandRowsButton {...expansion} label="signals"/></>}
function Donut({total,items,center,label}:{total:number;items:Row[];center:string;label:string}){let cursor=0;const stops=items.flatMap(([name,n],i)=>{if(!n||!total)return [];const start=cursor;cursor+=n/total*100;return [`${categoryColor(name,i)} ${start}% ${cursor}%`]});return <div className="donut" role="img" aria-label={center+' '+label} style={{background:stops.length?`conic-gradient(${stops.join(',')})`:'#e5eaf0'}}><div><strong>{center}</strong><span>{label}</span></div></div>}
