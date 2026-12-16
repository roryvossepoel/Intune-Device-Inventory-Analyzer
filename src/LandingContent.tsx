import { demoPreviewStats } from './demoData';

type Props={onOpenExport?:()=>void;onOpenDemo?:()=>void;onOpenDevices?:()=>void;onOpenReports?:()=>void;hasInventory?:boolean;busy?:boolean;error?:string|null};
const fmt=(n:number)=>n.toLocaleString('en-US');
const pct=(n:number)=>n.toFixed(1)+'%';
const steps=[
  ['Export','Export your device inventory from the Microsoft Intune admin center.'],
  ['Open locally','Open the CSV or ZIP file. Your inventory is processed directly in your browser.'],
  ['Explore','Review inventory insights and investigate the devices behind the numbers.'],
  ['Report','Create a management assessment and save it as HTML or PDF.']
];
export default function LandingContent({onOpenExport=()=>document.querySelector<HTMLInputElement>('input[type="file"]')?.click(),onOpenDemo=()=>document.querySelector<HTMLButtonElement>('.mainNav button')?.click(),onOpenDevices=()=>document.querySelectorAll<HTMLButtonElement>('.mainNav button')[1]?.click(),onOpenReports=()=>document.querySelectorAll<HTMLButtonElement>('.mainNav button')[2]?.click(),hasInventory=false,busy=false,error=null}:Props={}){
 const p=demoPreviewStats;
 const encryption=[
   {label:'Encrypted',count:p.encrypted,color:'#12855c'},
   {label:'Not encrypted',count:p.notEncrypted,color:'#c74450'},
   {label:'Unknown',count:p.encryptionUnknown,color:'#8796a8'}
 ];
 const share=(count:number)=>p.total?count/p.total*100:0;
 const notEncryptedEnd=share(p.encrypted+p.notEncrypted);
 return <div className="productHomeV3">
   <section className="homeHero">
     <div className="homeHeroCopy">
       <span className="homeEyebrow"><i aria-hidden="true"/>From Intune inventory to insight</span>
       <h1>Your Intune inventory. <em>From data<br/>to decisions.</em></h1>
       <p>Analyze native Microsoft Intune CSV or ZIP exports to explore device health, security, hardware and lifecycle. Your inventory stays in your browser. No device or user data is uploaded.</p>
       <div className="homeActions" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(busy)return;const input=document.querySelector<HTMLInputElement>('input[type="file"]'),file=e.dataTransfer.files[0];if(input&&file){const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))}}}>
         <button type="button" className="homeAction primary" onClick={onOpenExport} disabled={busy}>Open Intune export</button>
         <button type="button" className="homeAction" onClick={onOpenDemo} disabled={busy}>{hasInventory?'Resume inventory':'Explore demo inventory'}</button>
       </div>
       {busy&&<div className="homeState" role="status">Reading and normalizing inventory…</div>}
       {error&&<div className="homeState error" role="alert">{error}</div>}
     </div>
     <div className="homePreview" role="group" aria-label="Inventory dashboard demo illustration">
       <header><strong>Inventory dashboard</strong><span>Demo inventory</span></header>
       <div className="homeMetrics">
         <Metric label="Managed devices" value={fmt(p.total)}/>
         <Metric label="Compliant" value={pct(p.compliancePct)}/>
       </div>
       <div className="homeChartGrid">
         <section className="homeChart homeVersions" aria-labelledby="home-version-heading">
           <h3 id="home-version-heading">Windows versions</h3>
           <p className="homeChartCaption">Latest reported · {fmt(p.windowsTotal)} Windows devices</p>
           <div className="homeBarList">{p.windowsVersions.slice(0,3).map(item=><div className="homeBar" key={item.label}><div><span>{item.label}</span><strong>{fmt(item.count)}</strong></div><i aria-hidden="true"><b style={{width:Math.min(100,item.percentage)+'%'}}/></i></div>)}</div>
         </section>
         <section className="homeChart homeEncryption" aria-labelledby="home-encryption-heading">
           <h3 id="home-encryption-heading">Encryption status</h3>
           <div className="homeDonut" style={{background:`conic-gradient(#12855c 0 ${p.encryptionPct}%,#c74450 ${p.encryptionPct}% ${notEncryptedEnd}%,#8796a8 ${notEncryptedEnd}% 100%)`}} aria-hidden="true">
             <div><strong>{pct(p.encryptionPct)}</strong><span>encrypted</span></div>
           </div>
           <div className="homeLegend">
             {encryption.map(item=><div className="homeLegendRow" key={item.label}><i style={{backgroundColor:item.color}} aria-hidden="true"/><span>{item.label}</span><strong>{fmt(item.count)}</strong></div>)}
           </div>
         </section>
       </div>
     </div>
   </section>
   <section className="homeSection homeFeatureSection" aria-labelledby="home-features-heading">
     <header><h2 id="home-features-heading">One inventory. Three perspectives.</h2></header>
     <div className="homeFeatureGrid">
       <Feature icon="dashboard" title="Dashboard" text="Understand your inventory and identify what needs attention." action="Explore dashboard" onClick={onOpenDemo} disabled={busy}/>
       <Feature icon="devices" title="Device Explorer" text="Go beyond the numbers and investigate individual devices." action="Explore devices" onClick={onOpenDevices} disabled={busy}/>
       <Feature icon="report" title="Reports" text="Turn inventory insights into management-ready reports." action="Explore reports" onClick={onOpenReports} disabled={busy}/>
     </div>
   </section>
   <section className="homeSection homeWorkflowSection" aria-labelledby="home-workflow-heading">
     <header><h2 id="home-workflow-heading">From export to insight.</h2><p>No data pipeline or tenant connection required.</p></header>
     <ol className="homeWorkflowGrid">{steps.map(([title,text],i)=><li className="homeStep" key={title}><span>Step {i+1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol>
   </section>
   <section className="homeReportSection" aria-labelledby="home-report-heading">
     <div className="homeReportCopy">
       <h2 id="home-report-heading">A report worth sharing.</h2>
       <p>Turn inventory findings into a management-ready assessment. Explain where attention is needed, support your conclusions with figures and identify the next steps.</p>
       <ul className="homeReportBenefits">
         <li>Choose the inventory scope and assessment topics.</li>
         <li>Summarize priority findings and recommended actions.</li>
         <li>Download as HTML or print to PDF without including individual device records.</li>
       </ul>
       <button type="button" className="homeReportOpen" onClick={onOpenReports} disabled={busy}>{hasInventory?'Open reports':'Explore sample report'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
     </div>
     <section className="homeReportPreview" aria-labelledby="home-report-preview-heading">
       <header><span>Management report</span><span>Demo inventory</span></header>
       <h3 id="home-report-preview-heading">Endpoint Inventory Assessment</h3>
       <div className="homeReportMeta">All platforms · {fmt(p.total)} registrations</div>
       <div className="homeReportSummary"><h4>Executive summary</h4><p>Overall compliance is {pct(p.compliancePct)}. Review current protection separately from stale or unreported inventory.</p></div>
       <div className="homeReportPriorities"><h4>Selected findings</h4>
         <div><span>Active noncompliant devices</span><strong>{fmt(p.activeNoncompliant)}</strong></div>
         <div><span>Active devices reporting no encryption</span><strong>{fmt(p.activeUnencrypted)}</strong></div>
       </div>
       <div className="homeReportFocus"><strong>Recommended focus</strong><p>Review policy failures and validate reported encryption before taking action.</p></div>
     </section>
   </section>
   <section className="homePrivacy">
     <span className="homeFeatureIcon"><HomeIcon name="shield"/></span><div><h3>Your inventory stays in your browser.</h3><p>Files are processed locally. The analyzer does not upload inventory data to a backend. Review the demo without importing your own data.</p></div>
   </section>
 </div>;
}
function Metric({label,value}:{label:string;value:string}){return <div className="homeMetric"><span>{label}</span><strong>{value}</strong></div>}
function Feature({icon,title,text,action,onClick,disabled}:{icon:string;title:string;text:string;action:string;onClick:()=>void;disabled:boolean}){
 return <article className="homeFeature">
   <div className="homeFeatureHead"><span className="homeFeatureIcon"><HomeIcon name={icon}/></span><h3>{title}</h3></div>
   <p>{text}</p>
   <div className="homeFeatureFooter"><button type="button" onClick={onClick} disabled={disabled}>{action}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button></div>
 </article>
}
function HomeIcon({name}:{name:string}){
 if(name==='shield')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>;
 if(name==='devices')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="13" height="10" rx="2"/><rect x="16" y="8" width="5" height="11" rx="1.5"/><path d="M7 19h5m-2.5-5v5"/></svg>;
 if(name==='report')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l3 3v15H6zM15 3v4h3M9 17v-3m3 3v-6m3 6v-4"/></svg>;
 return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>;
}