import type { ReactNode } from 'react';

export type InsightIcon = 'compliance'|'encryption'|'activity'|'certificate'|'integrity'|'clock'|'calendar'|'quality'|'devices'|'phone'|'tablet'|'laptop'|'desktop'|'virtual'|'server'|'unknown'|'manufacturer'|'model'|'user'|'users'|'ownership'|'os'|'versions'|'signals'|'lifecycle'|'architecture'|'join'|'management'|'storage'|'cellular'|'windows'|'android'|'applemobile'|'macos'|'linux'|'brand-apple'|'brand-dell'|'brand-lenovo'|'brand-microsoft'|'brand-hp'|'brand-samsung'|'brand-google'|'brand-motorola'|'brand-xiaomi';

const paths: Record<InsightIcon, ReactNode> = {
  compliance:<><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></>,
  encryption:<><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v2"/></>,
  activity:<path d="M3 12h4l3-7 4 14 3-7h4"/>,
  certificate:<><path d="M13 3H5v18h7M13 3v6h6l-6-6M19 9v3M8 7h2M8 12h4"/><circle cx="17" cy="16" r="3"/><path d="m15 18.5-1 3 3-1 3 1-1-3"/></>,
  integrity:<><rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M10 18.5h4M12 6l-4 1.5v3c0 2.5 1.5 4 4 5 2.5-1 4-2.5 4-5v-3L12 6Z"/><path d="m10.5 10.5 1 1 2-2"/></>,
  clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  calendar:<><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16M12 13v5m-2.5-2.5h5"/></>,
  quality:<><ellipse cx="11" cy="5" rx="7" ry="3"/><path d="M4 5v12c0 2 3 3 7 3M4 11c0 2 3 3 7 3s7-1 7-3V5m-4 12 2 2 5-5"/></>,
  devices:<><rect x="2.5" y="4" width="14" height="11" rx="2"/><path d="M6 19h6m-3-4v4"/><rect x="17" y="8" width="5" height="12" rx="1.5"/></>,
  phone:<><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10 18h4"/></>,
  tablet:<><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M10 18h4"/></>,
  laptop:<><rect x="4" y="3.5" width="16" height="13" rx="1.6"/><path d="M4 16.5 2 20h20l-2-3.5M9 20h6"/></>,
  desktop:<><rect x="2.5" y="3.5" width="19" height="13" rx="1.7"/><path d="M12 16.5V21M8 21h8"/></>,
  virtual:<><rect x="3" y="3" width="13" height="12" rx="1.5" strokeDasharray="2.5 2"/><rect x="8" y="8" width="13" height="11" rx="1.5"/><path d="M14.5 19v3M11.5 22h6"/></>,
  server:<><rect x="4" y="3" width="16" height="8" rx="1.5"/><rect x="4" y="13" width="16" height="8" rx="1.5"/><path d="M7.5 7h.1M7.5 17h.1M11 7h5M11 17h5"/></>,
  unknown:<><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9a2.5 2.5 0 1 1 4.1 1.9c-1 .7-1.6 1.2-1.6 2.6M12 16.7h.01"/></>,
  'brand-apple':<><path d="M12 7c-2-2-6-2-8 1.5C1 14 6 22 9.5 21c1.6-.6 3.4-.6 5 0 2.4.7 5.5-3.8 6.5-7.5-3-1.6-3.5-5.3-1-7C17 4.5 14 5.5 12 7Z"/><path d="M12 5c.1-2.2 1.7-3.6 4-4-.2 2.3-1.6 3.8-4 4Z"/></>,
  'brand-dell':<><circle cx="12" cy="12" r="10"/><path d="M8 7h3a5 5 0 0 1 0 10H8V7Z"/></>,
  'brand-lenovo':<><rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M9 8v8h6"/></>,
  'brand-microsoft':<><rect x="3" y="3" width="8" height="8" rx=".7" fill="currentColor" stroke="none"/><rect x="13" y="3" width="8" height="8" rx=".7" fill="currentColor" stroke="none"/><rect x="3" y="13" width="8" height="8" rx=".7" fill="currentColor" stroke="none"/><rect x="13" y="13" width="8" height="8" rx=".7" fill="currentColor" stroke="none"/></>,
  'brand-hp':<><circle cx="12" cy="12" r="10"/><path d="m6.8 16 2-8m-1 4h3.5l-1 4m3 2 1.6-6h2.3l-1 4h-2.3"/></>,
  'brand-samsung':<><ellipse cx="12" cy="12" rx="10" ry="7"/><path d="M15 8.5c-1-1.5-5.5-1.5-5.5.8 0 2.1 5 1.7 5 4.1 0 2.5-4.1 3-6 1.3"/></>,
  'brand-google':<path d="M18 6a8 8 0 1 0 2 6h-8"/>,
  'brand-motorola':<><circle cx="12" cy="12" r="10"/><path d="m5 17 2.5-10L12 14l4.5-7L19 17"/></>,
  'brand-xiaomi':<><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M6.5 8.5v7m0-7h4a2 2 0 0 1 2 2v5m-3-4v4m5.5-7v7m2-7h.01"/></>,
  manufacturer:<><path d="M3 21V10l6-4v5l6-4v5l6-4v13H3Z"/><path d="M7 16h2m3 0h2m3 0h1"/></>,
  model:<><rect x="3" y="4" width="13" height="10" rx="2"/><path d="M6 18h6m-3-4v4M17 10h3l2 2v3l-5 5-4-4 4-6Z"/></>,
  user:<><circle cx="10" cy="7" r="3"/><path d="M4 20v-2a6 6 0 0 1 12 0v2m1-11 2 2 3-4"/></>,
  users:<><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-16a3 3 0 0 1 0 6m2 3c2 1 3 3 3 5v2"/></>,
  ownership:<><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v3h4v-3"/></>,
  os:<><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 22h8m-4-4v4M3 8h18m-12 3v4m6-4v4"/></>,
  versions:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 17h7m-3.5-3.5v7"/></>,
  signals:<><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5m0 3h.01"/></>,
  lifecycle:<><path d="M20 8a8 8 0 1 0 0 8m0-12v4h-4"/><path d="M12 8v4l3 2"/></>,
  architecture:<><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/></>,
  join:<><circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="m9 11 6-4m-6 6 6 4"/></>,
  management:<><path d="M3 6h9m6 0h3M3 12h3m6 0h9M3 18h12m6 0h1"/><circle cx="15" cy="6" r="3"/><circle cx="9" cy="12" r="3"/><circle cx="18" cy="18" r="3"/></>,
  storage:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 13h18m-14 3h.01M10 16h6"/></>,
  cellular:<><rect x="3" y="3" width="11" height="18" rx="2"/><path d="M7 17h3m7 3v-4m3 4v-8"/></>,
  windows:<><path d="M3 5.5 10.5 4v7H3V5.5Zm8.5-1.7L21 2v9h-9.5V3.8ZM3 12h7.5v8L3 18.5V12Zm8.5 0H21v10l-9.5-1.8V12Z" fill="currentColor" stroke="none"/></>,
  android:<path d="M7 9h10v8H7V9Zm2-3-1.5-2M15 6l1.5-2M5 10v5m14-5v5M9 17v3m6-3v3"/>,
  applemobile:<><rect x="3" y="3" width="11" height="18" rx="2"/><rect x="16" y="6" width="5" height="12" rx="1.5"/><path d="M7 17h3"/></>,
  macos:<><rect x="4" y="4" width="16" height="12" rx="2"/><path d="M2 20h20m-14-4-2 4m10-4 2 4"/></>,
  linux:<><path d="M12 3c-3 0-4 3-4 5s-1 3-2 5c-1 1-2 3-2 5s2 3 4 3l4-2 4 2c2 0 4-1 4-3s-1-4-2-5c-1-2-2-3-2-5s-1-5-4-5Z"/><path d="M10 8h.1m3.8 0h.1m-4 3 2 1 2-1"/></>
};

export function InsightGlyph({icon}:{icon:InsightIcon}){return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[icon]}</svg>}
function iconTone(icon:InsightIcon){return ['encryption','integrity','cellular'].includes(icon)?'teal':['certificate','quality','join','management'].includes(icon)?'violet':icon==='signals'?'amber':'blue'}
export default function InsightCardHeader({title,subtitle,icon,className='',platform,aside}:{title:string;subtitle:string;icon:InsightIcon;className?:string;platform?:string;aside?:ReactNode}){
  return <header className={`unifiedCardHeader ${className}`}>
    <span className={`healthCardIcon unifiedCardIcon${platform?' platformCardLogo platformCardLogo-'+platform:''}`} data-icon={icon} data-icon-tone={iconTone(icon)} aria-hidden="true">
      <InsightGlyph icon={icon}/>
    </span>
    <div className="unifiedCardHeaderCopy"><h2>{title}</h2><p>{subtitle}</p></div>
    {aside!==undefined&&<span className="unifiedCardHeaderAside">{aside}</span>}
  </header>;
}
