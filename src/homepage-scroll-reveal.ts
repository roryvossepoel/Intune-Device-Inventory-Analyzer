import { useEffect, type RefObject } from 'react';

// Only the secondary homepage content participates; the hero is immediately usable.
const homeTargets=[
  '.homeFeatureSection > header', '.homeFeature',
  '.homeWorkflowSection > header', '.homeStep',
  '.homeReportCopy', '.homeReportPreview', '.homePrivacy'
].join(',');

const dashboardTargets='.inventoryAttentionPanel, .dashboardCategoryHead, .standardInsightCard';

export function useHomepageReveal(rootRef:RefObject<HTMLDivElement|null>){
  useScrollReveal(rootRef,homeTargets,false);
}

export function useDashboardReveal(rootRef:RefObject<HTMLDivElement|null>){
  useScrollReveal(rootRef,dashboardTargets,true);
}

function useScrollReveal(rootRef:RefObject<HTMLDivElement|null>,targets:string,observeChanges:boolean){
  useEffect(()=>{
    const root=rootRef.current;
    if(!root||!('IntersectionObserver' in window))return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    if(motion.matches)return;
    const elements=new Set<HTMLElement>();
    let raf=0;
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        entry.target.classList.remove('idaRevealPending');
        entry.target.classList.add('idaRevealVisible');
        observer.unobserve(entry.target);
      }
    },{threshold:0,rootMargin:'0px 0px 24px 0px'});
    const showImmediately=(element:Element)=>{
      observer.unobserve(element);
      element.classList.remove('idaRevealPending','idaRevealVisible');
    };
    const register=()=>{
      raf=0;
      if(motion.matches)return;
      for(const element of elements){
        if(!root.contains(element)){showImmediately(element);elements.delete(element)}
      }
      for(const element of root.querySelectorAll<HTMLElement>(targets)){
        if(elements.has(element))continue;
        elements.add(element);
        // Keep initial and already visible content immediately usable.
        if(element.getBoundingClientRect().top<window.innerHeight)continue;
        element.classList.add('idaRevealPending');
        observer.observe(element);
      }
    };
    register();
    // Scope changes may introduce new platform cards without remounting the dashboard.
    const mutation=observeChanges&&typeof MutationObserver!=='undefined'?new MutationObserver(()=>{
      if(!raf)raf=requestAnimationFrame(register);
    }):null;
    mutation?.observe(root,{childList:true,subtree:true});
    const onFocus=(event:FocusEvent)=>{
      const element=event.target instanceof Element?event.target.closest('.idaRevealPending,.idaRevealVisible'):null;
      if(element)showImmediately(element);
    };
    const onMotionChange=()=>{
      if(motion.matches){observer.disconnect();elements.forEach(showImmediately)}
    };
    root.addEventListener('focusin',onFocus);
    motion.addEventListener('change',onMotionChange);
    return()=>{
      observer.disconnect();
      mutation?.disconnect();
      if(raf)cancelAnimationFrame(raf);
      elements.forEach(showImmediately);
      root.removeEventListener('focusin',onFocus);
      motion.removeEventListener('change',onMotionChange);
    };
  },[rootRef,targets,observeChanges]);
}
