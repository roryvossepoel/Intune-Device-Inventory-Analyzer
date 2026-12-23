import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import JSZip from 'jszip';
import Papa from 'papaparse';

// Synthetic inventory only; never supply a customer export to this test.
const url=process.env.SECURITY_PREVIEW_URL||'http://127.0.0.1:4174';
const origin=new URL(url).origin;
const server=process.env.SECURITY_PREVIEW_URL?null:spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4174','--strictPort'],{stdio:'inherit'});
let browser;
try {
  if(server){for(let i=0;;i++){try{if((await fetch(url)).ok)break}catch{}if(i===99)throw new Error('Preview did not start');await new Promise(r=>setTimeout(r,200))}}
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000}});
  const requests=[],external=[],errors=[];
  await context.route('**/*',async route=>{
    const requestUrl=route.request().url();
    if(/^https?:/.test(requestUrl)&&new URL(requestUrl).origin!==origin){external.push(requestUrl);await route.abort();return}
    await route.continue();
  });
  context.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url())});
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    window.__auditExecuted=false;
    window.__auditCsp=[];
    document.addEventListener('securitypolicyviolation',event=>window.__auditCsp.push(event.violatedDirective));
  });
  await page.goto(url,{waitUntil:'networkidle'});
  const csp=await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  assert.match(csp,/connect-src 'none'/);
  assert.match(csp,/script-src 'self'/);
  assert.ok(!csp.includes("'unsafe-eval'"));
  assert.equal(await page.locator('meta[name=referrer]').getAttribute('content'),'no-referrer');
  const initialRequests=requests.length;
  const marker='<img src=x onerror="window.__auditExecuted=true">';
  const unique='SYNTHETIC-PRIVATE-9d8e';
  const csv=Papa.unparse([
    ['Device name','Device ID','OS','Manufacturer','Model','Primary user UPN','ProcessorArchitecture','Compliance'],
    [marker,'synthetic-1','Windows','constructor',marker,unique+'@example.invalid',marker,'Compliant'],
    ['=1+1','synthetic-2','Windows','Dell','Latitude 7450','lab@example.invalid','x64','Compliant'],
    ['＝1','synthetic-3','Windows','Dell','Latitude 7450','lab@example.invalid','x64','Compliant'],
  ]);
  const zip=new JSZip();zip.file('inventory.csv',csv);
  const buffer=await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
  // Every entry point must open the privacy dialog, not the native picker.
  const start=page.getByRole('button',{name:'Open Intune export',exact:true});
  let chooserOpened=false;page.on('filechooser',()=>{chooserOpened=true});
  await start.click();
  const picker=page.getByRole('dialog',{name:'Open Intune export'});
  await picker.waitFor();
  assert.ok(await picker.getByText('Private by design',{exact:true}).isVisible());
  assert.equal(chooserOpened,false);
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?680:1000});
    const fit=await picker.evaluate(node=>({overflow:node.scrollWidth>node.clientWidth+2,panel:node.querySelector('.importProgressPanel').getBoundingClientRect().width,viewport:innerWidth}));
    assert.ok(!fit.overflow&&fit.panel<=fit.viewport,'Import dialog fits the viewport');
  }
  await page.keyboard.press('Escape');
  await picker.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.querySelector('.homeActions .primary')===document.activeElement);
  assert.equal(await start.evaluate(el=>document.activeElement===el),true,'Escape restores focus');
  await page.setViewportSize({width:1440,height:1000});
  await start.click();
  await picker.waitFor();
  const makeDrop=async files=>{const transfer=await page.evaluateHandle(files=>{const dt=new DataTransfer();for(const f of files)dt.items.add(new File([new Uint8Array(f.bytes)],f.name,{type:f.type}));return dt},files);await picker.locator('.inventoryDropZone').dispatchEvent('drop',{dataTransfer:transfer});await transfer.dispose()};
  await makeDrop([{name:'not-inventory.txt',type:'text/plain',bytes:[1]}]);
  assert.ok(await picker.getByRole('alert').getByText('Choose a CSV or ZIP file exported from Intune.').isVisible());
  await makeDrop([{name:'one.csv',type:'text/csv',bytes:[1]},{name:'two.csv',type:'text/csv',bytes:[1]}]);
  assert.ok(await picker.getByRole('alert').getByText('Choose one Intune inventory CSV or ZIP file.').isVisible());
  await makeDrop([{name:'security-synthetic.zip',type:'application/zip',bytes:[...buffer]}]);
  await page.locator('.inventorySession').getByText('security-synthetic.zip',{exact:true}).waitFor();
  const ready=page.getByRole('dialog',{name:'Inventory ready'});
  await ready.getByRole('button',{name:'Open dashboard',exact:true}).click();
  await page.locator('.importProgressBackdrop').waitFor({state:'hidden'});
  const importedSession=await page.locator('.inventorySessionIdentity').textContent();
  await page.locator('.mainNav').getByRole('button',{name:'FAQ',exact:true}).click();
  assert.ok(await page.getByRole('heading',{name:'Frequently asked questions',exact:true}).isVisible());
  assert.equal(await page.locator('.inventorySession').count(),0,'FAQ does not show imported inventory metadata');
  await page.locator('.mainNav').getByRole('button',{name:'Device Explorer',exact:true}).click();
  await page.locator('.smartTable tbody .deviceNameText strong').filter({hasText:marker}).waitFor();
  assert.equal(await page.locator('.inventorySessionIdentity').textContent(),importedSession,'FAQ preserves the imported local inventory');
  assert.equal(await page.locator('img[onerror]').count(),0,'Imported markup must remain text');
  await page.locator('.smartTable tbody .deviceNameText strong').filter({hasText:marker}).click();
  await page.getByRole('dialog',{name:marker}).waitFor();
  assert.ok((await page.getByRole('dialog',{name:marker}).innerText()).includes(marker));
  await page.getByRole('button',{name:'Back'}).click();
  const csvDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export CSV',exact:true}).click();
  const csvContents=await readFile(await (await csvDownload).path(),'utf8');
  const parsed=Papa.parse(csvContents,{header:true,skipEmptyLines:true});
  assert.ok(parsed.data.some(row=>Object.values(row).includes("'=1+1")));
  assert.ok(parsed.data.some(row=>Object.values(row).includes("'＝1")));
  await page.locator('.mainNav').getByRole('button',{name:'Reports',exact:true}).click();
  const htmlDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download HTML',exact:true}).click();
  const html=await readFile(await (await htmlDownload).path(),'utf8');
  assert.ok(!html.includes(unique)&&!html.includes(marker)&&!html.includes('synthetic-1'));
  assert.match(html,/Content-Security-Policy/);
  assert.ok(!html.includes('<script'));
  // Imported inventory is retained in runtime memory across views, not storage.
  const before=await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,indexed:(await indexedDB.databases()).length,caches:(await caches.keys()).length,cookie:document.cookie,executed:window.__auditExecuted,violations:window.__auditCsp}));
  assert.deepEqual(before,{local:0,session:0,indexed:0,caches:0,cookie:'',executed:false,violations:[]});
  assert.equal(requests.length,initialRequests,`Unexpected network activity after import: ${requests.slice(initialRequests).join(', ')}`);
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  await page.locator('.inventorySession').getByRole('button',{name:'Clear inventory',exact:true}).click();
  await page.getByRole('dialog',{name:'Clear inventory?'}).getByRole('button',{name:'Clear inventory',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Resume inventory',exact:true}).count(),0);
  assert.equal(await page.locator('.inventorySession').count(),0);
  assert.equal(requests.length,initialRequests,'Clearing inventory performs no network request');
  // Deliberate, harmless same-origin fetch: CSP must block the connection.
  const blocked=await page.evaluate(async()=>{try{await fetch('/security-csp-probe');return false}catch{return true}});
  assert.equal(blocked,true);
  await page.waitForFunction(()=>window.__auditCsp.includes('connect-src'));
  await page.evaluate(()=>{const script=document.createElement('script');script.textContent='window.__auditExecuted=true';document.head.append(script);script.remove()});
  await page.waitForFunction(()=>window.__auditCsp.some(value=>value.startsWith('script-src')));
  assert.equal(await page.evaluate(()=>window.__auditExecuted),false);
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.getByRole('button',{name:'Resume inventory',exact:true}).count(),0);
  assert.equal(await page.locator('.inventorySession').count(),0);
  await context.close();
  console.log('Security browser checks passed: ZIP import, text rendering, CSV and HTML download, no requests or persistent browser storage, enforced CSP, reload clears inventory.');
} finally {await browser?.close();if(server&&server.exitCode===null&&server.signalCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill()})}
