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
  const headers=lifecycle.locator('.lifecycleSortHeader');
  assert.equal(await headers.count(),6);
  assert.ok(await headers.nth(3).getAttribute('aria-pressed')==='true');
  const deviceHeader=headers.nth(2);
  assert.equal(await deviceHeader.evaluate(e=>getComputedStyle(e).textAlign),'left');
  assert.equal(await lifecycle.locator('.lifecycleDevices').first().evaluate(e=>getComputedStyle(e).textAlign),'left');
  assert.ok(await deviceHeader.evaluate(e=>Math.abs(e.getBoundingClientRect().left-e.closest('.windowsLifecycleList').querySelector('.lifecycleDevices').getBoundingClientRect().left)<2));
  await deviceHeader.hover();
  assert.equal(await deviceHeader.evaluate(e=>getComputedStyle(e).textDecorationLine),'none');
  const counts=()=>lifecycle.locator('.lifecycleCount').evaluateAll(elements=>elements.map(e=>Number(e.textContent.replace(/[^0-9]/g,''))));
  await deviceHeader.click();
  assert.equal(await deviceHeader.getAttribute('aria-pressed'),'true');
  const descending=await counts();
  assert.equal(descending.length,5);
  assert.deepEqual(descending,[...descending].sort((a,b)=>b-a));
  await lifecycle.locator('.unifiedExpandToggle').click();
  await page.waitForFunction(()=>document.querySelectorAll('.windowsLifecycleRow').length===9);
  const expanded=await counts();
  assert.deepEqual(expanded,[...expanded].sort((a,b)=>b-a));
  assert.deepEqual(expanded.slice(0,5),descending);
  await deviceHeader.click();
  const ascending=await counts();
  assert.deepEqual(ascending,[...expanded].reverse());
  await lifecycle.locator('.unifiedExpandToggle').click();
  assert.deepEqual(await counts(),ascending.slice(0,5));
  await headers.nth(3).click();
  await lifecycle.locator('.unifiedExpandToggle').click();
  await page.waitForFunction(()=>document.querySelectorAll('.windowsLifecycleRow').length===9);
  // Mobile reflow preserves the visible rows and no card overflows its own width.
  await page.setViewportSize({width:390,height:844});
  const mobileSort=lifecycle.locator('.windowsLifecycleMobileSort');
  assert.ok(await mobileSort.isVisible());
  assert.ok(!await headers.first().isVisible());
  await mobileSort.locator('select').selectOption('devices');
  assert.deepEqual(await counts(),expanded);
  await mobileSort.locator('button').click();
  assert.deepEqual(await counts(),ascending);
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
