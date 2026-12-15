import { getWindowsIntelligence } from './deviceIntelligence';
import { appleDeviceFamily, cellularCapability, hardwareType } from './hardwareClassification';
import type { Device } from './types';

export type HardwareExplorerFilterState={
  deviceTypes:string[];
  appleFamilies:string[];
  cellularCapabilities:string[];
  windowsReleases?:string[];
  windowsEditions?:string[];
  windowsArchitectures?:string[];
  windowsOwnerships?:string[];
  windowsJoinTypes?:string[];
  windowsManagedBy?:string[];
};

export const emptyHardwareExplorerFilters=():HardwareExplorerFilterState=>({
  deviceTypes:[],appleFamilies:[],cellularCapabilities:[],windowsReleases:[],windowsEditions:[],windowsArchitectures:[],windowsOwnerships:[],windowsJoinTypes:[],windowsManagedBy:[]
});

const unique=(values:string[])=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}));
const rawValue=(device:Device,patterns:RegExp[])=>{for(const [name,value] of Object.entries(device.raw)){if(patterns.some(pattern=>pattern.test(name))&&value?.trim())return value.trim()}return ''};
const isAppleMobile=(device:Device)=>device.platform==='ios'||device.platform==='ipados';
const isMobile=(device:Device)=>isAppleMobile(device)||device.platform==='android';
const isWindows=(device:Device)=>device.platform==='windows';
const windowsRelease=(device:Device)=>getWindowsIntelligence(device.osVersion)?.releaseName||'Unknown';
const windowsEdition=(device:Device)=>rawValue(device,[/^SkuFamily$/i,/^OS SKU$/i,/^SKU$/i])||'Unknown';
const windowsArchitecture=(device:Device)=>rawValue(device,[/^ProcessorArchitecture$/i,/^Architecture$/i])||'Unknown';
const windowsOwnership=(device:Device)=>device.ownership?.trim()||'Unknown';
const windowsJoinType=(device:Device)=>rawValue(device,[/^JoinType$/i,/^Join type$/i])||'Unknown';
const windowsManagedBy=(device:Device)=>device.managedBy?.trim()||'Unknown';

export function hardwareExplorerFilterMatches(device:Device,filters:HardwareExplorerFilterState){
  const releases=filters.windowsReleases??[];
  const editions=filters.windowsEditions??[];
  const architectures=filters.windowsArchitectures??[];
  const ownerships=filters.windowsOwnerships??[];
  const joinTypes=filters.windowsJoinTypes??[];
  const managed=filters.windowsManagedBy??[];
  if(filters.deviceTypes.length&&!filters.deviceTypes.includes(hardwareType(device)))return false;
  if(filters.appleFamilies.length&&(!isAppleMobile(device)||!filters.appleFamilies.includes(appleDeviceFamily(device))))return false;
  if(filters.cellularCapabilities.length&&(!isMobile(device)||!filters.cellularCapabilities.includes(cellularCapability(device))))return false;
  if(releases.length&&(!isWindows(device)||!releases.includes(windowsRelease(device))))return false;
  if(editions.length&&(!isWindows(device)||!editions.includes(windowsEdition(device))))return false;
  if(architectures.length&&(!isWindows(device)||!architectures.includes(windowsArchitecture(device))))return false;
  if(ownerships.length&&(!isWindows(device)||!ownerships.includes(windowsOwnership(device))))return false;
  if(joinTypes.length&&(!isWindows(device)||!joinTypes.includes(windowsJoinType(device))))return false;
  if(managed.length&&(!isWindows(device)||!managed.includes(windowsManagedBy(device))))return false;
  return true;
}


export type HardwareFilterDefinition={key:keyof HardwareExplorerFilterState;label:string;allLabel:string;values:string[];visible:boolean};
export function hardwareFilterDefinitions(devices:Device[],scope:string[],filters:HardwareExplorerFilterState):HardwareFilterDefinition[]{
  const single=scope.length===1?scope[0]:null;
  const windows=devices.filter(isWindows),apple=devices.filter(isAppleMobile),mobile=devices.filter(isMobile);
  const defs:HardwareFilterDefinition[]=[];
  function add(key:keyof HardwareExplorerFilterState,label:string,allLabel:string,values:string[],visible:boolean){defs.push({key,label,allLabel,values:unique([...values,...(filters[key]??[])]),visible:visible||Boolean(filters[key]?.length)})}
  add('deviceTypes','Device type','All device types',devices.map(hardwareType),true);
  add('appleFamilies','Apple device family','All Apple families',apple.map(appleDeviceFamily),single==='applemobile');
  add('cellularCapabilities','Cellular capability','All mobile devices',mobile.map(cellularCapability),single==='applemobile'||single==='android');
  add('windowsReleases','Windows release','All releases',windows.map(windowsRelease),single==='windows');
  add('windowsEditions','Windows edition','All editions',windows.map(windowsEdition),single==='windows');
  add('windowsArchitectures','Windows architecture','All architectures',windows.map(windowsArchitecture),single==='windows');
  add('windowsJoinTypes','Windows join type','All join types',windows.map(windowsJoinType),single==='windows');
  add('windowsManagedBy','Windows managed by','All management agents',windows.map(windowsManagedBy),single==='windows');
  add('windowsOwnerships','Windows ownership','All ownership',windows.map(windowsOwnership),false);
  return defs;
}
