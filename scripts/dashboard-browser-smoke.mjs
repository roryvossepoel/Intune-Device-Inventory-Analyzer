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
  const fleetCard=name=>page.locator('.standardInsightCard').filter({has:page.getByRole('heading',{name,exact:true})});
  const manufacturerCard=fleetCard('Manufacturers'),modelsCard=fleetCard('Models'),deviceTypeCard=fleetCard('Device types');
  const identityRows=card=>card.locator('.distributionLabelWithIcon').evaluateAll(labels=>labels.map(label=>{
    const rect=label.querySelector('svg').getBoundingClientRect();
    return {name:label.textContent,icon:label.getAttribute('data-row-icon'),title:label.getAttribute('title'),width:rect.width,height:rect.height};
  }));
  const manufacturerRows=await identityRows(manufacturerCard),modelRows=await identityRows(modelsCard);
  assert.equal(manufacturerRows.length,5);
  assert.deepEqual(manufacturerRows.map(r=>r.icon),['brand-apple','brand-dell','brand-lenovo','brand-microsoft','brand-hp']);
  assert.deepEqual(modelRows.map(r=>r.icon),['laptop','laptop','laptop','phone','phone']);
  assert.ok(modelRows.every(r=>r.title.startsWith(r.name+' · ')));
  assert.ok(manufacturerRows.every(r=>r.width===48&&r.height===18));
  assert.ok(modelRows.every(r=>r.width===18&&r.height===18));
  for(const [card,total] of [[manufacturerCard,9],[modelsCard,38]]){
    await card.locator('.unifiedExpandToggle').click();
    assert.equal((await identityRows(card)).length,total);
    assert.ok((await identityRows(card)).every(r=>r.icon&&r.width===(card===manufacturerCard?48:18)&&r.height===18));
    await card.locator('.unifiedExpandToggle').click();
    assert.equal((await identityRows(card)).length,5);
  }
  const makerLabels=manufacturerCard.locator('.distributionLabelWithIcon');
  const makerGeometry=()=>makerLabels.evaluateAll(labels=>labels.map(label=>{
    const svg=label.querySelector('svg'),name=label.querySelector('span'),r=svg.getBoundingClientRect(),t=name.getBoundingClientRect();
    return {box:svg.getAttribute('viewBox'),color:getComputedStyle(svg).color,aspect:svg.getAttribute('preserveAspectRatio'),width:r.width,height:r.height,offset:t.left-r.left,centered:Math.abs(r.top+r.height/2-t.top-t.height/2)<1.5};
  }));
  for(const viewportWidth of [1920,1280,390,1440]){
    await page.setViewportSize({width:viewportWidth,height:1000});
    const marks=await makerGeometry();
    assert.equal(marks[2].box,'0 7.5 24 9');
    assert.ok(marks.every(m=>m.color==='rgb(82, 107, 133)'&&m.width===48&&m.height===18&&m.aspect==='xMidYMid meet'&&m.offset===56&&m.centered));
    assert.ok(await manufacturerCard.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  }
  await manufacturerCard.locator('.unifiedExpandToggle').click();
  const samsung=manufacturerCard.locator('[data-row-icon="brand-samsung"] svg');
  assert.equal(await samsung.getAttribute('viewBox'),'0 9.5 24 5');
  await manufacturerCard.locator('.unifiedExpandToggle').click();
  const fleetHeights=card=>card.locator('.distributionAction').evaluateAll(rows=>rows.map(r=>Math.round(r.getBoundingClientRect().height)));
  assert.deepEqual(await fleetHeights(manufacturerCard),await fleetHeights(deviceTypeCard));
  assert.deepEqual(await fleetHeights(modelsCard),await fleetHeights(deviceTypeCard));

  const primary=page.locator('.usersPrimaryCoverageCard'),density=page.locator('.usersDensityCard'),ownership=page.locator('.usersOwnershipCard'),windowsOwner=page.locator('.windowsOwnershipCard');
  for(const [card,icons] of [[primary,['user','user-unassigned']],[density,['desktop','devices']],[ownership,['ownership','user-personal']],[windowsOwner,['ownership','user-personal']]]){
    const rows=await identityRows(card);
    assert.deepEqual(rows.map(r=>r.icon),icons);
    assert.ok(rows.every(r=>r.width===18&&r.height===18));
  }
  assert.equal(await primary.locator('.distributionDot').count(),2);
  assert.equal(await ownership.locator('.distributionDot').count(),2);
  assert.equal(await density.locator('.distributionDot').count(),0);
  assert.equal(await windowsOwner.locator('.distributionDot').count(),0);

  const osCard=name=>page.locator('.standardInsightCard').filter({has:page.getByRole('heading',{name,exact:true})});
  const breakdown=osCard('OS breakdown'),fragmentation=osCard('Version fragmentation');
  const osGlyphs=card=>card.locator('.distributionLabelWithIcon').evaluateAll(labels=>labels.map(label=>{
    const svg=label.querySelector('svg'),r=svg.getBoundingClientRect(),lr=label.getBoundingClientRect();
    return {text:label.textContent,svg:svg.outerHTML,width:r.width,height:r.height,centered:Math.abs(r.top+r.height/2-lr.top-lr.height/2)<1.5};
  }));
  const breakdownGlyphs=await osGlyphs(breakdown);
  const fragmentationGlyphs=await osGlyphs(fragmentation);
  assert.deepEqual(fragmentationGlyphs,breakdownGlyphs);
  assert.equal(fragmentationGlyphs.length,5);
  assert.ok(fragmentationGlyphs.every(g=>g.width===18&&g.height===18&&g.centered));
  assert.equal(await fragmentation.locator('.distributionDot,.donut').count(),0);
  assert.deepEqual(await fragmentation.locator('.platformSignalList strong').allTextContents(),['37','3','7','6','6']);
  assert.deepEqual(await fragmentation.locator('.platformSignalList>div').evaluateAll(rows=>rows.map(r=>Math.round(r.getBoundingClientRect().height))),await breakdown.locator('.unifiedLegend>div').evaluateAll(rows=>rows.map(r=>Math.round(r.getBoundingClientRect().height))));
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
