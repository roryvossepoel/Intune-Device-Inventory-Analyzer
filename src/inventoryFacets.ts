// Disjunctive facets: AND across filters, OR within a filter. A dropdown ignores
// only its own selection, so users can add another compatible value.
export type InventoryFacet<T>={key:string;selected:readonly string[];values:(row:T)=>readonly string[];compare?:(a:string,b:string)=>number};
export function buildInventoryFacets<T>(rows:readonly T[],facets:readonly InventoryFacet<T>[],eligible:(row:T)=>boolean=()=>true){
  const options=facets.map(()=>new Set<string>());
  const selected=facets.map(facet=>new Set(facet.selected));
  const active=facets.map((_,index)=>index).filter(index=>selected[index].size>0);
  const filtered:T[]=[];
  for(const row of rows){
    if(!eligible(row))continue;
    const cache=new Map<number,readonly string[]>();
    const values=(index:number)=>{let result=cache.get(index);if(!result){result=facets[index].values(row);cache.set(index,result)}return result};
    let failed=-1,excluded=false;
    for(const index of active){
      if(values(index).some(value=>selected[index].has(value)))continue;
      if(failed!==-1){excluded=true;break}
      failed=index;
    }
    if(excluded)continue;
    if(failed===-1){
      filtered.push(row);
      facets.forEach((_,index)=>values(index).forEach(value=>options[index].add(value)));
    }else{
      values(failed).forEach(value=>options[failed].add(value));
    }
  }
  const available:Record<string,string[]>={};
  facets.forEach((facet,index)=>{available[facet.key]=[...options[index]].sort(facet.compare??((a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'})))});
  return {filtered,available};
}
