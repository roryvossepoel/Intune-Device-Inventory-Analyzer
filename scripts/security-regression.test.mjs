import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import JSZip from 'jszip';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const withVite=async fn=>{const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});try{await fn(vite)}finally{await vite.close()}};
const file=(content,name='synthetic-inventory.csv')=>new File([content],name);
const csv='Device name,OS,Manufacturer\nLAB-1,Windows,Dell\n';
const zipFile=async entries=>{const zip=new JSZip();for(const [name,content] of entries)zip.file(name,content);return file(await zip.generateAsync({type:'uint8array',compression:'DEFLATE'}),'synthetic-inventory.zip')};

test('bounded imports reject malformed archives, unsafe headers and oversized cells',async()=>withVite(async vite=>{
  const {importInventory,IMPORT_LIMITS,readZipCsv}=await vite.ssrLoadModule('/src/importer.ts');
  assert.equal((await importInventory(await zipFile([['inventory.csv',csv]]))).devices[0].deviceName,'LAB-1');
  await assert.rejects(importInventory(file('not a zip','invalid.zip')));
  await assert.rejects(importInventory(await zipFile([['readme.txt','no csv']])),/No CSV/);
  await assert.rejects(importInventory(await zipFile([['a.csv',csv],['b.csv',csv]])),/single inventory CSV/);
  await assert.rejects(importInventory(file('Device name,OS,__proto__\nLAB,Windows,x')),/Unsupported inventory column/);
  await assert.rejects(importInventory(file('Device name,OS\nLAB,'+'x'.repeat(IMPORT_LIMITS.cellChars+1))),/excessively long cell/);
  const columns=['Device name','OS',...Array.from({length:IMPORT_LIMITS.columns},(_,i)=>'Synthetic '+i)];
  await assert.rejects(importInventory(file(columns.join(',')+'\n'+columns.map(()=> 'x').join(','))),/column limit/);
  await assert.rejects(importInventory(file('Device name,OS\n'+'LAB,Windows\n'.repeat(IMPORT_LIMITS.rows+1))),/row or cell limit/);
  const oversized={name:'oversized.csv',size:IMPORT_LIMITS.fileBytes+1,text:()=>{throw new Error('must not read the file')}};
  await assert.rejects(importInventory(oversized),/64 MB size limit/);
  const archive=new JSZip();archive.file('bounded.csv','x'.repeat(65_536));
  const compressed=await JSZip.loadAsync(await archive.generateAsync({type:'uint8array',compression:'DEFLATE'}));
  await assert.rejects(readZipCsv(compressed.file('bounded.csv'),1024),/Extracted CSV exceeds/);
  const unicode='Device name,OS\nDÉMÖ-设备,Windows';
  assert.equal((await importInventory(await zipFile([['unicode.csv',unicode]]))).devices[0].deviceName,'DÉMÖ-设备');
}));

test('original export shape (7480 synthetic rows and 53 columns) remains supported',async()=>withVite(async vite=>{
  const {importInventory}=await vite.ssrLoadModule('/src/importer.ts');
  const columns=['Device name','Device ID','OS','Manufacturer','Model','Primary user UPN',...Array.from({length:47},(_,i)=>`Synthetic attribute ${i}`)];
  const data=Array.from({length:7480},(_,i)=>[`LAB-${i}`,`id-${i}`,'Windows','Dell','Latitude 7450',`lab-${i}@example.invalid`,...Array(47).fill('synthetic')].join(','));
  const result=await importInventory(await zipFile([['inventory.csv',[columns.join(','),...data].join('\n')]]));
  assert.equal(result.devices.length,7480);
  assert.equal(result.columns.length,53);
  assert.equal(result.devices.at(-1).deviceName,'LAB-7479');
}));

test('CSV escaping and generated HTML do not interpret untrusted values as markup',async()=>withVite(async vite=>{
  const {csvCell}=await vite.ssrLoadModule('/src/csvExport.ts');
  for(const s of ['=1+1','+1','-1','@SUM(1,2)','  =1','\tplain','\rplain','\nplain','＝1','＋1','－1','＠1'])assert.ok(csvCell(s).startsWith('"\''),s);
  assert.equal(csvCell('text,"sample"'),'"text,""sample"""');
  const {reportMarkup}=await vite.ssrLoadModule('/src/ReportsPage.tsx');
  const marker='<img src=x onerror="window.__auditExecuted=true">';
  const markup=reportMarkup([{id:'security',title:marker,narrative:marker,action:marker,measures:[{label:marker,value:marker,detail:marker}]}],marker,marker,false,1);
  assert.ok(!markup.includes('<img')&&markup.includes('&lt;img'));
  const {importInventory}=await vite.ssrLoadModule('/src/importer.ts');
  const {default: App}=await vite.ssrLoadModule('/src/AppV2.tsx');
  const {categoryColor}=await vite.ssrLoadModule('/src/DashboardPresentation.tsx');
  const {devices}=await importInventory(file('Device name,OS,Manufacturer\nLAB,Windows,constructor'));
  assert.equal(typeof devices[0].manufacturer,'string');
  assert.match(categoryColor('constructor',0),/^#/);
  assert.ok(renderToStaticMarkup(createElement(App)).includes('Intune'));
}));
