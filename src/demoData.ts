import { compareVersionValues } from './versionOrdering';
import { describeOsVersion, getWindowsIntelligence } from './deviceIntelligence';
import { resolveDeviceModel } from './deviceModelLookup';
import { lifecycleRiskSignal } from './lifecycleRisk';
import type { Device, ImportResult, PlatformFamily } from './types';

type Template={platform:PlatformFamily;manufacturer:string;model:string;os:string;versions:string[];weight:number;productName?:string;architecture?:string;earliestEnrollment?:string};
// Illustrative fleet mix, not observed market share. All snapshots are synthetic.
const windowsFleet=['25H2','25H2','25H2','26H2','26H2','24H2','24H2'];
const appleFleet=['27.3.1','27.3','27.3','27.3','27.2','27.2','27.2','27.2','27.0.1','27','26.7.4','26.7.2','26.7.2','26.6.1'];
const appleNew=['27.3.1','27.3','27.3','27.3','27.2','27.2','27.0.1','27'];
const macFleet=appleFleet.filter(version=>version!=='27.0.1');
const macIntel=['26.7.5','26.7.4','26.7.2','26.7.2','26.6.1'];
const templates:Template[]=[
  {platform:'windows',manufacturer:'Dell',model:'Dell Pro 16 PC16250',os:'Windows',versions:windowsFleet,weight:10},
  {platform:'windows',manufacturer:'Dell',model:'Latitude 3550',os:'Windows',versions:windowsFleet,weight:7},
  {platform:'windows',manufacturer:'Dell',model:'OptiPlex 7020 Micro Plus',os:'Windows',versions:windowsFleet,weight:5},
  {platform:'windows',manufacturer:'HP',model:'EliteBook 840 G11',os:'Windows',versions:windowsFleet,weight:8},
  {platform:'windows',manufacturer:'HP',model:'ProBook 440 G11',os:'Windows',versions:windowsFleet,weight:5},
  {platform:'windows',manufacturer:'HP',model:'Elite Mini 800 G9',os:'Windows',versions:windowsFleet,weight:4},
  {platform:'windows',manufacturer:'Lenovo',model:'ThinkPad T14 Gen 5',os:'Windows',versions:windowsFleet,weight:8},
  {platform:'windows',manufacturer:'Lenovo',model:'ThinkBook 16 G7',os:'Windows',versions:windowsFleet,weight:5},
  {platform:'windows',manufacturer:'Lenovo',model:'ThinkCentre M75q Gen 5',os:'Windows',versions:windowsFleet,weight:4},
  {platform:'windows',manufacturer:'Microsoft',model:'Surface Laptop 7',os:'Windows',versions:windowsFleet,weight:7,architecture:'ARM64'},
  {platform:'windows',manufacturer:'Microsoft',model:'Surface Pro 11',os:'Windows',versions:windowsFleet,weight:5,architecture:'ARM64'},
  {platform:'windows',manufacturer:'Microsoft',model:'Surface Laptop 8th Edition (Snapdragon)',os:'Windows',versions:['26H1'],weight:2,architecture:'ARM64',earliestEnrollment:'2026-10-13'},
  {platform:'windows',manufacturer:'Microsoft',model:'Surface Laptop Ultra',os:'Windows',versions:['26H1'],weight:1,architecture:'ARM64',earliestEnrollment:'2026-10-16'},
  {platform:'windows',manufacturer:'Microsoft',model:'Surface Laptop 5',os:'Windows',versions:['23H2','23H2','24H2','25H2'],weight:3},

  {platform:'macos',manufacturer:'Apple',model:'MacBook Air 13-inch (M3)',os:'macOS',versions:macFleet,weight:5,architecture:'ARM64'},
  {platform:'macos',manufacturer:'Apple',model:'MacBook Air 15-inch (M4)',os:'macOS',versions:macFleet,weight:4,architecture:'ARM64'},
  {platform:'macos',manufacturer:'Apple',model:'MacBook Pro 14-inch (M4)',os:'macOS',versions:macFleet,weight:3,architecture:'ARM64'},
  {platform:'macos',manufacturer:'Apple',model:'MacBook Air 13-inch (M5)',os:'macOS',versions:macFleet,weight:3,architecture:'ARM64',earliestEnrollment:'2026-03-11'},
  {platform:'macos',manufacturer:'Apple',model:'MacBook Pro 13-inch (2020, Intel)',os:'macOS',versions:macIntel,weight:2,architecture:'X64'},

  {platform:'ios',manufacturer:'Apple',model:'iPhone 18 Pro',os:'iOS/iPadOS',versions:appleNew,weight:2,earliestEnrollment:'2026-09-18'},
  {platform:'ios',manufacturer:'Apple',model:'iPhone',os:'iOS/iPadOS',versions:appleFleet,weight:8,productName:'iPhone17,5'},
  {platform:'ios',manufacturer:'Apple',model:'iPhone',os:'iOS/iPadOS',versions:appleFleet,weight:6,productName:'iPhone17,3'},
  {platform:'ios',manufacturer:'Apple',model:'iPhone',os:'iOS/iPadOS',versions:appleFleet,weight:4,productName:'iPhone14,6'},
  {platform:'ipados',manufacturer:'Apple',model:'iPad',os:'iOS/iPadOS',versions:appleFleet,weight:6,productName:'iPad16,3'},
  {platform:'ipados',manufacturer:'Apple',model:'iPad',os:'iOS/iPadOS',versions:appleFleet,weight:5,productName:'iPad15,3'},
  {platform:'ipados',manufacturer:'Apple',model:'iPad',os:'iOS/iPadOS',versions:appleFleet,weight:4,productName:'iPad13,18'},

  {platform:'android',manufacturer:'Samsung',model:'SM-A566B',os:'Android (Corporate-Owned Work Profile)',versions:['16','15'],weight:8},
  {platform:'android',manufacturer:'Samsung',model:'SM-S931B',os:'Android (Corporate-Owned Work Profile)',versions:['16','15'],weight:5},
  {platform:'android',manufacturer:'Samsung',model:'SM-G556B',os:'Android (Fully Managed)',versions:['16','15'],weight:4},
  {platform:'android',manufacturer:'Google',model:'Pixel 11',os:'Android (Corporate-Owned Work Profile)',versions:['17'],weight:3,earliestEnrollment:'2026-09-01'},
  {platform:'android',manufacturer:'Google',model:'Pixel 9',os:'Android (Corporate-Owned Work Profile)',versions:['17','17','16','16','15'],weight:5},
  {platform:'android',manufacturer:'Google',model:'Pixel 9a',os:'Android (Corporate-Owned Work Profile)',versions:['17','17','16','16','15'],weight:4},
  {platform:'android',manufacturer:'Google',model:'Pixel Tablet',os:'Android (Dedicated)',versions:['16','15'],weight:2},
  {platform:'android',manufacturer:'Motorola',model:'Edge 60',os:'Android (Fully Managed)',versions:['16','15'],weight:4},
  {platform:'android',manufacturer:'Motorola',model:'Moto G75 5G',os:'Android (Corporate-Owned Work Profile)',versions:['16','15'],weight:3},
  {platform:'android',manufacturer:'Xiaomi',model:'Xiaomi 15',os:'Android (Corporate-Owned Work Profile)',versions:['16','15'],weight:3},
  {platform:'android',manufacturer:'Xiaomi',model:'Redmi Note 14 Pro 5G',os:'AOSP (User-based)',versions:['16','15'],weight:3},

  {platform:'linux',manufacturer:'Dell',model:'Latitude 7450',os:'Linux',versions:['Ubuntu 26.04.1 LTS','Ubuntu 24.04.5 LTS','Ubuntu 24.04.5 LTS','Ubuntu 24.04.4 LTS','Ubuntu 22.04 LTS'],weight:2},
  {platform:'linux',manufacturer:'Lenovo',model:'ThinkPad T14 Gen 5',os:'Linux',versions:['Ubuntu 26.04.1 LTS','Ubuntu 24.04.5 LTS','Ubuntu 24.04.5 LTS','Ubuntu 24.04.4 LTS','Ubuntu 22.04 LTS'],weight:2},
  {platform:'linux',manufacturer:'Dell',model:'Latitude 7450',os:'Linux',versions:['Red Hat Enterprise Linux 10','Red Hat Enterprise Linux 9'],weight:1},
];

export const demoSourceColumns=[
  'Device ID','Device name','Enrollment date','Last check-in','Azure AD Device ID','OS version','Azure AD registered','EAS activation ID','Serial number','Manufacturer','Model','EAS activated','IMEI','Last EAS sync time','EAS reason','EAS status','Compliance grace period expiration','Security patch level','Wi-Fi MAC','MEID','Subscriber carrier','Total storage','Free storage','Management name','Category','UserId','Primary user UPN','Primary user email address','Primary user display name','WiFiIPv4Address','WiFiSubnetID','Compliance','Managed by','Ownership','Device state','Intune registered','Supervised','Encrypted','OS','SkuFamily','JoinType','Phone number','Jailbroken','ICCID','EthernetMAC','CellularTechnology','ProcessorArchitecture','EID','SystemManagementBIOSVersion','TPMManufacturerId','TPMManufacturerVersion','ProductName','Management certificate expiration date'
] as const;

export const DEMO_DEVICE_COUNT=10000;
const total=DEMO_DEVICE_COUNT;
const now=Date.now();
const demoUserPoolSize=6787;
const allocated:Template[]=[];
for(const t of templates)for(let i=0;i<t.weight;i++)allocated.push(t);

function isoDaysAgo(days:number){return new Date(now-days*86400000).toISOString()}
function intuneDateDaysAgo(days:number){return new Date(now-days*86400000).toISOString().replace('T',' ').replace('Z','0000')}
function futureIntuneDate(days:number){return new Date(now+days*86400000).toISOString().replace('T',' ').replace('Z','0000')}
function compactHex(value:number,length:number){let s='';for(let i=0;i<length;i++)s+=((value*37+i*17)%16).toString(16).toUpperCase();return s}
function fakeGuid(i:number,salt:number){const a=(0x10000000+((i+1)*(salt+17)*7919)%0xefffffff).toString(16).padStart(8,'0').slice(-8);const b=((i+salt)*97%0xffff).toString(16).padStart(4,'0');const c=((i+salt*3)*131%0xffff).toString(16).padStart(4,'0');const d=((i+salt*5)*173%0xffff).toString(16).padStart(4,'0');const e=((BigInt(i+1)*BigInt(salt+29)*BigInt(104729))%BigInt('0xffffffffffff')).toString(16).padStart(12,'0');return `${a}-${b}-${c}-${d}-${e}`}
function rawManufacturer(name:string){return name==='Dell'?'Dell Inc.':name==='Microsoft'?'Microsoft Corporation':name==='Lenovo'?'LENOVO':name==='Samsung'?'samsung':name==='HP'?'HP':name}
function enrollmentAgeDays(i:number){
  const bucket=i%100;
  if(bucket<12)return 1+((i*7)%30);
  if(bucket<30)return 31+((i*11)%60);
  if(bucket<78)return 91+((i*13)%275);
  if(bucket<97)return 366+((i*17)%700);
  return null;
}
function demoUser(i:number,poolSize:number){
  const userIndex=i%poolSize;
  const number=String(userIndex+1).padStart(5,'0');
  return {
    index:userIndex,
    displayName:`Demo User ${number}`,
    upn:`demo.user${number}@example.invalid`
  };
}
function demoComplianceState(i:number){
  const compliant=i%9!==0&&i%17!==0;
  const grace=!compliant&&i%2===0;
  return {compliant,grace,value:compliant?'Compliant':grace?'InGracePeriod':'Noncompliant'};
}
function demoEncryptionState(i:number){
  const reported=i%53!==0;
  const encrypted=i%31!==0;
  return {reported,encrypted,value:reported?String(encrypted):''};
}
// Published release dates and builds, verified against vendor release information
// on 2026-12-23. We only assign releases/patches available by last check-in.
// December Windows B / Hotpatch and OOB builds are deliberately mixed with older rings.
type DatedVersion={value:string;date:string;weight:number};
const dated=(value:string,date:string,weight=1):DatedVersion=>({value,date,weight});
const releases:Record<string,string>={'23H2':'2023-10-31','24H2':'2024-10-01','25H2':'2025-09-30','26H1':'2026-02-10','26H2':'2026-09-29'};
const windowsCommon=(build:string):DatedVersion[]=>[
  dated(build+'.10248','2026-12-08',38),dated(build+'.10185','2026-12-08',18),
  dated(build+'.10251','2026-12-10',6),dated(build+'.10253','2026-12-11',8),
  dated(build+'.9974','2026-11-10',16),dated(build+'.9911','2026-11-10',6),
  dated(build+'.9711','2026-10-13',5),dated(build+'.9550',build==='26300'?'2026-09-29':'2026-09-22',3),
  ...(build==='26300'?[dated(build+'.9457','2026-09-29',2)]:[dated(build+'.9106','2026-08-11',3)])
];
const windowsBuilds:Record<string,DatedVersion[]>={
  '26H2':windowsCommon('26300'),'25H2':windowsCommon('26200'),'24H2':windowsCommon('26100'),
  '26H1':[dated('28000.3779','2026-12-08',55),dated('28000.3782','2026-12-10',8),dated('28000.3784','2026-12-11',12),dated('28000.3501','2026-11-10',18),dated('28000.3231','2026-10-13',7)],
  '23H2':[dated('22631.7714','2026-11-13',45),dated('22631.7711','2026-11-10',25),dated('22631.7652','2026-10-13',15),dated('22631.7582','2026-09-08',10),dated('22631.7517','2026-08-11',5)]
};
const appleDates:Record<string,string>={'27.3.1':'2026-12-21','26.7.5':'2026-12-21','27.3':'2026-12-14','27.2':'2026-10-26','27.0.1':'2026-09-28','27':'2026-09-14','26.7.4':'2026-12-14','26.7.2':'2026-10-26','26.6.1':'2026-08-17'};
const androidDates:Record<string,string>={'17':'2026-06-16','16':'2025-06-10','15':'2024-10-15'};
const linuxDates:Record<string,string>={'Ubuntu 26.04.1 LTS':'2026-08-27','Ubuntu 24.04.5 LTS':'2026-09-10','Ubuntu 24.04.4 LTS':'2026-02-12','Ubuntu 22.04 LTS':'2022-04-21','Red Hat Enterprise Linux 10':'2025-05-20','Red Hat Enterprise Linux 9':'2022-05-17'};
const androidPatchLevels=[
  dated('2026-12-05','2026-12-07',30),dated('2026-12-01','2026-12-07',12),
  dated('2026-11-05','2026-11-05',18),dated('2026-11-01','2026-11-02',8),
  dated('2026-10-05','2026-10-05',12),dated('2026-09-05','2026-09-08',8),
  dated('2026-08-05','2026-08-05',7),dated('2026-07-05','2026-07-06',5)
];
function randomUnit(i:number,salt:number){
  let x=Math.imul(i+1,0x9e3779b1)^Math.imul(salt+1,0x85ebca6b);
  x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296;
}
function choose<T>(items:readonly T[],i:number,salt:number){return items[Math.min(items.length-1,Math.floor(randomUnit(i,salt)*items.length))]}
function chooseDated(items:DatedVersion[],i:number,salt:number,observed:number){
  const valid=items.filter(item=>Date.parse(item.date)<=observed);
  if(!valid.length)return [...items].sort((a,b)=>a.date.localeCompare(b.date))[0].value;
  let roll=randomUnit(i,salt)*valid.reduce((sum,item)=>sum+item.weight,0);
  for(const item of valid){roll-=item.weight;if(roll<0)return item.value}
  return valid[valid.length-1].value;
}
function demoCheckInAge(i:number,t:Template){
  const bucket=randomUnit(i,5);
  const age=bucket<.66?Math.floor(randomUnit(i,6)*8):bucket<.81?8+Math.floor(randomUnit(i,6)*22):bucket<.94?31+Math.floor(randomUnit(i,6)*60):91+Math.floor(randomUnit(i,6)*22);
  return t.earliestEnrollment?Math.min(age,Math.max(0,Math.floor((now-Date.parse(t.earliestEnrollment))/86400000))):age;
}
function demoVersion(i:number,t:Template,age:number){
  const observed=now-age*86400000;
  if(t.platform==='windows'){
    const available=t.versions.filter(release=>Date.parse(releases[release])<=observed);
    const release=choose(available.length?available:t.versions,i,7);
    return '10.0.'+chooseDated(windowsBuilds[release],i,8,observed);
  }
  const dates=t.platform==='android'?androidDates:t.platform==='linux'?linuxDates:appleDates;
  const available=t.versions.filter(version=>Date.parse(dates[version]??'2000-01-01')<=observed);
  return choose(available.length?available:t.versions,i,9);
}
function demoSecurityPatch(i:number,isAndroid:boolean,age:number){
  if(!isAndroid||randomUnit(i,10)<.02)return '';
  return chooseDated(androidPatchLevels,i,11,now-age*86400000);
}
function demoSkuFamily(i:number,isWindows:boolean,version:string){
  if(!isWindows)return '';
  // Retain a smaller Pro population; post-end-of-service 24H2 builds and
  // all 2026 23H2 builds represent Enterprise devices.
  if(version.startsWith('10.0.22631.')||(version.startsWith('10.0.26100.')&&Number(version.split('.').slice(-1)[0])>9711))return 'Enterprise';
  return randomUnit(i,12)<.14?'Pro':'Enterprise';
}
function demoCertificateExpiry(i:number,reported:boolean){
  if(!reported||randomUnit(i,13)<.025)return '';
  const r=randomUnit(i,14);
  return r<.008?intuneDateDaysAgo(1+Math.floor(randomUnit(i,15)*45)):r<.04?futureIntuneDate(1+Math.floor(randomUnit(i,15)*30)):futureIntuneDate(40+Math.floor(randomUnit(i,15)*250));
}


export type DemoPreviewStats={
  total:number;
  compliant:number;
  compliancePct:number;
  lifecycleRisk:number;
  activeNoncompliant:number;
  activeUnencrypted:number;
  stale30:number;
  stale30Pct:number;
  encrypted:number;
  notEncrypted:number;
  encryptionUnknown:number;
  encryptionPct:number;
  windowsTotal:number;
  windowsVersions:{label:string;count:number;percentage:number}[];
};

export const demoPreviewStats:DemoPreviewStats=(()=>{
  let compliant=0,activeNoncompliant=0,activeUnencrypted=0,stale30=0,encrypted=0,notEncrypted=0,encryptionUnknown=0,lifecycleRisk=0,windowsTotal=0;
  const windowsVersions=new Map<string,number>();
  const now=Date.now();
  const sixMonths=new Date(now);sixMonths.setMonth(sixMonths.getMonth()+6);
  const sixMonthCutoff=sixMonths.getTime();

  for(let i=0;i<total;i++){
    const t=allocated[i%allocated.length];
    const isWindows=t.platform==='windows';
    const isAndroid=t.platform==='android';
    const compliance=demoComplianceState(i);
    if(compliance.compliant)compliant++;
    const encryption=demoEncryptionState(i);
    if(!encryption.reported)encryptionUnknown++;
    else if(encryption.encrypted)encrypted++;
    else notEncrypted++;
    const age=demoCheckInAge(i,t);
    const knownCheckIn=!(i>=177&&(i-177)%673===0);
    if(age>30&&knownCheckIn)stale30++;
    if(age<30&&knownCheckIn){if(compliance.value==='Noncompliant')activeNoncompliant++;if(encryption.reported&&!encryption.encrypted)activeUnencrypted++;}

    const version=demoVersion(i,t,age);
    if(isWindows){
      windowsTotal++;
      const release=getWindowsIntelligence(version)?.release;
      const build=release?release.product+' '+release.version:version;
      windowsVersions.set(build,(windowsVersions.get(build)??0)+1);
    }

    const minimal={
      platform:t.platform,
      osVersion:describeOsVersion(t.platform,version),
      sourceOS:t.os,
      raw:{
        'OS version':version,
        'SkuFamily':demoSkuFamily(i,isWindows,version),
        'Security patch level':demoSecurityPatch(i,isAndroid,age)
      }
    } as unknown as Device;
    if(lifecycleRiskSignal(minimal,now,sixMonthCutoff).risk)lifecycleRisk++;
  }

  return {
    total,
    compliant,
    compliancePct:total?compliant/total*100:0,
    lifecycleRisk,
    activeNoncompliant,
    activeUnencrypted,
    stale30,
    stale30Pct:total?stale30/total*100:0,
    encrypted,
    notEncrypted,
    encryptionUnknown,
    encryptionPct:total?encrypted/total*100:0,
    windowsTotal,
    windowsVersions:[...windowsVersions.entries()].map(([label,count])=>({label,count,percentage:windowsTotal?count/windowsTotal*100:0})).sort((a,b)=>compareVersionValues(a.label,b.label,'desc'))
  };
})();

function device(i:number,t:Template,poolSize=demoUserPoolSize):Device{
  const isWindows=t.platform==='windows';
  const isAndroid=t.platform==='android';
  const isMac=t.platform==='macos';
  const isAppleMobile=t.platform==='ios'||t.platform==='ipados';
  const isLinux=t.platform==='linux';
  const complianceState=demoComplianceState(i);
  const compliant=complianceState.compliant;
  const grace=complianceState.grace;
  const encryptionState=demoEncryptionState(i);
  const encrypted=encryptionState.encrypted;
  const encryptionReported=encryptionState.reported;
  const securityCompromised=(isAppleMobile||isAndroid)&&randomUnit(i,16)<.006;
  const noUser=i%13===0;
  const user=demoUser(i,poolSize);
  const person=user.displayName;
  const userUpn=noUser?'':user.upn;
  const age=demoCheckInAge(i,t);
  const rawEnrollmentAge=enrollmentAgeDays(i);
  const maxEnrollmentAge=t.earliestEnrollment?Math.max(0,Math.floor((now-Date.parse(t.earliestEnrollment))/86400000)):Number.POSITIVE_INFINITY;
  const enrollmentAge=rawEnrollmentAge===null?null:Math.min(maxEnrollmentAge,Math.max(age,rawEnrollmentAge));
  const version=demoVersion(i,t,age);
  const name=`DEMO-${t.platform.toUpperCase()}-${String(i+1).padStart(5,'0')}`;
  const deviceId=fakeGuid(i,11);
  const aadDeviceId=fakeGuid(i,23);
  const userId=noUser?'':fakeGuid(user.index,41);
  const serial=`DM${String(100000+i)}`;
  const architecture=isWindows?(t.architecture||'X64'):isMac?(t.architecture||'ARM64'):isLinux?'X64':'Unknown';
  const join=isWindows?(i%16===0?'Hybrid Azure AD joined':'Azure AD joined'):(isMac||isLinux||isAppleMobile||isAndroid?'Azure AD registered':'Unknown');
  const ownership=isWindows?(i%10===0?'Personal':'Corporate'):(i%37===0?'Personal':'Corporate');
  const managementAuthority=isWindows&&i%4===0?'Co-managed':'Intune';
  const cellular=(isAppleMobile||isAndroid)&&i%4!==0;
  const totalStorage=isWindows?(i%5===0?'976562':'487119'):isMac?'485869':isAppleMobile?(i%3===0?'262144':'131072'):'';
  const storageFreeRatio=i%11===0 ? 0.06 : i%7===0 ? 0.15 : i%3===0 ? 0.34 : 0.58;
  const freeStorage=(isWindows||isAppleMobile)&&totalStorage?String(Math.round(Number(totalStorage)*storageFreeRatio)):'';
  const certificateExpiry=demoCertificateExpiry(i,isWindows||isMac||isAppleMobile||i%10===0);
  const managementName=`${deviceId}_${isAppleMobile?'IPhone':isAndroid?'Android':isWindows?'Windows':t.os}_${new Date(now-(120+i%500)*86400000).toLocaleDateString('en-US')}`;
  const modelMatch=resolveDeviceModel({manufacturer:t.manufacturer,model:t.model,productName:t.productName??null,platform:t.platform});
  const displayModel=modelMatch.displayModel||t.model;
  const raw:Record<string,string>={
    'Device ID':deviceId,
    'Device name':name,
    'Enrollment date':enrollmentAge===null?'':intuneDateDaysAgo(enrollmentAge),
    'Last check-in':intuneDateDaysAgo(age),
    'Azure AD Device ID':aadDeviceId,
    'OS version':version,
    'Azure AD registered':String(!isWindows||join==='Hybrid Azure AD joined'),
    'EAS activation ID':i%6===0?'':compactHex(i+7,32),
    'Serial number':serial,
    'Manufacturer':rawManufacturer(t.manufacturer),
    'Model':t.model,
    'EAS activated':String(i%3!==0),
    'IMEI':cellular?`35${String(2000000000000+i*7919).slice(-13)}`:'',
    'Last EAS sync time':'0001-01-01 00:00:00.0000000',
    'EAS reason':'',
    'EAS status':'',
    'Compliance grace period expiration':grace?futureIntuneDate(3+(i%10)):'9999-12-31 23:59:59.9999999',
    'Security patch level':demoSecurityPatch(i,isAndroid,age),
    'Wi-Fi MAC':compactHex(i+17,12),
    'MEID':cellular&&i%17===0?String(35000000000000+i*37):'',
    'Subscriber carrier':cellular?(i%5===0?'KPN NL':'Odido NL'):'',
    'Total storage':totalStorage,
    'Free storage':freeStorage,
    'Management name':managementName,
    'Category':'',
    'UserId':userId,
    'Primary user UPN':userUpn,
    'Primary user email address':userUpn,
    'Primary user display name':noUser?'':person,
    'WiFiIPv4Address':`192.168.${2+(i%8)}.${4+(i%180)}`,
    'WiFiSubnetID':i%3===0?'192.168.178.0':i%3===1?'192.168.2.0':'10.18.8.0',
    'Compliance':complianceState.value,
    'Managed by':managementAuthority,
    'Ownership':ownership,
    'Device state':i===44?'WipePending':'Managed',
    'Intune registered':i===57?'ApprovalPending':'Registered',
    'Supervised':String(isAppleMobile ? i%5!==0 : false),
    'Encrypted':encryptionState.value,
    'OS':t.os,
    'SkuFamily':demoSkuFamily(i,isWindows,version),
    'JoinType':join,
    'Phone number':cellular?`+316${String(10000000+(i*7919)%89999999).padStart(8,'0')}`:'',
    'Jailbroken':(isAppleMobile||isAndroid)?String(securityCompromised):'Unknown',
    'ICCID':cellular?`8931 1632 ${String(10000000000+i*3571).slice(-11).replace(/(.{4})(.{4})(.*)/,'$1 $2 $3')}`:'',
    'EthernetMAC':isWindows||isMac||isLinux?compactHex(i+31,12):'',
    'CellularTechnology':cellular?'GSM':isAppleMobile||isAndroid?'None':'',
    'ProcessorArchitecture':architecture,
    'EID':cellular?`89043052010008887025${String(1000000000+i*7919).slice(-10)}`:'',
    'SystemManagementBIOSVersion':isWindows?(i%15===0?'':`1.${8+i%10}.0`):'',
    'TPMManufacturerId':isWindows?(i%15===0?'':i%7===0?'INTC':'NTC'):'',
    'TPMManufacturerVersion':isWindows?(i%15===0?'':i%7===0?'600.7.0.0':'7.2.3.1'):'',
    'ProductName':t.productName??'',
    'Management certificate expiration date':certificateExpiry,
  };
  return {
    id:deviceId,
    sourceFileName:'Demo inventory',
    deviceName:name,
    serialNumber:serial,
    platform:t.platform,
    sourceOS:t.os,
    osVersion:describeOsVersion(t.platform,version),
    manufacturer:t.manufacturer,
    model:displayModel,
    userDisplayName:noUser?null:person,
    userUpn:noUser?null:userUpn,
    compliance:raw['Compliance'],
    ownership:raw['Ownership'],
    managedBy:managementAuthority,
    lastCheckIn:isoDaysAgo(age),
    raw
  };
}

// Sample real rows from the synthetic fleet without allocating the full inventory on landing.
const demoException=(i:number,start:number,step:number)=>i>=start&&(i-start)%step===0;
export const demoExplorerPreview=(['windows','android','ios'] as const).flatMap(platform=>{
  for(let i=0;i<total;i++){
    const t=allocated[i%allocated.length];
    const age=demoCheckInAge(i,t);
    if(t.platform!==platform||age<=30||demoException(i,337,1201)||demoException(i,89,787)||demoException(i,177,673))continue;
    const d=device(i,t);
    return [{id:d.id,name:d.deviceName,model:d.model,platform:t.platform==='windows'?'Windows':t.platform==='android'?'Android':'iOS/iPadOS',age}];
  }
  return [];
});

export function createDemoInventory(deviceCount=total):ImportResult{
  const devices:Device[]=[];
  const poolSize=Math.max(1,Math.round(demoUserPoolSize*deviceCount/total));
  for(let i=0;i<deviceCount;i++)devices.push(device(i,allocated[i%allocated.length],poolSize));

  // Small, deterministic data-quality imperfections keep the large demo realistic
  // without turning the dashboard into an error showcase.
  for(let index=2;index<devices.length;index+=503){devices[index].serialNumber=null;devices[index].raw['Serial number']=''}
  for(let index=211;index<devices.length;index+=997){
    devices[index].serialNumber=devices[index-1].serialNumber;
    devices[index].raw['Serial number']=devices[index-1].raw['Serial number'];
  }
  for(let index=337;index<devices.length;index+=1201){
    devices[index].deviceName=devices[index-1].deviceName;
    devices[index].raw['Device name']=devices[index-1].raw['Device name'];
  }
  for(let index=89;index<devices.length;index+=787){devices[index].model=null;devices[index].raw['Model']=''}
  for(let index=133;index<devices.length;index+=911){devices[index].manufacturer=null;devices[index].raw['Manufacturer']=''}
  for(let index=177;index<devices.length;index+=673){devices[index].lastCheckIn=null;devices[index].raw['Last check-in']=''}

  const columns=[...demoSourceColumns];
  return {sourceFileName:'Intune-Analyzer-Demo.csv',sourceFileNames:['Intune-Analyzer-Demo.csv'],csvFileName:'Intune-Analyzer-Demo.csv',csvFileNames:['Intune-Analyzer-Demo.csv'],devices,columns,duplicateCount:0};
}
