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

// Null means the field is not applicable to this device, not an unknown reported value.
export function hardwareFacetValue(device:Device,key:keyof HardwareExplorerFilterState):string|null{
  switch(key){
    case 'deviceTypes':return hardwareType(device);
    case 'appleFamilies':return isAppleMobile(device)?appleDeviceFamily(device):null;
    case 'cellularCapabilities':return isMobile(device)?cellularCapability(device):null;
    case 'windowsReleases':return isWindows(device)?windowsRelease(device):null;
    case 'windowsEditions':return isWindows(device)?windowsEdition(device):null;
    case 'windowsArchitectures':return isWindows(device)?windowsArchitecture(device):null;
    case 'windowsOwnerships':return isWindows(device)?windowsOwnership(device):null;
    case 'windowsJoinTypes':return isWindows(device)?windowsJoinType(device):null;
    case 'windowsManagedBy':return isWindows(device)?windowsManagedBy(device):null;
  }
}
export function hardwareExplorerFilterMatches(device:Device,filters:HardwareExplorerFilterState){
  return (Object.keys(filters) as (keyof HardwareExplorerFilterState)[]).every(key=>{
    const values=filters[key]??[];
    if(!values.length)return true;
    const value=hardwareFacetValue(device,key);
    return value!==null&&values.includes(value);
  });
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
