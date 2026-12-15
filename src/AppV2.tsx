import { useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { importInventory } from './importer';
import { createDemoInventory } from './demoData';
import SmartTable from './SmartTable';
import DashboardSections from './DashboardSections';
import { InsightGlyph } from './InsightCardHeader';
import type { HealthSelection } from './HealthSecurity';
import DashboardPlatformFilter from './DashboardPlatformFilter';
import HardwareExplorerFilters, { emptyHardwareExplorerFilters, hardwareExplorerFilterMatches } from './HardwareExplorerFilters';
import LandingContent from './LandingContent';
import FaqPage from './FaqPage';
import ReportsPage from './ReportsPage';
import ShareMenu from './ShareMenu';
import MobileNavigation from './MobileNavigation';
import DeviceDetailPanel from './DeviceDetail';
import { describeOsVersion } from './deviceIntelligence';
import { parseInventoryDate, selectInventoryScope, summarizeInventory } from './inventoryIntelligence';
import type { ActivityScope, FindingId, InventorySummary } from './inventoryIntelligence';
import { hardwareType } from './hardwareClassification';
import type { HardwareExplorerFilterState } from './HardwareExplorerFilters';
import type { DeviceTableInitialFilters, SmartColumn } from './SmartTable';
import type { Device, ImportResult } from './types';

const platformLabel:Record<string,string>={windows:'Windows',android:'Android',applemobile:'iOS/iPadOS',macos:'macOS',linux:'Linux',unknown:'Unknown'};
const platformKey=(platform:string)=>platform==='ios'||platform==='ipados'?'applemobile':platform;
const dashboardPlatformLabel=(platform:string)=>platformLabel[platform]||platform;
const key=(value:string|null)=>value?.trim()||'Unknown';
const formatNumber=(value:number)=>value.toLocaleString();
const formatDateTime=(value:string|null)=>{const time=parseInventoryDate(value);return time===null?'—':new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(time)};
const intelligencePlatform=(value:string)=>platformKey(value) as 'windows'|'android'|'applemobile'|'macos'|'linux'|'unknown';
const displayOsVersion=(device:Device)=>describeOsVersion(intelligencePlatform(device.platform),device.osVersion)||(device.osVersion||'');
const countBy=(devices:Device[],selector:(device:Device)=>string)=>Object.entries(devices.reduce<Record<string,number>>((acc,device)=>{const value=selector(device);acc[value]=(acc[value]??0)+1;return acc},{})).sort((a,b)=>b[1]-a[1]) as [string,number][];

type View='overview'|'devices'|'reports'|'faq';
type Filter={field:'compliance'|'osVersion'|'manufacturer'|'model'|'user'|'encryption'|'checkInAge'|'enrollmentAge'|'inventoryQuality'|'deviceType'|'appleDeviceFamily'|'cellularCapability'|'windowsRelease'|'primaryUser'|'userDensity'|'ownership';label:string;value:string}|null;

export default function AppV2(){
  const [data,setData]=useState<ImportResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const [view,setView]=useState<View>('overview');
  const [query,setQuery]=useState('');
  const [platformsSelected,setPlatformsSelected]=useState<string[]>([]);
  const [filter,setFilter]=useState<Filter>(null);
  const [activity,setActivity]=useState<ActivityScope>('all');
  const [assessmentTime,setAssessmentTime]=useState(()=>Date.now());
  const [findingId,setFindingId]=useState<FindingId|null>(null);
  const [healthSelection,setHealthSelection]=useState<HealthSelection|null>(null);
  const [hardwareFilters,setHardwareFilters]=useState<HardwareExplorerFilterState>(()=>emptyHardwareExplorerFilters());
  const [selected,setSelected]=useState<Device|null>(null);
  const [demoMode,setDemoMode]=useState(false);
  const input=useRef<HTMLInputElement>(null);

  async function open(file?:File){
    if(!file)return;
    setBusy(true);setError(null);
    try{setData(await importInventory(file));setAssessmentTime(Date.now());setActivity('all');setFindingId(null);setHealthSelection(null);setSelected(null);setDemoMode(false);setView('overview');setPlatformsSelected([]);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters());setQuery('')}
    catch(error){setError(error instanceof Error?error.message:'The export could not be read.')}
    finally{setBusy(false)}
  }

  function openDemo(target:View='overview'){
    setData(createDemoInventory());setAssessmentTime(Date.now());setActivity('all');setFindingId(null);setHealthSelection(null);setSelected(null);setDemoMode(true);setView(target);setPlatformsSelected([]);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters());setQuery('');window.scrollTo({top:0,behavior:'instant'});
  }

  function navigate(target:View){
    if(target==='faq'){setFindingId(null);setHealthSelection(null);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters());setView('faq');window.scrollTo({top:0,behavior:'instant'});return}
    if(!data){openDemo(target);return}
    if(target!=='devices'){setFindingId(null);setHealthSelection(null);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters())}
    setView(target);setQuery('');window.scrollTo({top:0,behavior:'instant'});
  }

  function goHome(){
    if(data){navigate('overview');return}
    setView('overview');setQuery('');window.scrollTo({top:0,behavior:'instant'});
  }

  function clearExplorerSelection(){setFilter(null);setFindingId(null);setHealthSelection(null);setHardwareFilters(emptyHardwareExplorerFilters());setQuery('')}
  function openFinding(id:FindingId){clearExplorerSelection();setFindingId(id);setView('devices');window.scrollTo({top:0,behavior:'instant'})}
  function inspectHealth(selection:HealthSelection){clearExplorerSelection();setHealthSelection(selection);setView('devices');window.scrollTo({top:0,behavior:'instant'})}
  function drill(field:NonNullable<Filter>['field'],label:string,value:string){
    setFindingId(null);setHealthSelection(null);
    if(field==='deviceType'||field==='appleDeviceFamily'||field==='cellularCapability'||field==='windowsRelease'){
      setFilter(null);
      setHardwareFilters({
        deviceTypes:field==='deviceType'?[value]:[],
        appleFamilies:field==='appleDeviceFamily'?[value]:[],
        cellularCapabilities:field==='cellularCapability'?[value]:[],
        windowsReleases:field==='windowsRelease'?[value]:[]
      });
    }else{
      setHardwareFilters(emptyHardwareExplorerFilters());
      setFilter({field,label,value});
    }
    setView('devices');setQuery('');window.scrollTo({top:0,behavior:'instant'});
  }

  const base=useMemo(()=>selectInventoryScope(data?.devices??[],platformsSelected,activity,assessmentTime),[data,platformsSelected,activity,assessmentTime]);
  const platforms=useMemo(()=>data?countBy(data.devices,device=>platformKey(device.platform)):[],[data]);
  const activePlatform=platformsSelected.length===1?platformsSelected[0]:null;
  const compliance=useMemo(()=>countBy(base,device=>key(device.compliance)),[base]);
  const summary=useMemo(()=>summarizeInventory(base,assessmentTime),[base,assessmentTime]);
  const finding=summary.findings.find(item=>item.id===findingId)??healthSelection;
  const findingIds=useMemo(()=>finding?new Set(finding.deviceIds):null,[finding]);
  const q=query.trim().toLowerCase();
  const deviceRows=useMemo(()=>base.filter(device=>(!findingIds||findingIds.has(device.id))&&hardwareExplorerFilterMatches(device,hardwareFilters)&&(!q||[device.deviceName,device.serialNumber,device.userDisplayName,device.userUpn,device.manufacturer,device.model,device.osVersion,device.sourceOS].some(value=>value?.toLowerCase().includes(q)))),[base,findingIds,q,hardwareFilters]);

  const deviceInitialFilters=useMemo<DeviceTableInitialFilters>(()=>{
    const initial:DeviceTableInitialFilters={};
    if(platformsSelected.length)initial.platforms=platformsSelected.map(platform=>platformLabel[platform]||platform);
    if(!filter)return initial;
    if(filter.field==='compliance')initial.compliance=filter.value;
    if(filter.field==='osVersion')initial.osVersion=filter.value;
    if(filter.field==='manufacturer')initial.manufacturer=filter.value;
    if(filter.field==='model')initial.model=filter.value;
    if(filter.field==='checkInAge')initial.checkInAge=filter.value;
    if(filter.field==='enrollmentAge')initial.enrollmentAge=filter.value;
    if(filter.field==='inventoryQuality')initial.inventoryQuality=filter.value;
    if(filter.field==='ownership')initial.ownership=filter.value;
    if(filter.field==='primaryUser')initial.primaryUser=filter.value;
    if(filter.field==='userDensity')initial.userDensity=filter.value;
    if(filter.field==='encryption'){
      const value=filter.value.toLowerCase();
      initial.encryption=['false','no','0','not encrypted','unencrypted'].includes(value)?'Not encrypted':['true','yes','1','encrypted'].includes(value)?'Encrypted':'Unknown';
    }
    return initial;
  },[platformsSelected,filter]);

  const deviceColumns:SmartColumn<Device>[]=[
    {key:'device',label:'Device',value:d=>d.deviceName||'',render:d=><span className="deviceNameCell"><DeviceTypeIcon device={d}/><span className="deviceNameText"><strong>{d.deviceName||'—'}</strong><small>{d.serialNumber}</small></span></span>},
    {key:'platform',label:'Platform',value:d=>platformLabel[platformKey(d.platform)]||d.platform,render:d=><span className="tag">{platformLabel[platformKey(d.platform)]||d.platform}</span>},
    {key:'os',label:'OS version',value:d=>displayOsVersion(d)},
    {key:'manufacturer',label:'Manufacturer',value:d=>d.manufacturer||''},
    {key:'model',label:'Model',value:d=>d.model||''},
    {key:'user',label:'Primary user',value:d=>d.userDisplayName||d.userUpn||''},
    {key:'compliance',label:'Compliance',value:d=>d.compliance||''},
    {key:'checkin',label:'Last check-in',value:d=>d.lastCheckIn||'',render:d=><time dateTime={d.lastCheckIn||undefined} title={d.lastCheckIn||undefined}>{formatDateTime(d.lastCheckIn)}</time>}
  ];

  const nav:[Exclude<View,'faq'>,string][]=[['overview','Dashboard'],['devices','Device Explorer'],['reports','Reports']];
  const overviewTitle=activePlatform?`${dashboardPlatformLabel(activePlatform)} dashboard`:'Inventory dashboard';
  const overviewDescription=`Health, composition, lifecycle and management insights across ${formatNumber(base.length)} devices in the selected scope.`;
  const pageTitle=view==='overview'?overviewTitle:view==='devices'?'Device Explorer':view==='reports'?'Reports':'FAQ';
  const pageDescription=view==='overview'?overviewDescription:view==='devices'?'Search and inspect every device in the imported inventory.':'Create a management assessment with key figures, conclusions and recommended priorities.';

  return <div className="app">
    <header className={`topbar ${!data||view==='faq'?'publicTopbar':''}`}><div className="topbarInner">
      <button className="brand" onClick={goHome}><span className="brandMark">ID</span><span><strong>Intune Device Inventory</strong><small>Analyzer</small></span></button>
      <nav className={`mainNav ${!data?'publicNav':''}`}>{nav.map(([id,label])=><button key={id} className={view===id&&data?'active':''} aria-current={view===id&&data?'page':undefined} onClick={()=>navigate(id)}>{label}</button>)}</nav>
      <div className="idaHeaderUtilities">
        <button type="button" className={view==='faq'?'active':''} onClick={()=>navigate('faq')}>FAQ</button>
        <ShareMenu/>
        <a className="idaGithubButton" href="https://github.com/roryvossepoel/Intune-Device-Inventory-Analyzer" target="_blank" rel="noreferrer" aria-label="Open GitHub repository" title="GitHub"><GithubIcon/></a>
      </div>
      <MobileNavigation activeView={view==='faq'?'faq':data?view:'home'} onNavigate={navigate} onOpenExport={data?()=>input.current?.click():undefined}/>
      {data&&<button className="primarySmall idaHeaderOpen" onClick={()=>input.current?.click()}>Open export</button>}
      <input ref={input} hidden type="file" accept=".zip,.csv" onChange={event=>open(event.target.files?.[0])}/>
    </div></header>

    {view==='faq'?<FaqPage/>:!data?<main className="landing landingPro">
      <LandingContent onOpenExport={()=>input.current?.click()} onOpenDemo={()=>openDemo('overview')} onOpenDevices={()=>openDemo('devices')} onOpenReports={()=>openDemo('reports')} busy={busy} error={error}/>
    </main>:<main className="workspace dashboardWorkspace">
      {demoMode&&<div className="demoBanner"><span>Demo inventory</span><strong>You're exploring fictional data.</strong><button onClick={()=>input.current?.click()}>Open your own export</button></div>}
      <section className="pageHead dashboardHead"><div><h1>{pageTitle}</h1><p>{pageDescription}</p></div>{view==='devices'&&<Search value={query} setValue={setQuery}/>}</section>
      <section className="inventoryScopeBar" aria-label="Inventory scope">
        <DashboardPlatformFilter platforms={platforms} selected={platformsSelected} onChange={values=>{setPlatformsSelected(values);clearExplorerSelection()}}/>
        <label className="inventoryActivityControl"><select aria-label="Activity" value={activity} onChange={event=>{setActivity(event.target.value as ActivityScope);clearExplorerSelection()}}><option value="all">All activity states</option><option value="active">Checked in within 30 days</option><option value="inactive">Last check-in over 30 days ago</option><option value="unknown">Unknown last check-in</option></select></label>
        <div className="inventoryScopeCount"><strong>{formatNumber(base.length)} of {formatNumber(data.devices.length)} devices</strong><small>Assessment: {new Date(assessmentTime).toLocaleDateString()}</small></div>
        {(platformsSelected.length>0||activity!=='all')&&<button type="button" className="inventoryScopeReset" onClick={()=>{setPlatformsSelected([]);setActivity('all');clearExplorerSelection()}}>Reset scope</button>}
      </section>
      {view==='overview'&&<Overview devices={base} assessmentTime={assessmentTime} summary={summary} compliance={compliance} activePlatform={activePlatform} drill={drill} onFinding={openFinding} onInspect={inspectHealth}/>}
      {view==='devices'&&<DataCard title="Device inventory" subtitle="">{finding&&<div className="inventoryFindingFilter"><div><strong>{finding.label}</strong><small>{formatNumber(finding.deviceIds.length)} matching devices in scope · {finding.detail}</small></div><button type="button" onClick={()=>{setFindingId(null);setHealthSelection(null)}}>Clear finding</button></div>}<HardwareExplorerFilters devices={base} value={hardwareFilters} onChange={setHardwareFilters}/><SmartTable rows={deviceRows} contextRows={base} assessmentTime={assessmentTime} columns={deviceColumns} rowKey={device=>device.id} exportName="intune-devices" onRowClick={setSelected} initialFilters={deviceInitialFilters} onClearFilters={clearExplorerSelection} searchQuery={query} onClearSearch={()=>setQuery('')}/></DataCard>}
      {view==='reports'&&<ReportsPage devices={base} summary={summary} assessmentTime={assessmentTime} scopeLabel={`${platformsSelected.length?platformsSelected.map(p=>platformLabel[p]||p).join(', '):'All platforms'} · ${activity==='active'?'Recently active (≤30 days)':activity==='inactive'?'Inactive (>30 days)':activity==='unknown'?'Unknown check-in':'All activity states'}`} demoMode={demoMode}/>}
    </main>}

    <footer className="siteFooter productFooter"><div className="productFooterInner">
      <div className="productFooterGrid">
        <section className="productFooterLead"><div className="productFooterBrand"><span className="footerMark">ID</span><div><strong>Intune Device Inventory Analyzer</strong><span>Inventory insight without another backend.</span></div></div><p>Open-source, local-first analysis for native Microsoft Intune device inventory exports. Move from raw device rows to dashboard insight, device-level investigation and reusable reporting.</p></section>
        <section><h3>Explore</h3><button onClick={()=>navigate('overview')}>Dashboard</button><button onClick={()=>navigate('devices')}>Device Explorer</button><button onClick={()=>navigate('reports')}>Reports</button><button onClick={()=>navigate('faq')}>FAQ</button></section>
        <section><h3>Analyzer</h3><span>Native Intune CSV & ZIP</span><span>Dashboard drill-through</span><span>Original export fields</span><span>Lifecycle intelligence</span><span>Management-ready stories</span></section>
        <section><h3>Project</h3><a href="https://github.com/roryvossepoel/Intune-Device-Inventory-Analyzer" target="_blank" rel="noreferrer">GitHub repository ↗</a><a href="https://intuneinventory.com" rel="noreferrer">intuneinventory.com</a><div className="productFooterPrivacy"><strong>Private by design</strong><span>Inventory processing happens locally in your browser. Device and user data is not uploaded or stored by the Analyzer.</span></div></section>
      </div>
      <div className="productFooterBottom"><span>© 2026 Intune Device Inventory Analyzer · Open source · Provided as-is · Not affiliated with Microsoft</span><span><b>v0.1.0</b> · <a href="https://github.com/roryvossepoel/Intune-Device-Inventory-Analyzer" target="_blank" rel="noreferrer">Source on GitHub</a></span></div>
    </div></footer>
    {selected&&<DeviceDetailPanel device={selected} onClose={()=>setSelected(null)}/>} 
  </div>;
}

function Overview({devices,summary,assessmentTime,compliance,activePlatform,drill,onFinding,onInspect}:{onInspect:(selection:HealthSelection)=>void;devices:Device[];assessmentTime:number;summary:InventorySummary;compliance:[string,number][];activePlatform:string|null;drill:(field:NonNullable<Filter>['field'],label:string,value:string)=>void;onFinding:(id:FindingId)=>void}){
  const {total,compliant,noncompliant,grace,activity,complianceByActivity,encryption}=summary;
  const percent=(n:number,d:number)=>d?new Intl.NumberFormat(undefined,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1}).format(n/d):'—';
  const findings=summary.findings.filter(f=>f.deviceIds.length>0);
  const groups:{title:string;icon:'security'|'management'|'inventory';ids:FindingId[]}[]=[
    {title:'Security & updates',icon:'security',ids:['active-noncompliant','active-unencrypted','android-patch-old']},
    {title:'Management health',icon:'management',ids:['certificate-expired','certificate-due','approval-pending','wipe-pending','critical-storage']},
    {title:'Inventory hygiene',icon:'inventory',ids:['inactive-90','duplicate-serial','unknown-checkin']}
  ];
  const visibleGroups=groups.map(group=>({...group,items:group.ids.flatMap(id=>findings.filter(f=>f.id===id))})).filter(group=>group.items.length);
  return <div className="inventoryDashboard">
    <section className="healthKpis">
      <HealthKpi icon="devices" label="Managed devices" value={formatNumber(total)} note={formatNumber(activity.active)+' checked in within 30 days'} tone="blue"/>
      <HealthKpi icon="compliance" label="Compliance" value={percent(compliant,total)} note={percent(complianceByActivity.active.compliant,activity.active)+' of active devices'} tone={!total?'neutral':compliant/total>=.9?'good':compliant/total>=.75?'warn':'bad'}/>
      <HealthKpi icon="encryption" label="Reported encryption" value={percent(encryption.encrypted,total)} note={formatNumber(encryption.notEncrypted)+' not encrypted · '+formatNumber(encryption.unknown)+' unknown'} tone={encryption.notEncrypted?'warn':encryption.unknown||!total?'neutral':'good'}/>
      <HealthKpi icon="inactive" label="Inactive devices (>30 days)" value={formatNumber(activity.inactive)} note={formatNumber(summary.stale90)+' over 90 days · '+formatNumber(activity.unknown)+' unknown'} tone={activity.inactive?'warn':activity.unknown||!total?'neutral':'good'}/>
    </section>
    <section className="inventoryAttentionPanel">
      <header><div className="inventoryAttentionHeading"><span className="healthCardIcon unifiedCardIcon" data-icon="signals" data-icon-tone="amber" aria-hidden="true"><InsightGlyph icon="signals"/></span><div><h2>Attention required</h2><p>Select a finding to inspect matching devices. Findings may overlap.</p></div></div><span>{findings.length} findings</span></header>
      {visibleGroups.length?<div className="inventoryAttentionGroups">{visibleGroups.map(group=><section className="inventoryAttentionGroup" key={group.title}><h3><AttentionGroupIcon name={group.icon}/>{group.title}</h3><div className="inventoryAttentionList">{group.items.map(f=><button type="button" key={f.id} onClick={()=>onFinding(f.id)} className={'inventoryAttentionRow '+f.tone} title={f.detail} aria-label={f.label+': '+formatNumber(f.deviceIds.length)+' devices. '+f.detail}><FindingIcon id={f.id}/><span className="inventoryAttentionText"><strong>{f.label}</strong></span><b>{formatNumber(f.deviceIds.length)}</b><span aria-hidden="true">›</span></button>)}</div></section>)}</div>:<p className="inventoryAttentionEmpty">No matching findings in this scope. Unreported information does not establish that a device is healthy.</p>}
    </section>
    <DashboardSections devices={devices} assessmentTime={assessmentTime} summary={summary} allDevices={devices} total={total} compliance={compliance} compliant={compliant} noncompliant={noncompliant} grace={grace} stale={activity.inactive} platform={activePlatform} drill={drill} onInspect={onInspect}/>
  </div>;
}

function FindingIcon({id}:{id:FindingId}){
  const paths:Record<FindingId,ReactNode>={
    'active-noncompliant':<><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="M12 8v4m0 3h.01"/></>,
    'active-unencrypted':<><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2M12 15v2"/></>,
    'android-patch-old':<><rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M12 7v5l2 1.5M11 18.5h2"/></>,
    'certificate-expired':<><path d="M14 3H5v17h6M14 3v5h5m-5-5 5 5v4"/><circle cx="17" cy="16.5" r="4"/><path d="m15.5 15 3 3m0-3-3 3"/></>,
    'certificate-due':<><path d="M14 3H5v17h6M14 3v5h5m-5-5 5 5v4"/><circle cx="17" cy="16.5" r="4"/><path d="M17 14.5v2l1.5 1"/></>,
    'critical-storage':<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 14h18m-14 3h.1M16 17h2M12 8v3m0 1h.01"/></>,
    'approval-pending':<><circle cx="9" cy="7" r="3"/><path d="M3 18v-2a6 6 0 0 1 10-4.5"/><circle cx="17" cy="16.5" r="4"/><path d="M17 14.5v2l1.5 1"/></>,
    'wipe-pending':<><path d="M3 6h12M6 6l1 14h7M8 6V3h5v3m-3 4v6"/><circle cx="18" cy="16" r="4"/><path d="M18 14v2l1.5 1"/></>,
    'inactive-90':<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
    'unknown-checkin':<><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-1 .7-1.6 1.2-1.6 2.6M12 17h.01"/></>,
    'duplicate-serial':<><rect x="3" y="3" width="12" height="12" rx="2"/><rect x="9" y="9" width="12" height="12" rx="2"/></>
  };
  return <span className="inventoryFindingIcon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[id]}</svg></span>
}

function AttentionGroupIcon({name}:{name:'security'|'management'|'inventory'}){
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name==='security'?<><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></>:name==='management'?<><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 5h4m-4 3h7"/></>:<><rect x="3" y="4" width="14" height="10" rx="2"/><path d="M7 18h6m-3-4v4"/><rect x="17" y="9" width="4" height="10" rx="1"/></>}</svg>;
}

function HealthKpi({icon,label,value,note,tone}:{icon:'devices'|'compliance'|'lifecycle'|'inactive'|'encryption';label:string;value:string;note:string;tone:string}){return <article className={`healthKpi ${tone}`}><span className={`healthIcon ${icon}`}><KpiIcon name={icon}/></span><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div></article>}
function KpiIcon({name}:{name:'devices'|'compliance'|'lifecycle'|'inactive'|'encryption'}){
  if(name==='devices')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="14" height="10.5" rx="1.8"/><path d="M7 19h5m-2.5-4.5V19"/><rect x="16.2" y="8.5" width="5.3" height="11" rx="1.4"/><path d="M18.2 17.3h1.3"/></svg>;
  if(name==='compliance')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.4 11.8 2.2 2.2 5-5"/></svg>;
  if(name==='encryption')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2"/></svg>;
  if(name==='lifecycle')return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.7"/><path d="m17.7 13.8 4 6.9h-8l4-6.9Z"/><path d="M17.7 16.5v1.8m0 1.1v.1"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 7.1A8 8 0 1 1 4.2 15"/><path d="M4 3.5v4.7h4.7"/><path d="M12 7.2V12l3.2 2"/></svg>;
}
function DeviceTypeIcon({device}:{device:Device}){
  const type=hardwareType(device);
  const shapes:Record<string,ReactNode>={
    Laptop:<><rect x="4" y="3.5" width="16" height="13" rx="1.6"/><path d="M4 16.5 2 20h20l-2-3.5M9 20h6"/></>,
    Desktop:<><rect x="2.5" y="3.5" width="19" height="13" rx="1.7"/><path d="M12 16.5V21M8 21h8"/></>,
    Smartphone:<><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10.5 5h3M11 19h2"/></>,
    Tablet:<><rect x="4.5" y="2" width="15" height="20" rx="2"/><path d="M11 19h2"/></>,
    Virtual:<><rect x="3" y="3" width="13" height="12" rx="1.5" strokeDasharray="2.5 2"/><rect x="8" y="8" width="13" height="11" rx="1.5"/><path d="M14.5 19v3M11.5 22h6"/></>,
    Server:<><rect x="4" y="3" width="16" height="8" rx="1.5"/><rect x="4" y="13" width="16" height="8" rx="1.5"/><path d="M7.5 7h.1M7.5 17h.1M11 7h5M11 17h5"/></>,
    Unknown:<><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-1 .7-1.6 1.2-1.6 2.6M12 16.7h.01"/></>
  };
  return <span className="deviceTypeIcon" title={type==='Unknown'?'Unknown device type':type} role="img" aria-label={type==='Unknown'?'Unknown device type':type}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">{shapes[type]??shapes.Unknown}</svg></span>
}

function GithubIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.02c-3.22.7-3.9-1.37-3.9-1.37-.52-1.34-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.2 1.77 1.2 1.04 1.78 2.72 1.27 3.38.97.1-.75.4-1.27.73-1.56-2.57-.29-5.27-1.29-5.27-5.72 0-1.27.45-2.3 1.19-3.11-.12-.29-.52-1.47.11-3.07 0 0 .97-.31 3.16 1.19a10.96 10.96 0 0 1 5.76 0c2.19-1.5 3.16-1.19 3.16-1.19.63 1.6.23 2.78.11 3.07.74.81 1.19 1.84 1.19 3.11 0 4.44-2.71 5.42-5.29 5.71.42.36.79 1.07.79 2.16v3.2c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z"/></svg>}
function Search({value,setValue}:{value:string;setValue:(value:string)=>void}){return <div className="search"><span className="searchIcon" aria-hidden="true">⌕</span><input value={value} onChange={event=>setValue(event.target.value)} placeholder="Search…"/>{value&&<button type="button" className="searchClear" onClick={()=>setValue('')} aria-label="Clear search"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg></button>}</div>}
function DataCard({title,subtitle,children}:{title:string;subtitle:string;children:React.ReactNode}){return <section className="dataCard"><div className="dataHead"><div><h2>{title}</h2><p>{subtitle}</p></div></div>{children}</section>}
