// Compare version components as integers, never decimal numbers or fixed-width strings.
// A Windows release label and its raw build must sort identically.
export type VersionDirection='asc'|'desc';
const natural=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const missing=(value:string)=>/^(?:unknown|other(?:\s*\/\s*unknown)?|not reported|n\/a|—|-)?$/i.test(value);

export function parseWindowsBuild(version:string|null|undefined){
  const value=version?.trim()??'';
  const match=value.match(/(?:^|\bbuild\s+)(?:10\.0\.)?(\d{5,})(?:\.(\d+))?(?![\d.])/i)
    ??value.match(/\b10\.0\.(\d{5,})(?:\.(\d+))?(?![\d.])/i);
  if(!match)return {build:null,revision:null};
  return {build:Number(match[1]),revision:match[2]===undefined?null:Number(match[2])};
}

function canonical(value:string){
  // A standalone number can be a revision rather than a build. Keep it numeric.
  if(/^\d+$/.test(value))return value;
  const {build,revision}=parseWindowsBuild(value);
  return build===null?value:String(build)+(revision===null?'':'.'+revision);
}

export function compareVersionValues(a:string|null|undefined,b:string|null|undefined,direction:VersionDirection='asc'){
  const av=a?.trim()??'',bv=b?.trim()??'';
  if(missing(av)!==missing(bv))return missing(av)?1:-1;
  if(missing(av)&&missing(bv))return 0;
  // Intl's numeric collation compares each run of digits without assuming a width.
  return (direction==='asc'?1:-1)*natural.compare(canonical(av),canonical(bv));
}

export function isVersionColumn(key:string){
  return key==='os'||(/^raw:/i.test(key)&&/(version|build|revision|\bubr\b)/i.test(key.slice(4))&&!/(?:^|[\s_-])(?:date|time)(?:$|[\s_-])|(?:build|version|revision)(?:date|time)/i.test(key.slice(4)));
}
