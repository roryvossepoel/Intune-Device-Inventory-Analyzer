import type { Device } from './types';

const DAY=86400000;
export type ActivityState='active'|'inactive'|'unknown';
export type ActivityScope='all'|ActivityState;
export type FindingId='active-noncompliant'|'active-unencrypted'|'android-patch-old'|'certificate-expired'|'certificate-due'|'critical-storage'|'approval-pending'|'wipe-pending'|'inactive-90'|'unknown-checkin'|'duplicate-serial';
export type Finding={id:FindingId;label:string;detail:string;tone:'bad'|'warn'|'neutral';deviceIds:string[]};
type InventoryFields={raw?:Record<string,string>};

export function rawField(device:InventoryFields,pattern:RegExp):string{
  return Object.entries(device.raw??{}).find(([name])=>pattern.test(name.trim()))?.[1]?.trim()??'';
}
export function platformGroup(platform:string){return platform==='ios'||platform==='ipados'?'applemobile':platform}
export function parseInventoryDate(value?:string|null):number|null{
  const input=value?.trim();
  if(!input||/^(0001|9999)-/.test(input))return null;
  // Native Intune exports use seven fractional digits and no zone. Interpret
  // those timestamps as UTC, not the browser's local time zone.
  const iso=input.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:?\d{2})?)?$/i);
  if(!iso)return null;
  const calendar=Date.parse(iso[1]+'T00:00:00Z');
  if(!Number.isFinite(calendar)||new Date(calendar).toISOString().slice(0,10)!==iso[1])return null;
  const time=Date.parse(iso[1]+'T'+(iso[2]??'00:00:00')+'.'+(iso[3]??'').padEnd(3,'0').slice(0,3)+(iso[4]??'Z'));
  return Number.isFinite(time)?time:null;
}
export function inventoryAge(value?:string|null,now=Date.now()):number|null{
  const time=parseInventoryDate(value);
  return time===null||time>now?null:(now-time)/DAY;
}
export function activityState(device:Pick<Device,'lastCheckIn'>,now=Date.now()):ActivityState{
  const age=inventoryAge(device.lastCheckIn,now);
  return age===null?'unknown':age<=30?'active':'inactive';
}
export function selectInventoryScope(devices:Device[],platforms:string[],activity:ActivityScope,now:number){
  return devices.filter(d=>(!platforms.length||platforms.includes(platformGroup(d.platform)))&&(activity==='all'||activityState(d,now)===activity));
}
export function reportedEncryption(device:InventoryFields):boolean|null{
  const value=rawField(device,/^encrypted$|^encryption status$|^is encrypted$/i).toLowerCase();
  return ['true','yes','1','encrypted'].includes(value)?true:['false','no','0','not encrypted','unencrypted'].includes(value)?false:null;
}
export function primaryUserKey(device:Pick<Device,'userUpn'|'userDisplayName'>):string{
  return (device.userUpn?.trim()||device.userDisplayName?.trim()||'').toLowerCase();
}
export function storageFreePercent(device:Device):number|null{
  const total=rawField(device,/^Total storage$/i),free=rawField(device,/^Free storage$/i);
  if(!total||!free)return null;
  const t=Number(total),f=Number(free);
  if(!Number.isFinite(t)||!Number.isFinite(f)||t<=0||f<0||f>t)return null;
  // Android zero storage is frequently an unreported value in this export.
  // Do not infer critical storage from an unsupported zero reading.
  if(device.platform==='android'&&f===0)return null;
  return f/t*100;
}
export const complianceKey=(device:Pick<Device,'compliance'>)=>(device.compliance??'').trim().toLowerCase().replace(/[\s_-]/g,'');
const usableSerial=(device:Device)=>{
  const serial=device.serialNumber?.trim().toLowerCase()??'';
  return /^(unknown|n\/a|none|not available|default string|to be filled by o\.?e\.?m\.?|0+)$/i.test(serial)?'':serial;
};

export type CertificateState='expired'|'due30'|'valid'|'unknown';
export function certificateState(device:InventoryFields,now=Date.now()):CertificateState{
  const time=parseInventoryDate(rawField(device,/^Management certificate expiration date$/i));
  return time===null?'unknown':time<now?'expired':time-now<=30*DAY?'due30':'valid';
}
export type MobileIntegrityState='compromised'|'notCompromised'|'unknown';
export function mobileIntegrityState(device:InventoryFields):MobileIntegrityState{
  const value=rawField(device,/^Jailbroken$|^Rooted$/i).toLowerCase();
  return value==='true'?'compromised':value==='false'?'notCompromised':'unknown';
}

export function summarizeInventory(devices:Device[],now=Date.now()){
  const definitions:[FindingId,string,string,Finding['tone']][]=[
    ['active-noncompliant','Active noncompliant devices','Checked in within 30 days','bad'],
    ['active-unencrypted','Active devices reporting no encryption','Explicitly reported as not encrypted','bad'],
    ['android-patch-old','Active Android devices with old security patches','Reported patch older than 90 days','warn'],
    ['certificate-expired','Expired management certificates','Reported expiry before assessment time','bad'],
    ['certificate-due','Management certificates expiring within 30 days','Not yet expired','warn'],
    ['critical-storage','Critical free storage','Windows and Apple devices below 10% free','warn'],
    ['approval-pending','Registration approval pending','Reported by Intune','warn'],
    ['wipe-pending','Wipe pending','Reported by Intune','warn'],
    ['inactive-90','No check-in for over 90 days','Known last check-in','warn'],
    ['unknown-checkin','Unknown last check-in','Missing, invalid or future date','neutral'],
    ['duplicate-serial','Potential duplicate serial registrations','Matching non-placeholder serials in scope','neutral']
  ];
  const findings:Finding[]=definitions.map(([id,label,detail,tone])=>({id,label,detail,tone,deviceIds:[]}));
  const index=new Map(findings.map(f=>[f.id,f]));
  const add=(id:FindingId,device:Device)=>index.get(id)!.deviceIds.push(device.id);
  const activity={active:0,inactive:0,unknown:0};
  const complianceByActivity={active:{compliant:0,noncompliant:0,grace:0,other:0},inactive:{compliant:0,noncompliant:0,grace:0,other:0},unknown:{compliant:0,noncompliant:0,grace:0,other:0}};
  const encryption={encrypted:0,notEncrypted:0,unknown:0};
  const certificates={expired:0,due30:0,valid:0,unknown:0};
  const androidPatches={fresh:0,old:0,unknown:0};
  const serialCounts=new Map<string,number>(),users=new Set<string>();
  let compliant=0,noncompliant=0,grace=0,stale90=0;
  for(const d of devices){const s=usableSerial(d);if(s)serialCounts.set(s,(serialCounts.get(s)??0)+1)}
  for(const d of devices){
    const state=activityState(d,now);activity[state]++;
    const status=complianceKey(d);
    if(status==='compliant'){compliant++;complianceByActivity[state].compliant++}
    else if(status==='noncompliant'){noncompliant++;complianceByActivity[state].noncompliant++;if(state==='active')add('active-noncompliant',d)}
    else if(status==='ingraceperiod'){grace++;complianceByActivity[state].grace++}
    else{complianceByActivity[state].other++}
    const enc=reportedEncryption(d);
    if(enc===true)encryption.encrypted++;
    else if(enc===false){encryption.notEncrypted++;if(state==='active')add('active-unencrypted',d)}
    else encryption.unknown++;
    const age=inventoryAge(d.lastCheckIn,now);
    if(age===null)add('unknown-checkin',d);
    else if(age>90){stale90++;add('inactive-90',d)}
    const cert=certificateState(d,now);
    certificates[cert]++;
    if(cert==='expired')add('certificate-expired',d);
    else if(cert==='due30')add('certificate-due',d);
    if(d.platform==='android'){
      const patch=inventoryAge(rawField(d,/^Security patch level$/i),now);
      if(patch===null)androidPatches.unknown++;
      else if(patch>90){androidPatches.old++;if(state==='active')add('android-patch-old',d)}
      else androidPatches.fresh++;
    }
    const free=storageFreePercent(d);
    if(['windows','ios','ipados','macos'].includes(d.platform)&&free!==null&&free<10)add('critical-storage',d);
    if(/^approval\s*pending$/i.test(rawField(d,/^Intune registered$|^registration state$/i)))add('approval-pending',d);
    if(/^wipe\s*pending$/i.test(rawField(d,/^Device state$|^management state$/i)))add('wipe-pending',d);
    const serial=usableSerial(d);if(serial&&(serialCounts.get(serial)??0)>1)add('duplicate-serial',d);
    const user=primaryUserKey(d);if(user)users.add(user);
  }
  return {total:devices.length,compliant,noncompliant,grace,activity,complianceByActivity,encryption,certificates,androidPatches,stale90,identifiedUsers:users.size,findings};
}
export type InventorySummary=ReturnType<typeof summarizeInventory>;
