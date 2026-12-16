import { useId, useState } from 'react';

// Shared dashboard visual and interaction contract.
export const chartColors={blue:'#3269c9',good:'#12855c',warn:'#bb7c14',bad:'#c74450',neutral:'#8796a8'} as const;
const categoricalColors=['#3269c9','#0798b5','#7658c4','#53647b','#ae5899'] as const;
const fixedCategoryColors:Record<string,string>={Windows:'#3269c9',Android:'#0798b5','iOS / iPadOS':'#7658c4',macOS:'#53647b',Linux:'#ae5899',Corporate:'#3269c9',Personal:'#0798b5','Primary user assigned':'#3269c9','No primary user':'#0798b5'};
export function unknownCategory(label:string){return /^(unknown|other(?:\s*\/\s*unknown)?|not reported)$/i.test(label.trim())}
export function categoryColor(label:string,index:number){return unknownCategory(label)?chartColors.neutral:(Object.hasOwn(fixedCategoryColors,label)?fixedCategoryColors[label]:categoricalColors[index%categoricalColors.length])}
export const defaultVisibleRows=5;
export function useExpandableRows<T>(rows:T[]){
  const [expanded,setExpanded]=useState(false);
  const listId=useId();
  return {listId,expanded,visible:expanded?rows:rows.slice(0,defaultVisibleRows),total:rows.length,toggle:()=>setExpanded(value=>!value)};
}
export function ExpandRowsButton({listId,expanded,total,toggle,label='items'}:{listId:string;expanded:boolean;total:number;toggle:()=>void;label?:string}){
  if(total<=defaultVisibleRows)return null;
  const count=total.toLocaleString();
  return <button type="button" className="hardwareExpandToggle unifiedExpandToggle" aria-controls={listId} aria-expanded={expanded} aria-label={expanded?`Showing all ${count} ${label}. Show first ${defaultVisibleRows}`:`Showing ${defaultVisibleRows} of ${count} ${label}. Show all ${count} ${label}`} onClick={toggle}>{expanded?`Show first ${defaultVisibleRows}`:`Show all ${count} ${label}`}<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={expanded?'m4 10 4-4 4 4':'m4 6 4 4 4-4'}/></svg></button>;
}
