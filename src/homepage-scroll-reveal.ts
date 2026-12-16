import { useEffect, type RefObject } from 'react';

// Only the secondary homepage content participates; the hero is immediately usable.
const targets=[
  '.homeFeatureSection > header', '.homeFeature',
  '.homeWorkflowSection > header', '.homeStep',
  '.homeReportCopy', '.homeReportPreview', '.homePrivacy'
].join(',');

export function useHomepageReveal(rootRef:RefObject<HTMLDivElement|null>){
  useEffect(()=>{
    const root=rootRef.current;
    if(!root||!('IntersectionObserver' in window))return;
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    if(motion.matches)return;
    const elements=Array.from(root.querySelectorAll<HTMLElement>(targets));
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(!entry.isIntersecting)continue;
        entry.target.classList.remove('idaRevealPending');
        entry.target.classList.add('idaRevealVisible');
        observer.unobserve(entry.target);
      }
    },{threshold:0,rootMargin:'0px 0px 24px 0px'});
    for(const element of elements){
      // Do not hide already visible content on mount or after history navigation.
      if(element.getBoundingClientRect().top<window.innerHeight)continue;
      element.classList.add('idaRevealPending');
      observer.observe(element);
    }
    const showImmediately=(element:Element)=>{
      observer.unobserve(element);
      element.classList.remove('idaRevealPending','idaRevealVisible');
    };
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
      elements.forEach(showImmediately);
      root.removeEventListener('focusin',onFocus);
      motion.removeEventListener('change',onMotionChange);
    };
  },[rootRef]);
}
