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
  const kpis=page.locator('.healthKpis>.healthKpi');
  const kpiStyle=()=>kpis.evaluateAll(cards=>cards.map(card=>{
    const icon=card.querySelector('.healthIcon');
    const cardRect=card.getBoundingClientRect(),iconRect=icon.getBoundingClientRect();
    const cardStyle=getComputedStyle(card),iconStyle=getComputedStyle(icon);
    return {tone:card.className.split(' ').at(-1),centered:Math.abs((cardRect.top+cardRect.height/2)-(iconRect.top+iconRect.height/2))<1.5,border:cardStyle.borderTopColor,iconColor:iconStyle.color,iconBg:iconStyle.backgroundImage,overflow:card.scrollWidth>card.clientWidth+2};
  }));
  const assertKpiGeometry=styles=>{assert.equal(styles.length,4);assert.ok(styles.every(s=>s.centered&&!s.overflow&&s.iconBg.startsWith('linear-gradient')))};
  const normalKpis=await kpiStyle();
  assertKpiGeometry(normalKpis);
  assert.deepEqual(normalKpis.map(s=>s.tone),['blue','warn','warn','warn']);
  assert.notEqual(normalKpis[0].border,normalKpis[1].border);
  const scopeActivity=page.getByRole('combobox',{name:'Activity',exact:true});
  await scopeActivity.selectOption('active');
  await page.waitForFunction(()=>document.querySelector('.healthKpis>.healthKpi:last-child')?.classList.contains('good'));
  const activeKpis=await kpiStyle();
  assertKpiGeometry(activeKpis);
  assert.notEqual(activeKpis[3].border,normalKpis[3].border);
  assert.notEqual(activeKpis[3].iconColor,normalKpis[3].iconColor);
  assert.notEqual(activeKpis[3].iconBg,normalKpis[3].iconBg);
  assert.equal(activeKpis[0].border,normalKpis[0].border);
  await scopeActivity.selectOption('unknown');
  await page.waitForFunction(()=>document.querySelector('.healthKpis>.healthKpi:last-child')?.classList.contains('neutral'));
  const unknownKpis=await kpiStyle();
  assertKpiGeometry(unknownKpis);
  assert.notEqual(unknownKpis[3].border,activeKpis[3].border);
  assert.notEqual(unknownKpis[3].iconBg,activeKpis[3].iconBg);
  await scopeActivity.selectOption('all');
  await iphone.waitFor();
  await page.waitForFunction(()=>document.querySelector('.healthKpis>.healthKpi:last-child')?.classList.contains('warn'));
  for(const width of [1920,1280,390,1440]){
    await page.setViewportSize({width,height:1000});
    assertKpiGeometry(await kpiStyle());
  }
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
