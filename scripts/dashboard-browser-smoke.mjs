import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const url='http://127.0.0.1:4173';
const server=spawn('npm',['run','preview','--','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
try {
  for(let i=0;;i++){
    try { if((await fetch(url)).ok)break } catch {}
    if(i===99)throw new Error('Preview server did not start');
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(45000);
  const errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error)});
  await page.goto(url);
  await page.getByRole('button',{name:'Explore demo inventory',exact:true}).click();
  const iphone=page.locator('.appleFamilyVersionCard').filter({has:page.getByRole('heading',{name:'iPhone versions',exact:true})});
  const ipad=page.locator('.appleFamilyVersionCard').filter({has:page.getByRole('heading',{name:'iPad versions',exact:true})});
  await iphone.waitFor();
  assert.equal(await iphone.locator('.distributionAction').count(),5);
  assert.equal(await ipad.locator('.distributionAction').count(),5);
  const audit=await page.locator('.inventoryDashboard').evaluate(root=>{
    const cards=[...root.querySelectorAll('.standardInsightCard')];
    return {missingIcons:cards.filter(c=>!c.querySelector('.unifiedCardIcon svg')||getComputedStyle(c.querySelector('.unifiedCardIcon svg')).display==='none').length,tooMany:cards.filter(c=>[...c.querySelectorAll('.distributionList,.healthStatusRows,.windowsLifecycleRows,.platformSignalList')].some(l=>l.children.length>5)).length,donuts:cards.filter(c=>c.querySelector('.donut,.healthStatusDonut')).length};
  });
  assert.deepEqual(audit,{missingIcons:0,tooMany:0,donuts:5});
  const expand=iphone.locator('.unifiedExpandToggle');
  await expand.click();
  await page.waitForFunction(()=>document.querySelector('.appleFamilyVersionCard .distributionList')?.children.length===7);
  assert.equal(await expand.getAttribute('aria-expanded'),'true');
  await expand.click();
  await page.waitForFunction(()=>document.querySelector('.appleFamilyVersionCard .distributionList')?.children.length===5);
  assert.equal(await expand.getAttribute('aria-expanded'),'false');
  await page.locator('.platformCategory-applemobile .osVersionSortGlobal select').selectOption('devices');
  await page.waitForFunction(()=>document.querySelector('.appleFamilyVersionCard .distributionAction .truncate')?.textContent==='iOS 27.2');
  assert.equal(await ipad.locator('.distributionAction .truncate').first().textContent(),'iPadOS 27.2');
  assert.equal(await ipad.locator('.distributionAction strong').first().textContent(),'448');
  const lifecycle=page.locator('.windowsLifecycleCard');
  assert.equal(await lifecycle.locator('.windowsLifecycleRow').count(),5);
  await lifecycle.locator('.unifiedExpandToggle').click();
  await page.waitForFunction(()=>document.querySelectorAll('.windowsLifecycleRow').length===9);
  // Mobile reflow preserves the visible rows and no card overflows its own width.
  await page.setViewportSize({width:390,height:844});
  const overflow=await page.locator('.standardInsightCard').evaluateAll(cards=>cards.filter(c=>c.scrollWidth>c.clientWidth+2).map(c=>c.querySelector('h2')?.textContent));
  assert.deepEqual(overflow,[]);
  await page.setViewportSize({width:1440,height:1000});
  await ipad.getByRole('button',{name:/iPadOS 27\.2 448/}).click();
  await page.getByText('448 matching devices in scope',{exact:false}).waitFor();
  assert.ok(await page.getByText('iPad · iPadOS 27.2',{exact:true}).isVisible());
  assert.deepEqual(errors,[]);
  console.log('Dashboard browser checks: chart types, icons, five-row limits, expand/collapse, sort, mobile reflow and exact drill-through passed.');
} finally {
  await browser?.close();
  server.kill();
}
