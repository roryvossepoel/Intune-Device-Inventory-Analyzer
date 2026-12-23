import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Ref } from 'react';

const labels={overview:'Dashboard', devices:'Device Explorer', reports:'Reports'};
type Destination=keyof typeof labels;
type SetDestination=(type:Destination|null)=>void;
type Pending={frame:number;workFrame:number;fallback:number;region:HTMLElement|null};

export function InventoryPageLoading({ref}:{ref:Ref<SetDestination>}){
  const [target,setTarget]=useState<Destination|null>(null);
  useImperativeHandle(ref,()=>setTarget,[]);
  const label=target?`Loading ${labels[target]}…`:'';
  return <>
    <div className="inventoryViewLoadingStatus" role="status" aria-atomic="true">{label}</div>
    {target&&<div className="inventoryViewLoading" aria-hidden="true">
      <div className="inventoryViewLoadingBadge"><span className="inventoryViewLoadingSpinner"/>{label}</div>
    </div>}
  </>;
}

export function useInventoryPageLoading(){
  const indicator=useRef<SetDestination>(null);
  const region=useRef<HTMLElement>(null);
  const pendingRef=useRef<Pending>(null);

  function cancel(){
    const pending=pendingRef.current;
    if(!pending)return;
    pendingRef.current=null;
    cancelAnimationFrame(pending.frame);
    cancelAnimationFrame(pending.workFrame);
    clearTimeout(pending.fallback);
    pending.region?.removeAttribute('aria-busy');
    indicator.current?.(null);
  }

  useEffect(()=>cancel,[]);

  function run(target:Destination,work:()=>void){
    cancel();
    const pending:Pending={frame:0,workFrame:0,fallback:0,region:region.current};
    pendingRef.current=pending;
    pending.region?.setAttribute('aria-busy','true');
    // Commit just the indicator first, not an extra render of the old inventory view.
    flushSync(()=>indicator.current?.(target));
    const finish=()=>{
      if(pendingRef.current!==pending)return;
      // One React commit for the replacement view so the status stays visible until it is ready.
      try{flushSync(work)}finally{cancel()}
    };
    // Two frame callbacks give the browser a paint before synchronous inventory work.
    pending.frame=requestAnimationFrame(()=>{pending.workFrame=requestAnimationFrame(finish)});
    // A background tab may throttle frames; don't leave navigation pending there.
    pending.fallback=window.setTimeout(finish,200);
  }

  return {indicator,region,cancel,run};
}
