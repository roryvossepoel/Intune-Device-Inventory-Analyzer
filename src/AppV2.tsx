import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { importInventory } from './importer';
import type { ImportProgressHandler } from './importer';
import InventoryImportDialog from './InventoryImportDialog';
import { InventoryPageLoading, useInventoryPageLoading } from './InventoryPageLoading';
import { createDemoInventory } from './demoData';
import SmartTable from './SmartTable';
import DashboardSections from './DashboardSections';
import { dashboardAnchor } from './DashboardSection';
import { useDashboardReveal } from './homepage-scroll-reveal';
import { InsightGlyph, deviceTypeGlyph, platformGlyph } from './InsightCardHeader';
import type { HealthSelection } from './HealthSecurity';
import DashboardPlatformFilter from './DashboardPlatformFilter';
import { emptyHardwareExplorerFilters } from './HardwareExplorerFilters';
import LandingContent from './LandingContent';
import FaqPage from './FaqPage';
import ReportsPage from './ReportsPage';
import ShareMenu from './ShareMenu';
import MobileNavigation from './MobileNavigation';
import DeviceDetailPanel from './DeviceDetail';
import { describeOsVersion } from './deviceIntelligence';
import { parseInventoryDate, selectInventoryScope, summarizeInventory, activityState, complianceKey, reportedEncryption } from './inventoryIntelligence';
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
const countBy=(devices:Device[],selector:(device:Device)=>string)=>Object.entries(devices.reduce<Record<string,number>>((acc,device)=>{const value=selector(device);acc[value]=(acc[value]??0)+1;return acc},Object.create(null))).sort((a,b)=>b[1]-a[1]) as [string,number][];

type View='home'|'overview'|'devices'|'reports'|'faq';
type Filter={field:'compliance'|'osVersion'|'manufacturer'|'model'|'user'|'encryption'|'checkInAge'|'enrollmentAge'|'inventoryQuality'|'deviceType'|'appleDeviceFamily'|'cellularCapability'|'windowsRelease'|'primaryUser'|'userDensity'|'ownership';label:string;value:string}|null;

export default function AppV2(){
  const [data,setData]=useState<ImportResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);
  const [view,setView]=useState<View>('home');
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
  const [inventoryDialog,setInventoryDialog]=useState<'open'|'clear'|null>(null);
  const pageLoading=useInventoryPageLoading();
  const showPicker=()=>{if(!busy){pageLoading.cancel();setError(null);setInventoryDialog('open')}};

  async function open(file:File,onProgress:ImportProgressHandler){
    setBusy(true);setError(null);
    try{const result=await importInventory(file,onProgress);setData(result);setAssessmentTime(Date.now());setActivity('all');setFindingId(null);setHealthSelection(null);setSelected(null);setDemoMode(false);setView('overview');setPlatformsSelected([]);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters());setQuery('');window.scrollTo({top:0,behavior:'instant'});return result}
    catch(error){setError(error instanceof Error?error.message:'The export could not be read.');throw error}
    finally{setBusy(false)}
  }

  function clearInventory(){
    pageLoading.cancel();
    setData(null);setDemoMode(false);setAssessmentTime(Date.now());setPlatformsSelected([]);setActivity('all');clearExplorerSelection();setSelected(null);setError(null);setInventoryDialog(null);setView('home');window.scrollTo({top:0,behavior:'instant'});
  }

  function openDemo(target:View='overview', initialActivity:ActivityScope='all'){
    setError(null);setData(createDemoInventory());setAssessmentTime(Date.now());setActivity(initialActivity);setFindingId(null);setHealthSelection(null);setSelected(null);setDemoMode(true);setView(target);setPlatformsSelected([]);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters());setQuery('');window.scrollTo({top:0,behavior:'instant'});
  }

  function navigate(target:View){
    pageLoading.cancel();
    if(target==='faq'){setFindingId(null);setHealthSelection(null);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters());setView('faq');window.scrollTo({top:0,behavior:'instant'});return}
    if(target==='home'){goHome();return}
    const openTarget=()=>{
      if(!data){openDemo(target);return}
      if(target!=='devices'){setFindingId(null);setHealthSelection(null);setFilter(null);setHardwareFilters(emptyHardwareExplorerFilters())}
      setView(target);setQuery('');window.scrollTo({top:0,behavior:'instant'});
    };
    if(target===view&&data){openTarget();return}
    pageLoading.run(target,openTarget);
  }

  function goHome(){
    pageLoading.cancel();
    setView('home');setSelected(null);setError(null);window.scrollTo({top:0,behavior:'instant'});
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
  const deviceRows=useMemo(()=>base.filter(device=>(!findingIds||findingIds.has(device.id))&&(!q||[device.deviceName,device.serialNumber,device.userDisplayName,device.userUpn,device.manufacturer,device.model,device.osVersion,device.sourceOS].some(value=>value?.toLowerCase().includes(q)))),[base,findingIds,q]);

  const deviceInitialFilters=useMemo<DeviceTableInitialFilters>(()=>{
    const initial:DeviceTableInitialFilters={};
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
  },[platformsSelected,activity,filter]);

  const deviceColumns:SmartColumn<Device>[]=[
    {key:'device',label:'Device',value:d=>d.deviceName||'',render:d=><span className="deviceNameCell"><DeviceTypeIcon device={d}/><span className="deviceNameText"><strong>{d.deviceName||'—'}</strong><small>{d.serialNumber}</small></span></span>},
    {key:'platform',label:'Platform',value:d=>platformLabel[platformKey(d.platform)]||d.platform,render:d=><span className="explorerPlatform"><InsightGlyph icon={platformGlyph(d.platform)}/>{platformLabel[platformKey(d.platform)]||d.platform}</span>},
    {key:'os',label:'OS version',value:d=>displayOsVersion(d)},
    {key:'manufacturer',label:'Manufacturer',value:d=>d.manufacturer||''},
    {key:'model',label:'Model',value:d=>d.model||''},
    {key:'user',label:'Primary user',value:d=>d.userDisplayName||d.userUpn||''},
    {key:'compliance',label:'Compliance',value:d=>d.compliance||''},
    {key:'checkin',label:'Last check-in',value:d=>d.lastCheckIn||'',render:d=><time dateTime={d.lastCheckIn||undefined} title={d.lastCheckIn||undefined}>{formatDateTime(d.lastCheckIn)}</time>}
  ];

  const nav:[View,string][]=[['overview','Dashboard'],['devices','Device Explorer'],['reports','Reports'],['faq','FAQ']];
  const overviewTitle=activePlatform?`${dashboardPlatformLabel(activePlatform)} dashboard`:'Inventory dashboard';
  const overviewDescription=`Health, composition, lifecycle and management insights across ${formatNumber(base.length)} devices in the selected scope.`;
  const pageTitle=view==='overview'?overviewTitle:view==='devices'?'Device Explorer':view==='reports'?'Reports':'FAQ';
  const pageDescription=view==='overview'?overviewDescription:view==='devices'?'Search and inspect every device in the imported inventory.':'Create a management assessment with key figures, conclusions and recommended priorities.';
  const sessionBar=data&&<div className={`inventorySession ${demoMode?'demoBanner':''}`} data-mode={demoMode?'demo':'import'}><div className="inventorySessionIdentity"><span className="inventorySessionDot" aria-hidden="true"/><div><strong>{demoMode?'Demo inventory':data.sourceFileName}</strong><span>{formatNumber(data.devices.length)+' registrations · '+(demoMode?'Fictional demo data':'Loaded locally')}</span></div></div><div className="inventorySessionActions"><button type="button" disabled={busy} onClick={showPicker}>{demoMode?'Open your own export':'Open new export'}</button>{!demoMode&&<button type="button" className="inventorySessionClear" disabled={busy} onClick={()=>setInventoryDialog('clear')}>Clear inventory</button>}</div></div>;

  const scopeBar=data&&<section className="inventoryScopeBar" aria-label="Inventory scope">
        <DashboardPlatformFilter platforms={platforms} selected={platformsSelected} onChange={values=>{setPlatformsSelected(values);clearExplorerSelection()}}/>
        <label className="inventoryActivityControl"><select aria-label="Activity" value={activity} onChange={event=>{setActivity(event.target.value as ActivityScope);clearExplorerSelection()}}><option value="all">All activity states</option><option value="active">Checked in within 30 days</option><option value="inactive">Last check-in over 30 days ago</option><option value="unknown">Unknown last check-in</option></select></label>
        <div className="inventoryScopeCount"><strong>{formatNumber(base.length)} of {formatNumber(data.devices.length)} devices</strong><small>Assessment: {new Date(assessmentTime).toLocaleDateString()}</small></div>
        {(platformsSelected.length>0||activity!=='all')&&<button type="button" className="inventoryScopeReset" onClick={()=>{setPlatformsSelected([]);setActivity('all');clearExplorerSelection()}}>Reset scope</button>}
      </section>;

  return <div className="app" onDragOver={event=>{if(event.dataTransfer.types.includes('Files'))event.preventDefault()}} onDrop={event=>{if(event.dataTransfer.types.includes('Files'))event.preventDefault()}}>
    <header className={`topbar ${!data||view==='home'||view==='faq'?'publicTopbar':''}`}><div className="topbarInner">
      <button className="brand" onClick={goHome}><span className="brandMark">ID</span><span><strong>Intune Device Inventory</strong><small>Analyzer</small></span></button>
      <nav className={`mainNav ${!data||view==='home'?'publicNav':''}`} aria-label="Main navigation">{nav.map(([id,label])=><button key={id} className={view===id&&(data||id==='faq')?'active':''} aria-current={view===id&&(data||id==='faq')?'page':undefined} onClick={()=>navigate(id)}>{label}</button>)}</nav>
      <div className="idaHeaderRight">
        <div className="idaHeaderUtilities">
          <ShareMenu iconOnly/>
          <a className="idaGithubButton" href="https://github.com/roryvossepoel/Intune-Device-Inventory-Analyzer" target="_blank" rel="noreferrer" aria-label="Open GitHub repository" title="GitHub"><GithubIcon/></a>
        </div>
      </div>
      <MobileNavigation activeView={view==='faq'?'faq':data?view:'home'} onNavigate={navigate}/>
    </div></header>

    {view==='faq'?<>{data&&<div className="workspace faqSessionWorkspace">{sessionBar}</div>}{error&&<div className="workspace"><div className="inventoryImportError" role="alert"><span>{error}</span><button type="button" onClick={()=>setError(null)}>Dismiss</button></div></div>}<FaqPage/></>:view==='home'||!data?<main ref={pageLoading.region} className="landing landingPro">
      <LandingContent onOpenExport={showPicker} onOpenDemo={()=>navigate('overview')} onOpenDevices={()=>navigate('devices')} onOpenReports={()=>navigate('reports')} hasImportedInventory={Boolean(data)&&!demoMode} busy={busy} error={error}/>
    </main>:<main ref={pageLoading.region} className={`workspace dashboardWorkspace ${view==='overview'?'dashboardOverviewWorkspace':''}`}>
      {sessionBar}
      {error&&<div className="inventoryImportError" role="alert"><span>{error}</span><button type="button" onClick={()=>setError(null)}>Dismiss</button></div>}
      <section className="pageHead dashboardHead"><div><h1>{pageTitle}</h1><p>{pageDescription}</p></div></section>
      {view==='overview'?<div className="dashboardContext">{scopeBar}<DashboardJumpNav devices={base}/></div>:scopeBar}
      {view==='overview'&&<Overview devices={base} assessmentTime={assessmentTime} summary={summary} compliance={compliance} activePlatform={activePlatform} drill={drill} onFinding={openFinding} onInspect={inspectHealth}/>}
      {view==='devices'&&<DataCard title="Device inventory" subtitle=""><SmartTable rows={deviceRows} contextRows={base} assessmentTime={assessmentTime} columns={deviceColumns} rowKey={device=>device.id} exportName="intune-devices" onRowClick={setSelected} initialFilters={deviceInitialFilters} onClearFilters={clearExplorerSelection} searchControl={<Search value={query} setValue={setQuery}/>} searchQuery={query} onClearSearch={()=>setQuery('')} scopePlatforms={platformsSelected} hardwareFilters={hardwareFilters} onHardwareFiltersChange={setHardwareFilters} selection={finding} onClearSelection={()=>{setFindingId(null);setHealthSelection(null)}}/></DataCard>}
      {view==='reports'&&<ReportsPage devices={base} summary={summary} assessmentTime={assessmentTime} scopeLabel={`${platformsSelected.length?platformsSelected.map(p=>platformLabel[p]||p).join(', '):'All platforms'} · ${activity==='active'?'Recently active (≤30 days)':activity==='inactive'?'Inactive (>30 days)':activity==='unknown'?'Unknown check-in':'All activity states'}`} demoMode={demoMode}/>}
    </main>}

    <footer className="siteFooter productFooter"><div className="productFooterInner">
      <div className="productFooterGrid">
        <section className="productFooterLead"><div className="productFooterBrand"><span className="footerMark" aria-hidden="true"/><div><strong>Intune Device Inventory Analyzer</strong></div></div><p>Open-source analysis of native Microsoft Intune exports, from inventory insights to device-level investigation and reporting.</p></section>
        <section><h3>Explore</h3><button onClick={()=>navigate('overview')}>Dashboard</button><button onClick={()=>navigate('devices')}>Device Explorer</button><button onClick={()=>navigate('reports')}>Reports</button><button onClick={()=>navigate('faq')}>FAQ</button></section>
        <section><h3>Project</h3><a href="https://github.com/roryvossepoel/Intune-Device-Inventory-Analyzer" target="_blank" rel="noreferrer">GitHub repository</a><a href="https://intuneinventory.com" rel="noreferrer">intuneinventory.com</a></section>
        <section className="productFooterPrivacy"><h3>Private by design</h3><p>Inventory files are processed in your browser. The Analyzer does not upload device or user data.</p></section>
      </div>
      <div className="productFooterBottom"><span>© 2026 Intune Device Inventory Analyzer · Open source · Provided as-is · Not affiliated with Microsoft</span><span><b>v0.1.0</b></span></div>
    </div></footer>
    <InventoryPageLoading ref={pageLoading.indicator}/>
    {selected&&<DeviceDetailPanel device={selected} onClose={()=>setSelected(null)}/>}
    {inventoryDialog&&<InventoryImportDialog mode={inventoryDialog} replacing={Boolean(data)&&!demoMode} onImport={open} onClose={()=>setInventoryDialog(null)} onClear={clearInventory}/>}
  </div>;
}

function DashboardJumpNav({devices}:{devices:Device[]}){
  const present=new Set(devices.map(d=>platformKey(d.platform)));
  const main=['Overview','Health & Security','Inventory & Activity','Fleet & Hardware','Users & Ownership','Operating Systems'];
  const platformTitles=['windows','android','applemobile','macos','linux'].filter(p=>present.has(p)).map(p=>p==='applemobile'?'iOS / iPadOS':platformLabel[p]);
  const sections=[...main,...platformTitles];
  const [active,setActive]=useState('Overview');
  const navRef=useRef<HTMLElement>(null);
  const sectionKey=sections.join('|');
  useEffect(()=>{
    const titles=sectionKey.split('|');
    const context=navRef.current?.closest<HTMLElement>('.dashboardContext');
    const workspace=context?.parentElement;
    const header=document.querySelector<HTMLElement>('.topbar');
    let raf=0;
    let offset=100;
    const measure=()=>{
      if(!context||!workspace)return;
      workspace.style.setProperty('--dashboard-header-offset',(header?.offsetHeight??82)+'px');
      const style=getComputedStyle(context);
      // The sticky stack can change height when filters or horizontal navigation wrap.
      offset=Math.ceil(style.position==='sticky'?(Number.parseFloat(style.top)||0)+context.offsetHeight+18:(header?.offsetHeight??82)+18);
      workspace.style.setProperty('--dashboard-anchor-offset',offset+'px');
    };
    const update=()=>{raf=0;const top=offset+3;let current=titles[0];for(const title of titles){const el=document.getElementById(dashboardAnchor(title));if(el&&el.getBoundingClientRect().top<=top)current=title}setActive(current)};
    const schedule=()=>{if(!raf)raf=requestAnimationFrame(update)};
    const resize=()=>{measure();schedule()};
    const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);
    if(context)observer?.observe(context);
    if(header)observer?.observe(header);
    window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',resize);resize();
    return()=>{observer?.disconnect();workspace?.style.removeProperty('--dashboard-anchor-offset');workspace?.style.removeProperty('--dashboard-header-offset');window.removeEventListener('scroll',schedule);window.removeEventListener('resize',resize);if(raf)cancelAnimationFrame(raf)};
  },[sectionKey]);
  const link=(title:string)=><a key={title} aria-current={active===title?'location':undefined} href={'#'+dashboardAnchor(title)} onClick={event=>{const section=document.getElementById(dashboardAnchor(title));if(section){event.preventDefault();setActive(title);section.scrollIntoView({block:'start'});section.focus({preventScroll:true})}}}>{title}</a>;
  return <nav ref={navRef} className="dashboardJumpNav" aria-label="Dashboard sections"><div className="dashboardJumpGroup">{main.map(link)}</div>{platformTitles.length>0&&<div className="dashboardJumpGroup platformJumpGroup">{platformTitles.map(link)}</div>}</nav>;
}

function Overview({devices,summary,assessmentTime,compliance,activePlatform,drill,onFinding,onInspect}:{onInspect:(selection:HealthSelection)=>void;devices:Device[];assessmentTime:number;summary:InventorySummary;compliance:[string,number][];activePlatform:string|null;drill:(field:NonNullable<Filter>['field'],label:string,value:string)=>void;onFinding:(id:FindingId)=>void}){
  const dashboardRef=useRef<HTMLDivElement>(null);
  useDashboardReveal(dashboardRef);
  const {total,compliant,noncompliant,grace,activity,complianceByActivity,encryption}=summary;
  const percent=(n:number,d:number)=>d?new Intl.NumberFormat(undefined,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1}).format(n/d):'—';
  const findings=summary.findings.filter(f=>f.deviceIds.length>0);
  const groups:{title:string;icon:'security'|'management'|'inventory';ids:FindingId[]}[]=[
    {title:'Security & updates',icon:'security',ids:['active-noncompliant','active-unencrypted','android-patch-old']},
    {title:'Management health',icon:'management',ids:['certificate-expired','certificate-due','approval-pending','wipe-pending','critical-storage']},
    {title:'Inventory hygiene',icon:'inventory',ids:['inactive-90','duplicate-serial','unknown-checkin']}
  ];
  const visibleGroups=groups.map(group=>({...group,items:group.ids.flatMap(id=>findings.filter(f=>f.id===id))})).filter(group=>group.items.length);
  return <div className="inventoryDashboard" ref={dashboardRef}>
    <section className="healthKpis" id={dashboardAnchor('Overview')} tabIndex={-1}>
      <HealthKpi onClick={()=>onInspect({label:'Managed devices',detail:'All devices in the selected scope',deviceIds:devices.map(d=>d.id)})} icon="devices" label="Managed devices" value={formatNumber(total)} note={formatNumber(activity.active)+' checked in within 30 days'} tone="blue"/>
      <HealthKpi onClick={()=>onInspect({label:'Compliance',detail:'Reported compliant devices',deviceIds:devices.filter(d=>complianceKey(d)==='compliant').map(d=>d.id)})} icon="compliance" label="Compliance" value={percent(compliant,total)} note={percent(complianceByActivity.active.compliant,activity.active)+' of active devices'} tone={!total?'neutral':compliant/total>=.9?'good':compliant/total>=.75?'warn':'bad'}/>
      <HealthKpi onClick={()=>onInspect({label:'Reported encryption',detail:'Reported encrypted devices',deviceIds:devices.filter(d=>reportedEncryption(d)===true).map(d=>d.id)})} icon="encryption" label="Reported encryption" value={percent(encryption.encrypted,total)} note={formatNumber(encryption.notEncrypted)+' not encrypted · '+formatNumber(encryption.unknown)+' unknown'} tone={encryption.notEncrypted?'warn':encryption.unknown||!total?'neutral':'good'}/>
      <HealthKpi onClick={()=>onInspect({label:'Inactive devices (>30 days)',detail:'Devices last checked in over 30 days ago',deviceIds:devices.filter(d=>activityState(d,assessmentTime)==='inactive').map(d=>d.id)})} icon="inactive" label="Inactive devices (>30 days)" value={formatNumber(activity.inactive)} note={formatNumber(summary.stale90)+' over 90 days · '+formatNumber(activity.unknown)+' unknown'} tone={activity.inactive?'warn':activity.unknown||!total?'neutral':'good'}/>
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

function HealthKpi({icon,label,value,note,tone,onClick}:{onClick:()=>void;icon:'devices'|'compliance'|'lifecycle'|'inactive'|'encryption';label:string;value:string;note:string;tone:string}){return <button type="button" className={`healthKpi ${tone}`} onClick={onClick} aria-label={`Inspect ${label.toLowerCase()}: ${value}`}><span className={`healthIcon ${icon}`}><KpiIcon name={icon}/></span><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div></button>}
function KpiIcon({name}:{name:'devices'|'compliance'|'lifecycle'|'inactive'|'encryption'}){
  if(name==='devices')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="4" width="14" height="10.5" rx="1.8"/><path d="M7 19h5m-2.5-4.5V19"/><rect x="16.2" y="8.5" width="5.3" height="11" rx="1.4"/><path d="M18.2 17.3h1.3"/></svg>;
  if(name==='compliance')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.4 11.8 2.2 2.2 5-5"/></svg>;
  if(name==='encryption')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2"/></svg>;
  if(name==='lifecycle')return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.7"/><path d="m17.7 13.8 4 6.9h-8l4-6.9Z"/><path d="M17.7 16.5v1.8m0 1.1v.1"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 7.1A8 8 0 1 1 4.2 15"/><path d="M4 3.5v4.7h4.7"/><path d="M12 7.2V12l3.2 2"/></svg>;
}
function DeviceTypeIcon({device}:{device:Device}){
  const type=hardwareType(device);
  return <span className="deviceTypeIcon" title={type==='Unknown'?'Unknown device type':type} role="img" aria-label={type==='Unknown'?'Unknown device type':type}><InsightGlyph icon={deviceTypeGlyph(type)}/></span>
}

function GithubIcon(){return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.11.79-.25.79-.56v-2.02c-3.22.7-3.9-1.37-3.9-1.37-.52-1.34-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.2 1.77 1.2 1.04 1.78 2.72 1.27 3.38.97.1-.75.4-1.27.73-1.56-2.57-.29-5.27-1.29-5.27-5.72 0-1.27.45-2.3 1.19-3.11-.12-.29-.52-1.47.11-3.07 0 0 .97-.31 3.16 1.19a10.96 10.96 0 0 1 5.76 0c2.19-1.5 3.16-1.19 3.16-1.19.63 1.6.23 2.78.11 3.07.74.81 1.19 1.84 1.19 3.11 0 4.44-2.71 5.42-5.29 5.71.42.36.79 1.07.79 2.16v3.2c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z"/></svg>}
function Search({value,setValue}:{value:string;setValue:(value:string)=>void}){return <div className="search"><span className="searchIcon" aria-hidden="true">⌕</span><input value={value} onChange={event=>setValue(event.target.value)} placeholder="Search…" aria-label="Search devices"/>{value&&<button type="button" className="searchClear" onClick={()=>setValue('')} aria-label="Clear search"><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg></button>}</div>}
function DataCard({title,subtitle,children}:{title:string;subtitle:string;children:React.ReactNode}){return <section className="dataCard deviceExplorerCard"><div className="dataHead"><div><h2>{title}</h2><p>{subtitle}</p></div></div>{children}</section>}
