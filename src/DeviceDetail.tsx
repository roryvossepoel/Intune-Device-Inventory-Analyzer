import { useEffect, useRef } from 'react';
import { InsightGlyph, deviceTypeGlyph, platformGlyph } from './InsightCardHeader';
import { hardwareType } from './hardwareClassification';
import { complianceLabel } from './SmartTable';
import { reportedEncryption, parseInventoryDate } from './inventoryIntelligence';
import type { Device } from './types';
import { describeOsVersion, getWindowsIntelligence, windowsReferenceDate } from './deviceIntelligence';

const platformKey=(platform:string)=>platform==='ios'||platform==='ipados'?'applemobile':platform;
const osFamilyLabel:Record<string,string>={windows:'Windows',android:'Android',applemobile:'iOS/iPadOS',macos:'macOS',linux:'Linux',unknown:'Unknown'};

function rawValue(device:Device,patterns:RegExp[]){for(const [name,value] of Object.entries(device.raw)){if(patterns.some(pattern=>pattern.test(name))&&value?.trim())return value.trim()}return ''}
function formatDate(value:string|null){if(!value)return '—';const date=parseInventoryDate(value);return date!==null?new Date(date).toLocaleString():value}
function boolLabel(value:string){if(/^true$/i.test(value))return 'Yes';if(/^false$/i.test(value))return 'No';return value||'—'}
function encryptionLabel(device:Device){const state=reportedEncryption(device);return state===true?'Encrypted':state===false?'Not encrypted':'Unknown'}
function tone(value:string){const v=value.toLowerCase().replace(/[\s_-]/g,'');if(v==='compliant'||v==='encrypted'||v==='yes'||v==='current'||v==='supervised')return 'good';if(v==='noncompliant'||v==='notencrypted'||v==='no'||v==='behind'||v==='expired')return 'bad';if(v.includes('grace')||v.includes('review'))return 'warn';return 'neutral'}

export default function DeviceDetail({device,onClose}:{device:Device;onClose:()=>void}){
  const drawer=useRef<HTMLElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    drawer.current?.querySelector('button')?.focus();
    function keydown(event:KeyboardEvent){
      if(event.key==='Escape'){event.preventDefault();closeRef.current();return}
      if(event.key!=='Tab'||!drawer.current)return;
      const items=Array.from(drawer.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],summary,[tabindex="0"]')).filter(el=>el.getClientRects().length);
      const first=items[0],last=items[items.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
    }
    document.addEventListener('keydown',keydown);
    return()=>{document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',keydown);previous?.focus()};
  },[]);
  const p=platformKey(device.platform);
  const groups=groupRaw(device.raw);
  const osDisplay=describeOsVersion(p as 'windows'|'android'|'applemobile'|'macos'|'linux'|'unknown',device.osVersion)||device.osVersion||'—';
  const encryption=encryptionLabel(device);
  const windows=p==='windows'?getWindowsIntelligence(device.osVersion):null;
  const securityPatch=p==='android'?rawValue(device,[/^Security patch level$/i]):null;
  const supervised=p==='applemobile'?rawValue(device,[/^Supervised$/i]):null;
  const sku=rawValue(device,[/^SkuFamily$/i,/^OS SKU$/i,/^SKU$/i]);
  const architecture=['windows','macos','linux'].includes(p)?rawValue(device,[/^ProcessorArchitecture$/i,/^Architecture$/i]):null;
  const joinType=rawValue(device,[/^JoinType$/i,/^Join type$/i]);
  const certExpiry=rawValue(device,[/^Management certificate expiration date$/i]);

  return <div className="drawerShade" onMouseDown={e=>e.target===e.currentTarget&&onClose()}>
    <aside ref={drawer} className="drawer deviceDetailV2" role="dialog" aria-modal="true" aria-labelledby="device-detail-title">
      <div className="drawerTop"><button onClick={onClose}>← Back</button><span className="explorerPlatform"><InsightGlyph icon={platformGlyph(p)}/>{osFamilyLabel[p]||p}</span></div>
      <section className="deviceDetailHero">
        <div className="explorerDetailTitle"><span className="explorerDetailGlyph"><InsightGlyph icon={deviceTypeGlyph(hardwareType(device))}/></span><div><h2 id="device-detail-title">{device.deviceName||'Unnamed device'}</h2><p>{device.serialNumber||'No serial number reported'}</p></div></div>
        <div className="deviceDetailHeroBadges"><StatusBadge label={complianceLabel(device.compliance)}/><StatusBadge label={encryption}/></div>
      </section>

      <section className="deviceSummaryGrid">
        <SummaryItem label="Operating system" value={osDisplay}/>
        <SummaryItem label="Manufacturer" value={device.manufacturer||'—'}/>
        <SummaryItem label="Model" value={device.model||'—'}/>
        <SummaryItem label="Primary user" value={device.userDisplayName||device.userUpn||'—'}/>
        <SummaryItem label="Ownership" value={device.ownership||'—'}/>
        <SummaryItem label="Managed by" value={device.managedBy||'—'}/>
        <SummaryItem label="Last check-in" value={formatDate(device.lastCheckIn)}/>
        <SummaryItem label="Join type" value={joinType||'—'}/>
      </section>

      {(windows||securityPatch||supervised||sku||architecture||certExpiry)&&<section className="deviceIntelligenceSummary">
        <div className="deviceSectionHeading"><div><h3>Platform context</h3></div></div>
        <div className="deviceIntelligenceTiles">
          {windows?.release&&<IntelligenceItem label="Windows release" value={windows.release.displayName}/>}
          {windows&&<IntelligenceItem label="Update position" note={`Reference data: ${windowsReferenceDate}`} value={windows.updateHealth==='current'?'Current':windows.updateHealth==='behind'?'Behind monthly reference':windows.updateHealth==='edition-review'?'Edition review needed':'Unknown'} toneName={windows.updateHealth==='current'?'good':windows.updateHealth==='behind'?'bad':windows.updateHealth==='edition-review'?'warn':'neutral'}/>}
          {sku&&<IntelligenceItem label="SKU / edition" value={sku}/>} 
          {securityPatch&&<IntelligenceItem label="Security patch" value={securityPatch}/>} 
          {supervised&&<IntelligenceItem label="Supervised" value={boolLabel(supervised)} toneName={/^true$/i.test(supervised)?'good':/^false$/i.test(supervised)?'warn':'neutral'}/>} 
          {architecture&&<IntelligenceItem label="Architecture" value={architecture}/>} 
          {certExpiry&&<IntelligenceItem label="Management certificate" value={certExpiry}/>} 
        </div>
      </section>}

      <section className="detailCards deviceDetailCards">
        <DetailCard title="Identity" rows={[['Device ID',device.id],['User UPN',device.userUpn]]}/>
        <DetailCard title="Reported operating system" rows={[['Source OS',device.sourceOS],['Reported version',device.osVersion]]}/>
      </section>

      <div className="rawTitle"><div><h3>Original Intune data</h3><p>Unchanged source values from the imported export.</p></div><span>{Object.keys(device.raw).length} fields</span></div>
      {Object.entries(groups).map(([name,entries])=><details className="raw" key={name}><summary>{name} · {entries.length}</summary><div className="rawGrid">{entries.map(([k,v])=><div key={k}><span>{k}</span><strong>{v||'—'}</strong></div>)}</div></details>)}
    </aside>
  </div>;
}

function StatusBadge({label}:{label:string}){return <span className={`deviceStatusBadge ${tone(label)}`}>{label}</span>}
function SummaryItem({label,value}:{label:string;value:string}){return <article><span>{label}</span><strong title={value}>{value}</strong></article>}
function IntelligenceItem({label,value,note,toneName='neutral'}:{label:string;value:string;note?:string;toneName?:string}){return <article className={`deviceIntelligenceTile ${toneName}`}><span>{label}</span><strong>{value}</strong>{note&&<small>{note}</small>}</article>}
function DetailCard({title,rows}:{title:string;rows:[string,string|null][]}){return <article><h3>{title}</h3>{rows.map(([label,value])=><div key={label}><span>{label}</span><strong>{value||'—'}</strong></div>)}</article>}
function groupRaw(raw:Record<string,string>){const result:Record<string,[string,string][]>= {'Device & management':[],'User':[],'Hardware':[],'Operating system':[],'Security':[],'Storage & network':[],'Other':[]};for(const entry of Object.entries(raw)){const name=entry[0].toLowerCase();let group='Other';if(/user|email|upn/.test(name))group='User';else if(/manufacturer|model|serial|processor|tpm|bios|architecture|physical|memory/.test(name))group='Hardware';else if(/os|operating|version|build|edition|sku/.test(name))group='Operating system';else if(/compliance|encrypt|secure|defender|firewall|password|threat/.test(name))group='Security';else if(/storage|disk|wifi|wi-fi|ethernet|ip address|mac address|imei|meid|phone|network|subscriber/.test(name))group='Storage & network';else if(/device|managed|management|enroll|ownership|join|check-in|last sync|intune|azure|entra/.test(name))group='Device & management';result[group].push(entry)}return Object.fromEntries(Object.entries(result).filter(([,entries])=>entries.length))}
