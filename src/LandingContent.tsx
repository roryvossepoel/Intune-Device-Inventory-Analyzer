import { demoPreviewStats } from './demoData';

type Props={onOpenExport?:()=>void;onOpenDemo?:()=>void;onOpenDevices?:()=>void;onOpenReports?:()=>void;busy?:boolean;error?:string|null};
const fmt=(n:number)=>n.toLocaleString();
const pct=(n:number)=>n.toFixed(1)+'%';
const steps=[
  ['Export','Create a native device inventory export in Microsoft Intune.'],
  ['Open locally','Read the CSV or ZIP export directly in your browser.'],
  ['Explore','Use dashboard cards and Device Explorer to investigate the signals.'],
  ['Report','Select management topics, review the conclusions and save the assessment.']
];
export default function LandingContent({onOpenExport=()=>document.querySelector<HTMLInputElement>('input[type="file"]')?.click(),onOpenDemo=()=>document.querySelector<HTMLButtonElement>('.mainNav button')?.click(),onOpenDevices=()=>document.querySelectorAll<HTMLButtonElement>('.mainNav button')[1]?.click(),onOpenReports=()=>document.querySelectorAll<HTMLButtonElement>('.mainNav button')[2]?.click(),busy=false,error=null}:Props={}){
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
       <h1>Your Intune inventory. <em>From data to decisions.</em></h1>
       <p>Analyze your native Microsoft Intune CSV or ZIP export. Explore device health, security, hardware and lifecycle insights directly in your browser.</p>
       <div className="homeActions" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(busy)return;const input=document.querySelector<HTMLInputElement>('input[type="file"]'),file=e.dataTransfer.files[0];if(input&&file){const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))}}}>
         <button type="button" className="homeAction primary" onClick={onOpenExport} disabled={busy}><HomeIcon name="upload"/>Open Intune export</button>
         <button type="button" className="homeAction" onClick={onOpenDemo} disabled={busy}><HomeIcon name="dashboard"/>Explore demo inventory</button>
       </div>
       <div className="homeMeta"><span><HomeIcon name="shield"/>No upload or backend</span><span><HomeIcon name="report"/>CSV or ZIP</span><span><HomeIcon name="code"/>Open source</span></div>
       {busy&&<div className="homeState" role="status">Reading and normalizing inventory…</div>}
       {error&&<div className="homeState error" role="alert">{error}</div>}
     </div>
     <div className="homePreview" role="group" aria-label="Inventory dashboard demo illustration">
       <header><strong>Inventory dashboard</strong><span>Demo inventory</span></header>
       <div className="homeMetrics">
         <Metric label="Managed devices" value={fmt(p.total)}/>
         <Metric label="Compliant" value={pct(p.compliancePct)}/>
         <Metric label="Lifecycle risk" value={fmt(p.lifecycleRisk)}/>
         <Metric label="No check-in >30 days" value={fmt(p.stale30)}/>
       </div>
       <div className="homeChartGrid">
         <section className="homeChart" aria-labelledby="home-encryption-heading">
           <h3 id="home-encryption-heading">Encryption status</h3>
           <p className="homeChartCaption">Reported device encryption</p>
           <div className="homeDonut" style={{background:`conic-gradient(#12855c 0 ${p.encryptionPct}%,#c74450 ${p.encryptionPct}% ${notEncryptedEnd}%,#8796a8 ${notEncryptedEnd}% 100%)`}} aria-hidden="true">
             <div><strong>{pct(p.encryptionPct)}</strong><span>encrypted</span></div>
           </div>
           <div className="homeLegend">
             {encryption.map(item=><div className="homeLegendRow" key={item.label}><i style={{backgroundColor:item.color}} aria-hidden="true"/><span>{item.label}</span><strong>{fmt(item.count)}</strong><span>{pct(share(item.count))}</span></div>)}
           </div>
         </section>
         <section className="homeChart" aria-labelledby="home-version-heading">
           <h3 id="home-version-heading">Windows versions</h3>
           <p className="homeChartCaption">{fmt(p.windowsTotal)} Windows devices</p>
           <div className="homeBarList">{p.windowsVersions.slice(0,3).map(item=><div className="homeBar" key={item.label}><div><span>{item.label}</span><strong>{fmt(item.count)}</strong></div><i aria-hidden="true"><b style={{width:Math.min(100,item.percentage)+'%'}}/></i></div>)}</div>
           <p className="homeChartCaption">Three newest reported versions in the demo.</p>
         </section>
       </div>
     </div>
   </section>
   <section className="homeSection">
     <header><h2>One inventory. Three ways to explore it.</h2><p>Start with an overview, investigate individual devices or prepare a management assessment.</p></header>
     <div className="homeFeatureGrid">
       <Feature icon="dashboard" title="Dashboard" text="Understand your device estate and see where attention is needed." bullets={['Compliance, encryption and check-in age','Hardware and operating system distribution','Lifecycle and patch reference signals']} action="Explore dashboard" onClick={onOpenDemo}/>
       <Feature icon="devices" title="Device Explorer" text="Find the devices behind an inventory signal and inspect their reported attributes." bullets={['Filter by platform, device and inventory properties','Inspect inventory detail on individual devices','Export filtered results']} action="Explore devices" onClick={onOpenDevices}/>
       <Feature icon="report" title="Reports" text="Turn inventory findings into a concise, management-ready assessment." bullets={['Executive summary and priorities','High-level conclusions and key figures','Download HTML or print to PDF']} action="Explore reports" onClick={onOpenReports}/>
     </div>
   </section>
   <section className="homeSection">
     <header><h2>From export to insight.</h2><p>No data pipeline or tenant connection required.</p></header>
     <div className="homeWorkflowGrid">{steps.map(([title,text],i)=><article className="homeStep" key={title}><span>Step {i+1}</span><h3>{title}</h3><p>{text}</p></article>)}</div>
   </section>
   <section className="homePrivacy">
     <span className="homeFeatureIcon"><HomeIcon name="shield"/></span><div><h3>Your inventory stays in your browser.</h3><p>Files are processed locally. The analyzer does not upload inventory data to a backend. Review the demo without importing your own data.</p></div>
   </section>
 </div>;
}
function Metric({label,value}:{label:string;value:string}){return <div className="homeMetric"><span>{label}</span><strong>{value}</strong></div>}
function Feature({icon,title,text,bullets,action,onClick}:{icon:string;title:string;text:string;bullets:string[];action:string;onClick:()=>void}){return <article className="homeFeature"><div className="homeFeatureHead"><span className="homeFeatureIcon"><HomeIcon name={icon}/></span><h3>{title}</h3></div><p>{text}</p><ul>{bullets.map(b=><li key={b}>{b}</li>)}</ul><button type="button" onClick={onClick}>{action} →</button></article>}
function HomeIcon({name}:{name:string}){
 if(name==='upload')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 15v5h14v-5"/></svg>;
 if(name==='shield')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 2.9 7.3 7 9 4.1-1.7 7-4.5 7-9V6l-7-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>;
 if(name==='code')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18"/></svg>;
 if(name==='devices')return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="13" height="10" rx="2"/><rect x="16" y="8" width="5" height="11" rx="1.5"/><path d="M7 19h5m-2.5-5v5"/></svg>;
 if(name==='report')return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l3 3v15H6zM15 3v4h4M9 12h6m-6 4h6"/></svg>;
 return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>;
}