import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const url='http://127.0.0.1:4173';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
try {
  for(let i=0;;i++){
    try { if((await fetch(url)).ok)break } catch {}
    if(i===99)throw new Error('Preview server did not start');
    await new Promise(resolve=>setTimeout(resolve,200));
  }
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
  const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  page.setDefaultTimeout(45000);
  const errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.error(error)});
  await page.goto(url);
  const hero=page.locator('.productHomeV3 .homeHero');
  await hero.waitFor();
  assert.match(await hero.locator('h1').innerText(),/Your Intune inventory\.\s*From data\s+to decisions\./);
  assert.equal(await hero.locator('.homeMetric').count(),2);
  assert.equal(await hero.locator('.homeDonut').count(),1);
  assert.equal(await hero.locator('.homeLegendRow').count(),3);
  assert.ok(await hero.locator('.homeBar').count()<=3);
  const countText=value=>Number(value.replace(/[^0-9]/g,''));
  const managedText=await hero.locator('.homeMetric strong').first().innerText();
  const displayedTotal=countText(managedText);
  assert.equal(managedText,displayedTotal.toLocaleString('en-US'));
  assert.equal(await hero.locator('.homeMeta').count(),0,'Remove redundant hero metadata row');
  assert.deepEqual(await hero.locator('.homeActions button').allTextContents(),['Open Intune export','Explore demo inventory']);
  assert.equal(await hero.locator('.homeActions button svg').count(),0,'Homepage primary actions use centered text without icons');
  assert.equal(await hero.locator('.homeEyebrow').textContent(),'From Intune inventory to insight');
  assert.equal(await hero.locator('.homeEyebrow i').getAttribute('aria-hidden'),'true');
  assert.match(await hero.locator('.homeHeroCopy>p').innerText(),/Your inventory stays in your browser\. No device or user data is uploaded\./);
  assert.equal(await hero.locator('.homeHeroCopy>p strong').count(),0,'Privacy is in calm, regular-weight intro copy');
  assert.deepEqual(await hero.locator('.homeHeroCopy>p').evaluate(p=>({weight:getComputedStyle(p).fontWeight,color:getComputedStyle(p).color})),{weight:'400',color:'rgb(82, 107, 133)'});
  const encryptedCounts=(await hero.locator('.homeLegendRow strong').allTextContents()).map(countText);
  assert.equal(encryptedCounts.reduce((sum,n)=>sum+n,0),displayedTotal,'Encryption rows partition the illustrated demo inventory');
  assert.equal(await hero.locator('.homeDonut strong').innerText(),(encryptedCounts[0]/displayedTotal*100).toFixed(1)+'%');
  const features=page.locator('.homeFeatureSection');
  assert.equal(await features.getByRole('heading',{level:2}).innerText(),'One inventory. Three perspectives.');
  assert.deepEqual(await features.locator('h3').allTextContents(),['Dashboard','Device Explorer','Reports']);
  assert.deepEqual(await features.locator('button').allTextContents(),['Explore dashboard','Explore devices','Explore reports']);
  assert.equal(await features.locator('ul').count(),0,'Use concise descriptions without duplicate bullet lists');
  const workflow=page.locator('.homeWorkflowSection');
  assert.equal(await workflow.getByRole('heading',{level:2}).innerText(),'From export to insight.');
  assert.deepEqual(await workflow.locator('ol>li h3').allTextContents(),['Export','Open locally','Explore','Report']);
  assert.equal(await workflow.locator('button').count(),0,'Workflow describes steps without duplicate actions');
  const deviceStory=page.locator('.homeReportSection');
  assert.equal(await deviceStory.getByRole('heading',{level:2}).innerText(),'A report worth sharing.');
  assert.equal(await deviceStory.locator('.homeReportBenefits li').count(),3);
  assert.equal(await deviceStory.getByRole('heading',{name:'Endpoint Inventory Assessment'}).count(),1);
  const previewCounts=await deviceStory.locator('.homeReportPriorities>div strong').allTextContents();
  assert.ok(previewCounts.every(count=>Number(count.replace(/[^0-9]/g,''))>0));
  const footer=page.locator('.productFooter');
  assert.deepEqual(await footer.locator('h3').allTextContents(),['Explore','Project','Private by design']);
  assert.deepEqual(await footer.locator('.productFooterGrid button').allTextContents(),['Dashboard','Device Explorer','Reports','FAQ']);
  for(const width of [1920,1440,1280,1024,1021,1020,961,390,320]){
    await page.setViewportSize({width,height:960});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const layout=await hero.evaluate(root=>{
      const rect=selector=>root.querySelector(selector).getBoundingClientRect();
      const head=root.querySelector('h1'),highlight=root.querySelector('h1 em');
      const items=[...root.querySelectorAll('.homeMetric,.homeChart,.homeLegendRow,.homeBar,.homeAction,.homeEyebrow')];
      const nav=document.querySelector('.mainNav'),utility=document.querySelector('.idaHeaderUtilities'),bar=document.querySelector('.topbarInner');
      const navRect=nav.getBoundingClientRect(),barRect=bar.getBoundingClientRect(),brand=bar.querySelector('.brand'),brandRect=brand.getBoundingClientRect(),wordmark=brand.querySelector('span:last-child').getBoundingClientRect(),utilRect=utility.getBoundingClientRect(),header=bar.closest('.topbar').getBoundingClientRect();
      const rectFrom=el=>el.getBoundingClientRect().width;
      const centerY=r=>r.top+r.height/2;
      const share=utility.querySelector('.idaShareToggle'),shareIcon=share.querySelector('svg');
      const menuToggle=bar.querySelector('.idaMobileMenuToggle');
      const headerStyle=getComputedStyle(bar.closest('.topbar'));
      const headerCenter=(header.top+header.bottom-parseFloat(headerStyle.borderBottomWidth))/2;
      const navCenters=[...nav.querySelectorAll('button')].map(button=>centerY(button.getBoundingClientRect()));
      const brandLabel=brand.querySelector('strong');
      return {pageWidth:innerWidth,copyRight:rect('.homeHeroCopy').right,copyBottom:rect('.homeHeroCopy').bottom,previewLeft:rect('.homePreview').left,previewTop:rect('.homePreview').top,previewRight:Math.max(rect('.homePreview').right,rect('.homeEncryption').right),headingLines:Math.round(head.getBoundingClientRect().height/parseFloat(getComputedStyle(head).lineHeight)),metrics:getComputedStyle(root.querySelector('.homeMetrics')).gridTemplateColumns.split(' ').length,charts:getComputedStyle(root.querySelector('.homeChartGrid')).gridTemplateColumns.split(' ').length,weight:getComputedStyle(head).fontWeight,gradient:getComputedStyle(highlight).backgroundImage,gradientWidth:highlight.getBoundingClientRect().width,copyWidth:rect('.homeHeroCopy').width,eyebrowSize:parseFloat(getComputedStyle(root.querySelector('.homeEyebrow')).fontSize),eyebrowPad:getComputedStyle(root.querySelector('.homeEyebrow')).padding,overflow:items.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className),pageOverflow:document.documentElement.scrollWidth>innerWidth+2,headingOverflow:head.scrollWidth>head.clientWidth+2,navCenter:Math.abs((navRect.left+navRect.right)/2-(barRect.left+barRect.right)/2),navHeight:nav.querySelector('button').getBoundingClientRect().height,utilitiesOnRight:utilRect.left>=navRect.right,brandRight:brandRect.right,navLeft:navRect.left,brandClear:brandRect.right<=navRect.left+1,brandVisible:wordmark.width>0&&wordmark.height>0,brandFont:parseFloat(getComputedStyle(brandLabel).fontSize),logoSize:rectFrom(brand.querySelector('.brandMark')),headerHeight:header.height,navFont:parseFloat(getComputedStyle(nav.querySelector('button')).fontSize),navGap:parseFloat(getComputedStyle(nav).gap),utilHeight:utilRect.height,shareWidth:share.getBoundingClientRect().width,iconWidth:shareIcon.getBoundingClientRect().width,accentOutsideLayout:parseFloat(headerStyle.borderTopWidth)===0&&headerStyle.backgroundSize.includes('100% 3px'),innerCenterOffset:Math.abs(centerY(barRect)-headerCenter),navCenterOffset:Math.max(...navCenters.map(center=>Math.abs(center-headerCenter))),mobileCenterOffset:Math.abs(centerY(menuToggle.getBoundingClientRect())-headerCenter),centerSpread:Math.max(centerY(brandRect),centerY(wordmark),centerY(navRect),centerY(utilRect))-Math.min(centerY(brandRect),centerY(wordmark),centerY(navRect),centerY(utilRect)),mobileNav:getComputedStyle(menuToggle).display!=='none'&&menuToggle.getBoundingClientRect().width>0,brandClipped:brandLabel.scrollWidth>brandLabel.clientWidth+2};
    });
    assert.equal(layout.weight,'800');
    assert.match(layout.gradient,/linear-gradient\(145deg/);
    assert.ok(layout.eyebrowSize>=14&&layout.eyebrowPad==='5px 12px'&&layout.gradientWidth<=layout.copyWidth+1,'Readable eyebrow and bounded gradient');
    assert.ok(!layout.pageOverflow&&!layout.headingOverflow&&!layout.overflow.length&&layout.previewRight<=width+2,'Hero responsive overflow at '+width+': '+JSON.stringify(layout));
    if(width>=1280){
      assert.ok(layout.copyRight<=layout.previewLeft+1,'Hero remains a two-column layout');
      assert.equal(layout.metrics,2,'Two compact borderless headline metrics');
      assert.equal(layout.charts,2,'Donut and versions beside each other');
      assert.equal(layout.headingLines,3,'Three-line desktop title at '+width+': '+JSON.stringify(layout));
      assert.ok(layout.navCenter<2&&layout.utilitiesOnRight&&layout.navHeight===44,'Centered navigation with utilities to the right: '+JSON.stringify(layout));
    }else if(width<=1024)assert.ok(layout.copyBottom<=layout.previewTop+1,'Hero stacks at smaller widths');
    assert.ok(layout.accentOutsideLayout&&layout.innerCenterOffset<=.5,'Decorative blue stripe does not alter header geometry: '+JSON.stringify(layout));
    if(width>=1021){
      assert.ok(layout.navCenterOffset<=.5,'All desktop navigation buttons share the header center: '+JSON.stringify(layout));
      assert.ok(layout.brandVisible&&layout.brandClear&&layout.utilitiesOnRight&&!layout.mobileNav&&!layout.brandClipped,'Brand/nav/utilities fit: '+JSON.stringify(layout));
      assert.ok(layout.headerHeight===82&&layout.logoSize===35&&layout.navHeight===44&&layout.utilHeight===48&&layout.shareWidth===40&&layout.iconWidth===20&&layout.centerSpread<1.5,'Matched header geometry: '+JSON.stringify(layout));
      assert.ok(layout.brandFont>=17&&layout.navFont>=15.5);
      if(width>=1280)assert.ok(layout.brandFont>=19&&layout.navGap>=18&&layout.navFont>=16.3,'Full desktop header typography');
    }else{
      assert.ok(layout.brandVisible&&layout.mobileNav&&!layout.brandClipped&&layout.headerHeight===72&&layout.mobileCenterOffset<=.5,'Mobile header is readable: '+JSON.stringify(layout));
    }
    if(width<=390){assert.equal(layout.metrics,2);assert.equal(layout.charts,1);}
    const featureLayout=await features.evaluate(section=>{
      const cards=[...section.querySelectorAll('.homeFeature')];
      const first=cards[0];
      const iconColors=cards.map(card=>getComputedStyle(card.querySelector('.homeFeatureIcon')).color);
      const positions=cards.map(card=>({top:card.getBoundingClientRect().top,bottom:card.getBoundingClientRect().bottom,action:card.querySelector('.homeFeatureFooter').getBoundingClientRect().top}));
      const hero=section.previousElementSibling;
      const preview=hero.querySelector('.homeEncryption').getBoundingClientRect();
      const sectionRect=section.getBoundingClientRect();
      const heading=section.querySelector('h2'),headingRect=heading.getBoundingClientRect();
      const band=getComputedStyle(section,'::before');
      const heroBottom=Math.max(preview.bottom,hero.getBoundingClientRect().bottom);
      return {clearance:headingRect.top-heroBottom,heroBandGap:sectionRect.top-heroBottom,headingCenter:Math.abs((headingRect.left+headingRect.right)/2-(sectionRect.left+sectionRect.right)/2),headingAlign:getComputedStyle(heading).textAlign,background:band.backgroundImage,backgroundWidth:parseFloat(band.width),viewport:innerWidth,sectionGap:section.nextElementSibling.getBoundingClientRect().top-sectionRect.bottom,columns:getComputedStyle(section.querySelector('.homeFeatureGrid')).gridTemplateColumns.split(' ').length,colors:iconColors,positions,bodySize:parseFloat(getComputedStyle(first.querySelector('p')).fontSize),titleWeight:getComputedStyle(first.querySelector('h3')).fontWeight,overflow:cards.some(card=>card.scrollWidth>card.clientWidth+2)};
    });
    assert.ok(!featureLayout.overflow&&featureLayout.bodySize>=14&&featureLayout.titleWeight==='600','Readable, calm feature cards: '+JSON.stringify(featureLayout));
    assert.equal(new Set(featureLayout.colors).size,1,'Uniform feature icon palette');
    assert.ok(featureLayout.clearance>=(width<=600?60:width<=1000?80:100)&&featureLayout.heroBandGap>=30,'Generous space between hero and feature heading: '+JSON.stringify(featureLayout));
    assert.ok(featureLayout.headingAlign==='center'&&featureLayout.headingCenter<1.5,'Centered feature heading: '+JSON.stringify(featureLayout));
    assert.match(featureLayout.background,/linear-gradient.*rgb\(237, 243, 248\)/,'Subtle blue-gray feature band');
    assert.ok(Math.abs(featureLayout.backgroundWidth-featureLayout.viewport)<2&&Math.abs(featureLayout.sectionGap)<1.5,'Screen-wide feature band meets the dark workflow directly: '+JSON.stringify(featureLayout));
    if(width>850){
      assert.equal(featureLayout.columns,3);
      assert.ok(featureLayout.positions.every(p=>Math.abs(p.top-featureLayout.positions[0].top)<1&&Math.abs(p.bottom-featureLayout.positions[0].bottom)<1&&Math.abs(p.action-featureLayout.positions[0].action)<1),'Equal height cards and aligned actions');
    }else assert.equal(featureLayout.columns,1);
    const workflowLayout=await workflow.evaluate(section=>{
      const background=getComputedStyle(section,'::before');
      const cards=[...section.querySelectorAll('.homeStep')];
      const heading=section.querySelector('h2');
      return {color:background.backgroundImage,backgroundWidth:parseFloat(background.width),viewport:innerWidth,headingColor:getComputedStyle(heading).color,headingAlign:getComputedStyle(heading).textAlign,columns:getComputedStyle(section.querySelector('ol')).gridTemplateColumns.split(' ').length,padding:parseFloat(getComputedStyle(section).paddingTop),cardBackground:getComputedStyle(cards[0]).backgroundImage,overflow:cards.some(card=>card.scrollWidth>card.clientWidth+2),minText:Math.min(...cards.map(card=>parseFloat(getComputedStyle(card.querySelector('p')).fontSize)))};
    });
    assert.match(workflowLayout.color,/linear-gradient.*rgb\(16, 43, 80\)/,'Dark blue workflow band');
    assert.ok(Math.abs(workflowLayout.backgroundWidth-workflowLayout.viewport)<2&&workflowLayout.headingColor==='rgb(247, 251, 255)'&&workflowLayout.headingAlign==='center'&&!workflowLayout.overflow&&workflowLayout.minText>=14,'Full-width readable contrast section: '+JSON.stringify(workflowLayout));
    assert.match(workflowLayout.cardBackground,/rgb\(255, 255, 255\)/,'White workflow cards');
    assert.equal(workflowLayout.columns,width>1100?4:width>600?2:1);
    assert.ok(workflowLayout.padding>=(width<=600?42:54),'Generous inset in contrast band');
    const deviceLayout=await deviceStory.evaluate(section=>({columns:getComputedStyle(section).gridTemplateColumns.split(' ').length,overflow:[section,...section.querySelectorAll('.homeReportPreview,.homeReportPriorities,.homeReportBenefits')].some(el=>el.scrollWidth>el.clientWidth+2),minText:Math.min(...[...section.querySelectorAll('p,li,td,th,span,button')].map(el=>parseFloat(getComputedStyle(el).fontSize)))}));
    assert.equal(deviceLayout.columns,width>1000?2:1);
    assert.ok(!deviceLayout.overflow&&deviceLayout.minText>=14,'Readable demo report illustration: '+JSON.stringify(deviceLayout));
    const footerLayout=await footer.evaluate(root=>({columns:getComputedStyle(root.querySelector('.productFooterGrid')).gridTemplateColumns.split(' ').length,overflow:[root,...root.querySelectorAll('.productFooterGrid>section')].some(el=>el.scrollWidth>el.clientWidth+2),minText:Math.min(...[...root.querySelectorAll('strong,p,h3,a,button,.productFooterBottom span,.productFooterBottom b')].map(el=>parseFloat(getComputedStyle(el).fontSize)))}));
    assert.equal(footerLayout.columns,width>1000?4:width>600?2:1);
    assert.ok(!footerLayout.overflow&&footerLayout.minText>=14,'Readable responsive footer: '+JSON.stringify(footerLayout));

  }
  await page.setViewportSize({width:1440,height:1000});
  // Trigger and sample in one browser task so the test cannot miss a quick transition.
  const loadingSnapshot=await deviceStory.getByRole('button',{name:'Explore sample report',exact:true}).evaluate(button=>{
    button.click();
    return {
      status:document.querySelector('.inventoryViewLoadingStatus')?.textContent,
      busy:document.querySelector('main')?.getAttribute('aria-busy'),
      indicator:Boolean(document.querySelector('.inventoryViewLoadingSpinner')),
      animation:getComputedStyle(document.querySelector('.inventoryViewLoadingSpinner')).animationName,
    };
  });
  assert.deepEqual(loadingSnapshot,{status:'Loading Reports…',busy:'true',indicator:true,animation:'none'});
  await page.locator('.managementDocument').waitFor();
  await page.locator('.inventoryViewLoading').waitFor({state:'detached'});
  assert.equal(await page.locator('main[aria-busy=true]').count(),0);
  assert.equal(await page.locator('.mainNav button[aria-current="page"]').innerText(),'Reports');
  assert.equal(await page.locator('.managementDocument .managementHighlights>div').count(),4);
  assert.ok(await page.locator('.managementDocument').getByRole('heading',{name:'Priority findings'}).isVisible());
  await page.getByRole('combobox',{name:'Activity',exact:true}).selectOption('active');
  await page.locator('.topbar .brand').click();
  await hero.waitFor();
  assert.deepEqual(await hero.locator('.homeActions button').allTextContents(),['Open Intune export','Explore demo inventory'],'Demo data must not appear as a personal inventory');
  assert.equal(await hero.locator('.homeActions .primary').innerText(),'Open Intune export');
  assert.ok(await deviceStory.getByRole('button',{name:'Explore sample report',exact:true}).count());
  await hero.getByRole('button',{name:'Open Intune export',exact:true}).click();
  const demoPicker=page.getByRole('dialog',{name:'Open Intune export',exact:true});
  await demoPicker.waitFor();
  assert.equal(await demoPicker.locator('.inventoryReplaceNote').count(),0,'Opening the first real export is not a replacement');
  await demoPicker.getByRole('button',{name:'Close',exact:true}).click();
  await hero.getByRole('button',{name:'Explore demo inventory',exact:true}).click();
  await page.locator('.inventoryDashboard').waitFor();
  assert.equal(await page.locator('.inventorySession').getAttribute('data-mode'),'demo');
  assert.equal(await page.getByRole('combobox',{name:'Activity',exact:true}).inputValue(),'active','Homepage navigation preserves demo inventory and scope');
  await page.getByRole('combobox',{name:'Activity',exact:true}).selectOption('all');
  await page.getByRole('navigation',{name:'Dashboard sections'}).getByRole('link',{name:'Fleet & Hardware',exact:true}).click();
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'dashboard-fleet-hardware');
  assert.equal(await page.getByRole('navigation',{name:'Dashboard sections'}).getByRole('link',{name:'Fleet & Hardware',exact:true}).getAttribute('aria-current'),'location');
  const jumpGeometry=await page.evaluate(()=>{
    const context=document.querySelector('.dashboardContext');
    const nav=context.querySelector('.dashboardJumpNav');
    const section=document.getElementById('dashboard-fleet-hardware');
    const active=nav.querySelector('[aria-current="location"]');
    const actions=[...document.querySelectorAll('.inventorySessionActions button')].map(button=>{const style=getComputedStyle(button);return [style.backgroundColor,style.borderColor,style.color,style.minHeight]});
    return {pageSurface:getComputedStyle(document.querySelector('.app')).backgroundColor,contextSurface:getComputedStyle(context).backgroundColor,workspaceBackground:getComputedStyle(context.parentElement,'::after').content,workspaceOverlay:getComputedStyle(context.parentElement,'::before').content,contextBorder:getComputedStyle(context).borderBottomWidth,contextPadding:getComputedStyle(context).paddingTop,bleedInset:Number.parseFloat(getComputedStyle(context,'::before').left),fade:getComputedStyle(context,'::after').backgroundImage,fadeHeight:getComputedStyle(context,'::after').height,sectionBorder:getComputedStyle(section).borderTopWidth,paddingTop:getComputedStyle(nav).paddingTop,activeHeight:active.getBoundingClientRect().height,actions};
  });
  assert.equal(jumpGeometry.pageSurface,'rgb(238, 243, 248)','Calm continuous dashboard canvas');
  assert.equal(jumpGeometry.contextSurface,jumpGeometry.pageSurface,'Sticky context blends into the same page surface');
  assert.equal(jumpGeometry.workspaceBackground,'none','No separate gradient behind the dashboard controls');
  assert.equal(jumpGeometry.workspaceOverlay,'none','No decorative overlay producing a visible seam');
  assert.equal(jumpGeometry.contextBorder,'0px','No hard separator on the sticky dashboard context');
  assert.equal(jumpGeometry.contextPadding,'16px','Comfortable clearance below the main header');
  assert.ok(jumpGeometry.bleedInset<0,'Sticky surface extends into both viewport gutters');
  assert.match(jumpGeometry.fade,/linear-gradient/,'Bottom edge blends into scrolling content');
  assert.equal(jumpGeometry.fadeHeight,'18px');
  assert.equal(jumpGeometry.sectionBorder,'0px','No duplicate full-width separator above the selected category');
  assert.equal(jumpGeometry.paddingTop,'18px');
  assert.ok(jumpGeometry.activeHeight>=40,'Dashboard category controls have comfortable height');
  assert.equal(jumpGeometry.actions.length,1,'Demo session only offers Open your own export');
  await page.waitForFunction(()=>{
    const section=document.getElementById('dashboard-fleet-hardware');
    const context=document.querySelector('.dashboardContext');
    const scope=context.querySelector('.inventoryScopeBar');
    const header=document.querySelector('.topbar');
    return Math.abs(context.getBoundingClientRect().top-header.getBoundingClientRect().bottom)<=2
      &&scope.getBoundingClientRect().top-header.getBoundingClientRect().bottom>=15
      &&section.getBoundingClientRect().top-context.getBoundingClientRect().bottom>=16
      &&section.getBoundingClientRect().top-context.getBoundingClientRect().bottom<=20;
  });
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Full-bleed sticky surface does not introduce page overflow');

  await page.reload();
  await hero.waitFor();
  // Each product card has one calm, fixed surface. Pointer hover must not repaint or move it.
  // Test entrance motion in an independent normal-motion context; keep layout assertions deterministic.
  const motionPage=await browser.newPage({viewport:{width:1440,height:580},reducedMotion:'no-preference'});
  await motionPage.goto(url);
  const motionCards=motionPage.locator('.homeFeature');
  await motionPage.locator('.homeFeature.idaRevealPending').first().waitFor({state:'attached'});
  assert.equal(await motionPage.locator('.homeHeroCopy').evaluate(el=>getComputedStyle(el).opacity),'1','Hero is immediately visible');
  assert.equal(await motionCards.nth(1).evaluate(el=>getComputedStyle(el).getPropertyValue('--ida-reveal-delay').trim()),'60ms');
  assert.equal(await motionPage.locator('.homeStep.idaRevealPending').count(),4,'Workflow waits for its own viewport entrance');
  await motionCards.first().scrollIntoViewIfNeeded();
  await motionPage.waitForFunction(()=>[...document.querySelectorAll('.homeFeature')].every(el=>el.classList.contains('idaRevealVisible')&&getComputedStyle(el).opacity==='1'));
  assert.equal(await motionPage.locator('.homeReportPreview.idaRevealPending').count(),1,'Report waits for its own viewport entrance');
  await motionPage.locator('.homeStep').first().scrollIntoViewIfNeeded();
  await motionPage.waitForFunction(()=>[...document.querySelectorAll('.homeStep')].every(el=>el.classList.contains('idaRevealVisible')&&getComputedStyle(el).opacity==='1'));
  await motionCards.first().scrollIntoViewIfNeeded();
  assert.equal(await motionCards.first().evaluate(el=>getComputedStyle(el).opacity),'1','Reveal does not replay when scrolling back');
  await motionPage.emulateMedia({reducedMotion:'reduce'});
  await motionPage.waitForFunction(()=>!document.querySelector('.idaRevealPending,.idaRevealVisible'));
  assert.equal(await motionPage.locator('.homeReportCopy').evaluate(el=>getComputedStyle(el).opacity),'1','Reduced motion exposes unrevealed content immediately');
  // Dashboard entrance reveals are per card, never applied to primary controls or KPIs.
  await motionPage.setViewportSize({width:1440,height:900});
  await motionPage.emulateMedia({reducedMotion:'no-preference'});
  await motionPage.getByRole('button',{name:'Explore demo inventory',exact:true}).click();
  const motionDashboard=motionPage.locator('.inventoryDashboard');
  await motionDashboard.waitFor();
  await motionDashboard.locator('.standardInsightCard.idaRevealPending').first().waitFor({state:'attached'});
  assert.equal(await motionDashboard.locator('.healthKpis .idaRevealPending,.healthKpis.idaRevealPending').count(),0);
  assert.equal(await motionPage.locator('.dashboardContext .idaRevealPending').count(),0);
  const targetCard=motionDashboard.locator('#dashboard-fleet-hardware .standardInsightCard').first();
  assert.ok(await targetCard.evaluate(el=>el.classList.contains('idaRevealPending')));
  await motionPage.getByRole('navigation',{name:'Dashboard sections'}).getByRole('link',{name:'Fleet & Hardware',exact:true}).click();
  await motionPage.waitForFunction(()=>{const el=document.querySelector('#dashboard-fleet-hardware .standardInsightCard');return el?.classList.contains('idaRevealVisible')&&getComputedStyle(el).opacity==='1'});
  await motionPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await motionPage.getByRole('navigation',{name:'Dashboard sections'}).getByRole('link',{name:'Fleet & Hardware',exact:true}).click();
  assert.equal(await targetCard.evaluate(el=>getComputedStyle(el).opacity),'1','Dashboard cards do not replay');
  await motionPage.emulateMedia({reducedMotion:'reduce'});
  await motionPage.waitForFunction(()=>!document.querySelector('.inventoryDashboard .idaRevealPending,.inventoryDashboard .idaRevealVisible'));
  assert.ok(await motionDashboard.locator('.standardInsightCard').last().evaluate(el=>getComputedStyle(el).opacity==='1'),'Reduced motion shows all dashboard cards immediately');
  await motionPage.close();
  const featureCards=features.locator('.homeFeature');
  const readFeatureAppearance=card=>card.evaluate(el=>{
    const pick=target=>{const s=getComputedStyle(target);return {background:s.backgroundImage,backgroundColor:s.backgroundColor,border:s.borderColor,shadow:s.boxShadow,transform:s.transform,color:s.color,decoration:s.textDecorationLine,opacity:s.opacity,transition:s.transitionProperty}};
    return {card:pick(el),link:pick(el.querySelector('button')),icon:pick(el.querySelector('.homeFeatureIcon')),title:pick(el.querySelector('h3'))};
  });
  for(const card of await featureCards.all()){
    await card.scrollIntoViewIfNeeded();
    await page.mouse.move(2,2);
    const rest=await readFeatureAppearance(card);
    assert.match(rest.card.background,/linear-gradient.*rgb\(251, 253, 255\).*rgb\(232, 241, 251\)/,'Richer static blue-white surface');
    const cardRect=await card.boundingBox();
    await page.mouse.move(cardRect.x+cardRect.width/2,cardRect.y+cardRect.height/2);
    assert.ok(await card.evaluate(el=>el.matches(':hover')),'Pointer is over the actual card');
    await page.waitForTimeout(250);
    assert.deepEqual(await readFeatureAppearance(card),rest,'No visible hover change on homepage product card');
  }
  // Verify a click on the description opens the entire card's destination.
  const bodyPoint=await features.locator('.homeFeature p').nth(1).evaluate(el=>{
    el.scrollIntoView({block:'center'});
    const r=el.getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2};
  });
  await page.mouse.click(bodyPoint.x,bodyPoint.y);
  await page.locator('.mainNav button[aria-current="page"]').filter({hasText:/^Device Explorer$/}).waitFor();
  assert.equal(await page.locator('.mainNav button[aria-current="page"]').innerText(),'Device Explorer');
  const activeHeaderGeometry=await page.locator('.topbar').evaluate(el=>{
    const buttonRects=[...el.querySelectorAll('.mainNav button')].map(button=>button.getBoundingClientRect());
    const center=buttonRects[0].top+buttonRects[0].height/2;
    return buttonRects.every(rect=>Math.abs(rect.top+rect.height/2-center)<=.5&&rect.height===44);
  });
  assert.ok(activeHeaderGeometry,'Active and inactive navigation controls keep identical vertical alignment');
  await page.reload();
  await hero.waitFor();
  const reportCard=features.getByRole('button',{name:'Explore reports',exact:true});
  await reportCard.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  assert.ok(await reportCard.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el.closest('.homeFeature')).outlineStyle==='solid'),'Card-level keyboard focus is visible');
  await page.keyboard.press('Enter');
  await page.locator('.mainNav button[aria-current="page"]').filter({hasText:/^Reports$/}).waitFor();
  assert.equal(await page.locator('.mainNav button[aria-current="page"]').innerText(),'Reports');
  await page.reload();
  await hero.waitFor();
  await features.getByRole('button',{name:'Explore dashboard',exact:true}).press('Enter');
  await page.locator('.mainNav button[aria-current="page"]').filter({hasText:/^Dashboard$/}).waitFor();
  assert.equal(await page.locator('.mainNav button[aria-current="page"]').innerText(),'Dashboard');
  await page.reload();
  await hero.waitFor();
  await page.setViewportSize({width:1020,height:1000});
  await page.getByRole('button',{name:'Open navigation menu'}).click();
  const mobileMenu=page.locator('.idaMobileMenuPanel');
  const mobileShare=mobileMenu.getByRole('button',{name:'Share',exact:true});
  assert.equal(await mobileShare.innerText(),'Share','Keep a visible Share label in the mobile menu');
  assert.ok(await mobileMenu.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'FAQ',exact:true}).isVisible());
  await page.getByRole('button',{name:'Close navigation menu'}).click();
  await page.setViewportSize({width:1440,height:1000});
  const desktopShare=page.locator('.idaHeaderUtilities').getByRole('button',{name:'Share',exact:true});
  assert.equal(await desktopShare.innerText(),'','Desktop Share is icon-only');
  await desktopShare.click();
  assert.ok(await page.getByRole('menu',{name:'Share Intune Device Inventory Analyzer'}).isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await desktopShare.getAttribute('aria-expanded'),'false');
  assert.deepEqual(await page.locator('.mainNav button').allTextContents(),['Dashboard','Device Explorer','Reports','FAQ']);
  assert.ok(await page.locator('.mainNav').getByRole('button',{name:'FAQ',exact:true}).isVisible());
  assert.equal(await page.locator('.idaHeaderUtilities').getByRole('button',{name:'FAQ',exact:true}).count(),0);
  await page.locator('.mainNav').getByRole('button',{name:'FAQ',exact:true}).click();
  assert.equal(await page.locator('.mainNav button[aria-current="page"]').innerText(),'FAQ');
  assert.ok(await page.getByRole('heading',{name:'Frequently asked questions',exact:true}).isVisible());
  assert.equal(await page.locator('.inventorySession').count(),0,'FAQ does not create an inventory when none is loaded');
  assert.equal(await page.locator('.faqPage details').count(),0,'FAQ answers are not collapsed');
  const assertFaqSurface=async()=>{
    for(const width of [1920,1440,1280,390]){
      await page.setViewportSize({width,height:960});
      const surface=await page.evaluate(()=>{
        const app=document.querySelector('.app'),faq=document.querySelector('.faqPage');
        const rect=app.getBoundingClientRect();
        return {gradient:getComputedStyle(app).backgroundImage,faqBg:getComputedStyle(faq).backgroundColor,faqImage:getComputedStyle(faq).backgroundImage,left:rect.left,right:rect.right,viewport:document.documentElement.clientWidth,overflow:document.documentElement.scrollWidth>innerWidth+2};
      });
      assert.match(surface.gradient,/linear-gradient/,'FAQ uses a full-width application background');
      assert.equal(surface.faqBg,'rgba(0, 0, 0, 0)');
      assert.equal(surface.faqImage,'none');
      assert.ok(surface.left<=1&&surface.right>=surface.viewport-1&&!surface.overflow,'FAQ background covers both viewport gutters at '+width);
    }
    await page.setViewportSize({width:1440,height:1000});
  };
  await assertFaqSurface();
  const faqArticles=page.locator('.faqEntry');
  const faqArticleCount=await faqArticles.count();
  assert.ok(faqArticleCount>=15);
  assert.ok(await page.getByText('The loaded inventory is held in memory.',{exact:false}).isVisible());
  const faqSearch=page.getByRole('searchbox',{name:'Search frequently asked questions'});
  await faqSearch.fill('ZIP');
  assert.ok(await page.getByRole('heading',{name:'Which files can I open?',exact:true}).isVisible());
  assert.ok(await faqArticles.count()<faqArticleCount);
  await faqSearch.fill('zzzz-no-faq-match');
  assert.ok(await page.getByRole('heading',{name:'No matching questions',exact:true}).isVisible());
  await page.getByRole('button',{name:'Clear FAQ search',exact:true}).click();
  assert.equal(await faqArticles.count(),faqArticleCount);
  await page.setViewportSize({width:390,height:850});
  assert.ok(await faqSearch.isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'FAQ fits mobile viewport');
  await page.getByRole('button',{name:'Open navigation menu'}).click();
  assert.equal(await page.locator('.idaMobileMenuPanel nav button[aria-current="page"]').innerText(),'FAQ');
  await page.getByRole('button',{name:'Close navigation menu'}).click();
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('.topbar .brand').click();
  await page.getByRole('button',{name:'Explore demo inventory',exact:true}).click();
  const iphone=page.locator('.appleFamilyVersionCard').filter({has:page.getByRole('heading',{name:'iPhone versions',exact:true})});
  const ipad=page.locator('.appleFamilyVersionCard').filter({has:page.getByRole('heading',{name:'iPad versions',exact:true})});
  await iphone.waitFor();
  const activeNav=page.locator('.mainNav button[aria-current="page"]');
  assert.equal(await activeNav.innerText(),'Dashboard');
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.mainNav button[aria-current="page"]')).backgroundColor==='rgb(229, 239, 251)');
  const status=await activeNav.evaluate(el=>({bg:getComputedStyle(el).backgroundColor,underline:getComputedStyle(el,'::after').content,textDecoration:getComputedStyle(el).textDecorationLine}));
  assert.equal(status.bg,'rgb(229, 239, 251)');
  assert.equal(status.underline,'none');
  assert.equal(status.textDecoration,'none');
  assert.equal(await page.locator('.idaHeaderOpen').count(),0,'Demo dashboard should have only the banner import action');
  assert.ok(await page.getByRole('button',{name:'Open your own export',exact:true}).isVisible());
  const demoSessionText=await page.locator('.inventorySessionIdentity').textContent();
  await page.locator('.mainNav').getByRole('button',{name:'FAQ',exact:true}).click();
  assert.equal(await page.locator('.inventorySession').getAttribute('data-mode'),'demo');
  assert.equal(await page.locator('.inventorySessionIdentity').textContent(),demoSessionText,'FAQ retains the same loaded demo inventory and registration count');
  assert.match(demoSessionText,/registrations · Fictional demo data/);
  await assertFaqSurface();
  // Compare the shared strip after navigating to each workspace, including mobile.
  const sessionGeometry=()=>page.locator('.inventorySession').evaluate(el=>{
    const rect=el.getBoundingClientRect(), header=document.querySelector('.topbar').getBoundingClientRect();
    const workspace=el.closest('.workspace'), heading=workspace.querySelector('.pageHead,.faqPageHead').getBoundingClientRect();
    return {top:rect.top-header.bottom,left:rect.left,width:rect.width,height:rect.height,gap:heading.top-rect.bottom,sameWorkspace:el.parentElement===workspace};
  });
  const switchInventoryView=async name=>{
    if(await page.locator('.mainNav').isVisible()){
      await page.locator('.mainNav').getByRole('button',{name,exact:true}).click();
    }else{
      await page.getByRole('button',{name:'Open navigation menu'}).click();
      await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name,exact:true}).click();
    }
    const heading=name==='Dashboard'?'Inventory dashboard':name==='FAQ'?'Frequently asked questions':name;
    await page.getByRole('heading',{name:heading,exact:true,level:1}).waitFor();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  for(const width of [1440,1280,390]){
    await page.setViewportSize({width,height:960});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const faq=await sessionGeometry();
    assert.ok(faq.sameWorkspace&&Math.abs(faq.top-14)<1&&Math.abs(faq.gap-16)<1,'FAQ uses the shared workspace spacing: '+JSON.stringify(faq));
    for(const name of ['Reports','Device Explorer','Dashboard','FAQ']){
      await switchInventoryView(name);
      const actual=await sessionGeometry();
      assert.ok(actual.sameWorkspace&&['top','left','width','height','gap'].every(key=>Math.abs(actual[key]-faq[key])<1),'Inventory strip alignment at '+width+' on '+name+': '+JSON.stringify({faq,actual}));
      assert.equal(await page.locator('.inventorySessionIdentity').textContent(),demoSessionText);
    }
  }
  await page.setViewportSize({width:1440,height:1000});
  assert.equal(await page.locator('.inventorySession').getByRole('button',{name:'Clear inventory',exact:true}).count(),0,'FAQ does not offer Clear inventory for demo data');
  for(const width of [1280,1024,1021]){
    await page.setViewportSize({width,height:960});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const compact=await page.locator('.topbar').evaluate(el=>{
      const r=selector=>el.querySelector(selector).getBoundingClientRect();
      return {brandRight:r('.brand').right,navLeft:r('.mainNav').left,navRight:r('.mainNav').right,utilityLeft:r('.idaHeaderRight').left,utilityRight:r('.idaHeaderRight').right,viewport:innerWidth};
    });
    assert.ok(compact.brandRight<=compact.navLeft+1&&compact.navRight<=compact.utilityLeft+1&&compact.utilityRight<=compact.viewport+1,'Stable header fits at '+width+': '+JSON.stringify(compact));
  }
  await page.setViewportSize({width:1020,height:960});
  await page.getByRole('button',{name:'Open navigation menu'}).click();
  assert.equal(await page.locator('.idaMobileOpenExport').count(),0,'Inventory actions never change the mobile navigation');
  assert.ok(await page.locator('.inventorySession').getByRole('button',{name:'Open your own export',exact:true}).count());
  await page.getByRole('button',{name:'Close navigation menu'}).click();
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('.mainNav').getByRole('button',{name:'Dashboard',exact:true}).click();
  await iphone.waitFor();
  const kpis=page.locator('.healthKpis>.healthKpi');
  const kpiStyle=()=>kpis.evaluateAll(cards=>cards.map(card=>{
    const icon=card.querySelector('.healthIcon');
    const cardRect=card.getBoundingClientRect(),iconRect=icon.getBoundingClientRect();
    const cardStyle=getComputedStyle(card),iconStyle=getComputedStyle(icon);
    return {tone:card.className.split(' ').at(-1),centered:Math.abs((cardRect.top+cardRect.height/2)-(iconRect.top+iconRect.height/2))<1.5,border:cardStyle.borderTopColor,cardBg:cardStyle.backgroundImage,iconColor:iconStyle.color,iconBg:iconStyle.backgroundImage,overflow:card.scrollWidth>card.clientWidth+2};
  }));
  const kpiBackgroundEnds={blue:'rgb(223, 237, 255)',warn:'rgb(255, 239, 206)',good:'rgb(221, 242, 231)',bad:'rgb(251, 224, 230)',neutral:'rgb(231, 237, 244)'};
  const assertKpiGeometry=styles=>{assert.equal(styles.length,4);assert.ok(styles.every(s=>s.centered&&!s.overflow&&s.iconBg.startsWith('linear-gradient')&&s.cardBg.startsWith('linear-gradient')&&s.cardBg.includes(kpiBackgroundEnds[s.tone])))};
  const normalKpis=await kpiStyle();
  assertKpiGeometry(normalKpis);
  assert.deepEqual(normalKpis.map(s=>s.tone),['blue','warn','warn','warn']);
  assert.notEqual(normalKpis[0].border,normalKpis[1].border);
  assert.notEqual(normalKpis[0].cardBg,normalKpis[1].cardBg);
  const scopeActivity=page.getByRole('combobox',{name:'Activity',exact:true});
  await scopeActivity.selectOption('active');
  await page.waitForFunction(()=>document.querySelector('.healthKpis>.healthKpi:last-child')?.classList.contains('good'));
  const activeKpis=await kpiStyle();
  assertKpiGeometry(activeKpis);
  assert.notEqual(activeKpis[3].border,normalKpis[3].border);
  assert.notEqual(activeKpis[3].iconColor,normalKpis[3].iconColor);
  assert.notEqual(activeKpis[3].iconBg,normalKpis[3].iconBg);
  assert.equal(activeKpis[0].border,normalKpis[0].border);
  assert.equal(activeKpis[0].cardBg,normalKpis[0].cardBg);
  assert.notEqual(activeKpis[3].cardBg,normalKpis[3].cardBg);
  await scopeActivity.selectOption('unknown');
  await page.waitForFunction(()=>document.querySelector('.healthKpis>.healthKpi:last-child')?.classList.contains('neutral'));
  const unknownKpis=await kpiStyle();
  assertKpiGeometry(unknownKpis);
  assert.notEqual(unknownKpis[3].border,activeKpis[3].border);
  assert.notEqual(unknownKpis[3].iconBg,activeKpis[3].iconBg);
  assert.notEqual(unknownKpis[3].cardBg,activeKpis[3].cardBg);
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
  const modelRows=await identityRows(modelsCard);
  assert.equal((await identityRows(manufacturerCard)).length,0);
  assert.equal(await manufacturerCard.locator('.distributionAction').count(),5);
  assert.deepEqual(modelRows.map(r=>r.icon),['laptop','laptop','laptop','phone','phone']);
  assert.ok(modelRows.every(r=>r.title.startsWith(r.name+' · ')));
  assert.ok(modelRows.every(r=>r.width===18&&r.height===18));
  for(const [card,total] of [[manufacturerCard,9],[modelsCard,38]]){
    await card.locator('.unifiedExpandToggle').click();
    assert.equal(await card.locator('.distributionAction').count(),total);
    assert.equal((await identityRows(card)).length,card===manufacturerCard?0:total);
    assert.ok((await identityRows(card)).every(r=>r.icon&&r.width===18&&r.height===18));
    await card.locator('.unifiedExpandToggle').click();
    assert.equal(await card.locator('.distributionAction').count(),5);
  }
  for(const viewportWidth of [1920,1280,390,1440]){
    await page.setViewportSize({width:viewportWidth,height:1000});
    assert.ok(await manufacturerCard.locator('.distributionAction').evaluateAll(rows=>rows.every(row=>{
      const label=row.querySelector('.truncate'),bar=row.querySelector('i');
      return !label.querySelector('svg')&&!row.querySelector('.distributionDot')&&Math.abs(label.getBoundingClientRect().left-bar.getBoundingClientRect().left)<2;
    })));
    assert.ok(await manufacturerCard.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  }
  const meaningfulCards=await page.locator('.standardInsightCard').evaluateAll(cards=>cards.filter(c=>c.querySelector('.distributionLabelWithIcon')).map(c=>c.querySelector('h2').textContent).sort());
  assert.deepEqual(meaningfulCards,['Device family','Device types','Devices per user','Models','OS breakdown','Ownership','Ownership','Primary user coverage','Version fragmentation'].sort());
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
  assert.deepEqual(await fragmentation.locator('.platformSignalList strong').allTextContents(),['37','3','8','8','6']);
  assert.deepEqual(await fragmentation.locator('.platformSignalList>div').evaluateAll(rows=>rows.map(r=>Math.round(r.getBoundingClientRect().height))),await breakdown.locator('.unifiedLegend>button').evaluateAll(rows=>rows.map(r=>Math.round(r.getBoundingClientRect().height))));
  const expand=iphone.locator('.unifiedExpandToggle');
  await expand.click();
  await page.waitForFunction(()=>document.querySelector('.appleFamilyVersionCard .distributionList')?.children.length===8);
  assert.equal(await expand.getAttribute('aria-expanded'),'true');
  await expand.click();
  await page.waitForFunction(()=>document.querySelector('.appleFamilyVersionCard .distributionList')?.children.length===5);
  assert.equal(await expand.getAttribute('aria-expanded'),'false');
  await page.locator('.platformCategory-applemobile .osVersionSortGlobal select').selectOption('devices');
  await page.waitForFunction(()=>[...document.querySelectorAll('.appleFamilyVersionCard')].every(card=>{
    const counts=[...card.querySelectorAll('.distributionAction strong')].map(e=>Number(e.textContent.replace(/[^0-9]/g,'')));
    return counts.length>0&&counts.every((count,i)=>i===0||count<=counts[i-1]);
  }));
  const ipadVersion=(await ipad.locator('.distributionAction .truncate').first().innerText()).trim();
  const ipadCount=Number((await ipad.locator('.distributionAction strong').first().innerText()).replace(/[^0-9]/g,''));
  assert.match(ipadVersion,/^iPadOS /);
  assert.ok(ipadCount>0);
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
  await ipad.locator('.distributionAction').first().click();
  await page.getByText(ipadCount.toLocaleString('en-US')+' matching devices in scope',{exact:false}).waitFor();
  assert.ok(await page.getByRole('button',{name:'Remove iPad · '+ipadVersion,exact:true}).isVisible());
  assert.ok(await page.locator('.deviceNameCell .deviceTypeIcon svg').first().isVisible());
  const resultCount=()=>page.locator('.deviceResultNumbers strong').evaluate(el=>Number(el.textContent.replace(/[^0-9]/g,'')));
  assert.equal(await resultCount(),ipadCount);
  assert.equal(await page.locator('.explorerBasicFilters .multiFilter').count(),6);
  assert.equal(await page.locator('.explorerAdvancedFilters').count(),0);
  assert.equal(await page.locator('.explorerBasicFilters').getByText('Platform',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Remove iPad · '+ipadVersion,exact:true}).click();
  assert.equal(await resultCount(),11478);
  // Context-aware facets support narrowing in either direction and OR within a field.
  const facetMenu=page.locator('.multiFilterMenu');
  await page.getByRole('button',{name:'Manufacturer: All manufacturers',exact:true}).click();
  await facetMenu.getByRole('checkbox',{name:'Google',exact:true}).check();
  assert.ok(await facetMenu.getByRole('checkbox',{name:'Dell',exact:true}).isVisible());
  const googleCount=await resultCount();
  assert.ok(googleCount>0&&googleCount<11478);
  await facetMenu.getByRole('checkbox',{name:'Dell',exact:true}).check();
  assert.ok(await resultCount()>googleCount);
  await facetMenu.getByRole('checkbox',{name:'Dell',exact:true}).uncheck();
  assert.equal(await resultCount(),googleCount);
  await page.getByRole('button',{name:'Model: All models',exact:true}).click();
  assert.ok(await facetMenu.getByRole('checkbox',{name:'Pixel 9',exact:true}).isVisible());
  assert.equal(await facetMenu.getByRole('checkbox',{name:'Dell Pro 16 PC16250',exact:true}).count(),0);
  await facetMenu.getByRole('checkbox',{name:'Pixel 9',exact:true}).check();
  const pixelCount=await resultCount();
  assert.ok(pixelCount>0&&pixelCount<googleCount);
  await page.getByRole('button',{name:'Remove Manufacturer: Google',exact:true}).click();
  assert.ok(await resultCount()>=pixelCount); // A model can also have a missing manufacturer in a real export.
  await page.getByRole('button',{name:'Manufacturer: All manufacturers',exact:true}).click();
  const pixelManufacturers=await facetMenu.locator('label span').allTextContents();
  assert.ok(pixelManufacturers.includes('Google')&&pixelManufacturers.every(value=>['Google','Unknown'].includes(value)));
  await page.getByRole('button',{name:'OS version: All versions',exact:true}).click();
  const pixelVersions=await facetMenu.locator('label span').allTextContents();
  assert.ok(pixelVersions.length>0&&pixelVersions.every(version=>!version.startsWith('10.0.')));
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  assert.equal(await resultCount(),11478);
  const advancedToggle=page.getByRole('button',{name:'Advanced filters',exact:true});
  for(const [width,minGap] of [[1920,24],[1440,20],[1280,20],[390,16]]){
    await page.setViewportSize({width,height:1000});
    const geometry=await page.locator('.deviceExplorerCard').evaluate(card=>{
      const scope=card.previousElementSibling,head=card.querySelector('.dataHead'),button=card.querySelector('.explorerAdvancedToggle'),icon=button.querySelector('.explorerFilterIcon');
      return {radius:getComputedStyle(card).borderTopLeftRadius,headingRadius:getComputedStyle(head).borderTopLeftRadius,headingBackground:getComputedStyle(head).backgroundColor,overflow:getComputedStyle(card).overflow,space:card.getBoundingClientRect().top-scope.getBoundingClientRect().bottom,buttonBorder:getComputedStyle(button).borderTopWidth,buttonHeight:button.getBoundingClientRect().height,iconWidth:icon.getBoundingClientRect().width};
    });
    assert.equal(geometry.radius,'16px');
    assert.equal(geometry.headingRadius,'15px');
    assert.equal(geometry.headingBackground,'rgba(0, 0, 0, 0)');
    assert.equal(geometry.overflow,'visible');
    assert.ok(geometry.space>=minGap-1,'Explorer scope gap at '+width);
    assert.equal(geometry.buttonBorder,'1px');
    assert.ok(geometry.buttonHeight>=36);
    assert.equal(geometry.iconWidth,18);
  }
  await page.setViewportSize({width:1440,height:1000});
  await advancedToggle.click();
  assert.equal(await advancedToggle.getAttribute('aria-expanded'),'true');
  assert.ok(await page.locator('.explorerAdvancedFilters').isVisible());
  const rangeWeights=await page.locator('.ageRangeHead>span,.ageRangeHead>strong,.ageRangeActions label span').evaluateAll(elements=>elements.map(el=>Number(getComputedStyle(el).fontWeight)));
  assert.ok(rangeWeights.length>=8&&rangeWeights.every(weight=>weight<=500));
  const badge=await page.locator('.tableColumns b').evaluate(el=>{
    const rect=el.getBoundingClientRect(),button=el.parentElement.getBoundingClientRect(),style=getComputedStyle(el);
    return {delta:Math.abs(rect.top+rect.height/2-button.top-button.height/2),height:rect.height,width:rect.width,align:style.alignItems,justify:style.justifyContent,lineHeight:style.lineHeight};
  });
  assert.ok(badge.delta<1);
  assert.ok(badge.width>=20&&badge.height===20);
  assert.equal(badge.align,'center');
  assert.equal(badge.justify,'center');
  assert.equal(await page.locator('.explorerAdvancedFilters').getByText('Windows edition',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Advanced filters',exact:true}).click();
  await page.locator('.smartTable tbody tr').first().focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(),0);
  const dashboard=()=>page.locator('.mainNav').getByRole('button',{name:'Dashboard',exact:true}).click();
  for(const name of ['OS breakdown','Android management type','Version position']){
    await dashboard();
    const card=fleetCard(name).first();
    const row=card.locator('.distributionAction').first();
    const expected=Number((await row.locator('strong').textContent()).replace(/[^0-9]/g,''));
    await row.click();
    assert.equal(await resultCount(),expected,name+' exact drill-through count');
    assert.ok(await page.locator('.explorerFilterChip').first().isVisible());
  }
  await dashboard();
  await scopeActivity.selectOption('active');
  const scopedRow=fleetCard('Device types').locator('.distributionAction').first();
  const expectedScoped=Number((await scopedRow.locator('strong').textContent()).replace(/[^0-9]/g,''));
  await scopedRow.click();
  assert.equal(await resultCount(),expectedScoped);
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  assert.equal(await scopeActivity.inputValue(),'active');
  const scopeTotal=Number((await page.locator('.inventoryScopeCount strong').textContent()).split(' of ')[0].replace(/[^0-9]/g,''));
  assert.equal(await resultCount(),scopeTotal);
  await scopeActivity.selectOption('all');
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'Explorer mobile page must not overflow');
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('.mainNav').getByRole('button',{name:'Reports',exact:true}).click();
  await page.locator('.managementDocument .managementSection').first().waitFor();
  const reportOptions=page.locator('.managementOptions input[type="checkbox"]');
  assert.equal(await reportOptions.count(),8);
  assert.equal(await page.locator('.idaHeaderOpen').count(),0,'Demo reports should not duplicate the import button');
  assert.ok(await page.getByRole('button',{name:'Open your own export',exact:true}).isVisible());
  assert.equal(await page.locator('.managementOptions input:checked').count(),8);
  assert.equal(await page.locator('.managementTopicIcon svg').count(),8);
  assert.ok(await page.locator('.managementDocument').getByRole('heading',{name:'Fleet composition',exact:true}).isVisible());
  // Page overflow alone can miss clipped text inside a fixed-width table.
  const assertReportCellFit=async(target,context)=>{
    const cells=await target.locator('.managementMeasures :is(th,td)').evaluateAll(elements=>elements.map(cell=>{
      const bounds=cell.getBoundingClientRect(),style=getComputedStyle(cell);
      const range=document.createRange();range.selectNodeContents(cell);
      const contentLeft=bounds.left+parseFloat(style.paddingLeft),contentRight=bounds.right-parseFloat(style.paddingRight);
      const escaped=[...range.getClientRects()].some(rect=>rect.left<contentLeft-2||rect.right>contentRight+2);
      return {text:cell.textContent,whiteSpace:style.whiteSpace,overflow:cell.scrollWidth>cell.clientWidth+2||escaped};
    }));
    assert.ok(cells.length>0,context+' must render report data');
    assert.deepEqual(cells.filter(cell=>cell.whiteSpace!=='normal'||cell.overflow),[],context+' report cells must wrap without overflow');
  };
  for(const width of [1920,1440,1280,1024,768,390]){
    await page.setViewportSize({width,height:1000});
    const layout=await page.locator('.managementControls').evaluate(card=>{
      const rect=card.getBoundingClientRect(),scope=card.parentElement.previousElementSibling,report=card.parentElement.querySelector('.managementDocument').getBoundingClientRect();
      const options=[...card.querySelectorAll('.managementTopic')];
      return {leftDifference:Math.abs(rect.left-report.left),rightDifference:Math.abs(rect.right-report.right),scopeLeftDifference:Math.abs(scope.getBoundingClientRect().left-report.left),scopeRightDifference:Math.abs(scope.getBoundingClientRect().right-report.right),margin:rect.top-scope.getBoundingClientRect().bottom,radius:parseFloat(getComputedStyle(card).borderRadius),overflow:options.filter(el=>el.scrollWidth>el.clientWidth+2).length,weights:options.map(el=>Number(getComputedStyle(el.querySelector('small')).fontWeight)),heights:options.map(el=>el.getBoundingClientRect().height),columns:getComputedStyle(card.querySelector('.managementOptions')).gridTemplateColumns.split(' ').length,descriptions:options.map(el=>{const desc=el.querySelector('.managementTopicDescription'),title=el.querySelector('.managementTopicTitle'),check=el.querySelector('input'),dr=desc.getBoundingClientRect(),tr=title.getBoundingClientRect(),cr=check.getBoundingClientRect();return {whiteSpace:getComputedStyle(desc).whiteSpace,renderedLines:dr.height/parseFloat(getComputedStyle(desc).lineHeight),overflow:desc.scrollWidth>desc.clientWidth+2,spansCheckboxColumn:Math.abs(dr.right-cr.right)<=1&&Math.abs(dr.left-tr.left)<=1&&dr.top>=Math.max(cr.bottom,tr.bottom)-1,forcedBreaks:desc.textContent.includes('\n')}}),bodyWidth:document.documentElement.scrollWidth,windowWidth:window.innerWidth};
    });
    assert.ok(layout.margin>=15,'Report Builder scope spacing at '+width);
    assert.equal(layout.radius,16);
    assert.ok(layout.leftDifference<=1&&layout.rightDifference<=1,'Report edges align with builder at '+width);
    assert.ok(layout.scopeLeftDifference<=1&&layout.scopeRightDifference<=1,'Report edges align with inventory scope at '+width);
    assert.equal(layout.overflow,0,'Report option overflow at '+width);
    assert.ok(layout.weights.every(weight=>weight<=500));
    assert.equal(layout.columns,width>1250?4:width>600?2:1,'Symmetrical report topic grid at '+width);
    if(width>600)assert.ok(Math.max(...layout.heights)-Math.min(...layout.heights)<=1,'Equal topic heights at '+width);
    assert.ok(layout.descriptions.every(item=>item.whiteSpace==='normal'&&!item.overflow&&!item.forcedBreaks&&item.spansCheckboxColumn),'Description uses the full available width under the checkbox at '+width);
    if(width>=1440)assert.ok(layout.descriptions.every(item=>item.renderedLines<=2.1),'At most two rendered description lines at wide desktop '+width);
    assert.ok(layout.bodyWidth<=layout.windowWidth+2,'Report page overflow at '+width);
    await assertReportCellFit(page,'Preview at '+width+'px');
  }
  await page.getByRole('button',{name:'Open navigation menu',exact:true}).click();
  assert.equal(await page.locator('.idaMobileOpenExport').count(),0,'Mobile demo navigation should not duplicate the banner action');
  await page.getByRole('button',{name:'Close navigation menu',exact:true}).click();
  await page.setViewportSize({width:1440,height:1000});
  await reportOptions.nth(7).uncheck();
  assert.equal(await page.locator('.managementDocument .managementSection').count(),7);
  assert.equal(await page.locator('.managementDocument').getByRole('heading',{name:'Fleet composition',exact:true}).count(),0);
  await page.getByRole('button',{name:'Select all',exact:true}).click();
  assert.equal(await page.locator('.managementOptions input:checked').count(),8);
  await page.getByRole('button',{name:'Clear all',exact:true}).click();
  assert.equal(await page.locator('.managementDocument .managementSection').count(),0);
  assert.equal(await page.getByRole('button',{name:'Download HTML',exact:true}).isEnabled(),false);
  assert.equal(await page.getByRole('button',{name:'Print / Save as PDF',exact:true}).isEnabled(),false);
  await page.getByRole('button',{name:'Select all',exact:true}).click();
  assert.equal(await page.locator('.managementOptions input:checked').count(),8);
  assert.equal(await page.locator('.managementDocument .managementSection').count(),await reportOptions.count());
  assert.equal(await page.locator('.managementDocument svg').count(),0);
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download HTML',exact:true}).click();
  const download=await downloadPromise;
  const downloaded=await readFile(await download.path(),'utf8');
  assert.equal(download.suggestedFilename(),'intune-inventory-assessment.html');
  assert.ok(downloaded.includes('Endpoint Inventory Assessment')&&downloaded.includes('Synthetic demo inventory')&&downloaded.includes('Corporate ownership')&&downloaded.includes('Fleet composition')&&downloaded.includes('Operating system families'));
  assert.ok(!downloaded.includes('managementTopicIcon')&&!downloaded.includes('DEMO-ANDROID-'));
  const htmlReport=await browser.newPage({viewport:{width:1440,height:1000}});
  try {
    await htmlReport.setContent(downloaded);
    await assertReportCellFit(htmlReport,'Standalone HTML at desktop width');
    await htmlReport.setViewportSize({width:390,height:844});
    await assertReportCellFit(htmlReport,'Standalone HTML at mobile width');
    // Approximate the available 180mm A4 page width (15mm margins each side).
    await htmlReport.setViewportSize({width:680,height:1000});
    await htmlReport.emulateMedia({media:'print'});
    await assertReportCellFit(htmlReport,'Standalone HTML in A4 print');
  } finally {await htmlReport.close()}
  await page.setViewportSize({width:680,height:1000});
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.managementControls').isVisible(),false);
  assert.equal(await page.locator('.topbar').isVisible(),false);
  assert.ok(await page.locator('.managementDocument').isVisible());
  assert.match(downloaded,/@page\{size:A4;margin:15mm\}/);
  await assertReportCellFit(page,'Preview in A4 print');
  await page.emulateMedia({media:'screen'});
  await page.setViewportSize({width:1440,height:1000});


  // Import synthetic revisions that cross the four-/five-digit boundary. Test
  // both the enriched OS column and the original Intune export field.
  assert.equal(await page.locator('.inventorySession').getByRole('button',{name:'Clear inventory',exact:true}).count(),0,'Demo reports have no Clear inventory button');
  await page.getByRole('button',{name:'Open your own export',exact:true}).click();
  const firstImportPicker=page.getByRole('dialog',{name:'Open Intune export',exact:true});
  await firstImportPicker.waitFor();
  assert.ok(await firstImportPicker.getByText('Private by design',{exact:true}).isVisible());
  const chooserPromise=page.waitForEvent('filechooser');
  await firstImportPicker.getByRole('button',{name:'Browse files',exact:true}).click();
  const chooser=await chooserPromise;
  await chooser.setFiles({
    name:'revision-order.csv',mimeType:'text/csv',
    buffer:Buffer.from(`Device name,OS,OS version,Manufacturer,Model
A-newer,Windows,10.0.26100.10000,Dell,Latitude 7450
Z-older,Windows,10.0.26100.9999,Dell,Latitude 7450
B-later,Windows,10.0.26100.10001,Dell,Latitude 7450
`)
  });
  await page.waitForFunction(()=>document.querySelector('.mainNav button[aria-current="page"]')?.textContent==='Dashboard');
  assert.equal(await page.locator('.demoBanner').count(),0);
  assert.ok(await page.locator('.inventorySession').getByText('revision-order.csv',{exact:true}).isVisible());
  const importedSessionText=await page.locator('.inventorySessionIdentity').textContent();
  await page.locator('.mainNav').getByRole('button',{name:'FAQ',exact:true}).click();
  assert.equal(await page.locator('.inventorySession').getAttribute('data-mode'),'import');
  assert.equal(await page.locator('.inventorySessionIdentity').textContent(),importedSessionText,'FAQ retains the actual local export, never falls back to demo');
  assert.match(importedSessionText,/3 registrations · Loaded locally/);
  assert.ok(await page.locator('.inventorySession').getByRole('button',{name:'Open new export',exact:true}).isVisible());
  assert.ok(await page.locator('.inventorySession').getByRole('button',{name:'Clear inventory',exact:true}).isVisible(),'Local import can still be cleared from FAQ');
  const importedActions=await page.locator('.inventorySessionActions button').evaluateAll(buttons=>buttons.map(button=>{const style=getComputedStyle(button);return [style.backgroundColor,style.borderColor,style.color,style.minHeight]}));
  assert.equal(importedActions.length,2);
  assert.deepEqual(importedActions[0],importedActions[1],'Local file management actions use the same visual treatment');
  await page.locator('.topbar .brand').click();
  await hero.waitFor();
  assert.deepEqual(await hero.locator('.homeActions button').allTextContents(),['Resume inventory','Open new export'],'Imported data retains its session actions');
  assert.equal(await hero.locator('.homeActions .primary').innerText(),'Resume inventory');
  assert.ok(await deviceStory.getByRole('button',{name:'Open reports',exact:true}).count());
  await page.getByRole('button',{name:'Resume inventory',exact:true}).click();
  await page.locator('.inventorySession').waitFor();
  assert.ok(await page.locator('.inventorySession').getByText('revision-order.csv',{exact:true}).isVisible(),'Imported inventory retained when navigating home');
  await page.locator('.inventorySession').getByRole('button',{name:'Open new export',exact:true}).click();
  const picker=page.getByRole('dialog',{name:'Open new export',exact:true});
  await picker.waitFor();
  const invalidChooserPromise=page.waitForEvent('filechooser');
  await picker.getByRole('button',{name:'Browse files',exact:true}).click();
  await (await invalidChooserPromise).setFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('Name,Price\nExample,15')});
  const failedImport=page.getByRole('dialog',{name:'Could not process this export'});
  await failedImport.getByText(/does not look like a device inventory/).waitFor();
  await failedImport.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('alert').getByText(/does not look like a device inventory/).waitFor();
  assert.ok(await page.locator('.inventorySession').getByText('revision-order.csv',{exact:true}).isVisible(),'Invalid replacement leaves previous inventory intact');
  await page.getByRole('button',{name:'Dismiss',exact:true}).click();

  assert.equal(await page.locator('.idaHeaderOpen').count(),0,'Header remains independent of imported inventory');
  assert.ok(await page.locator('.inventorySession').getByRole('button',{name:'Open new export'}).isVisible());
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Open navigation menu',exact:true}).click();
  assert.equal(await page.locator('.idaMobileOpenExport').count(),0);
  await page.getByRole('button',{name:'Close navigation menu',exact:true}).click();
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('.mainNav').getByRole('button',{name:'Device Explorer',exact:true}).click();
  await page.locator('.smartTable tbody .deviceNameText strong').first().waitFor();
  const names=()=>page.locator('.smartTable tbody .deviceNameText strong').allTextContents();
  const asc=['Z-older','A-newer','B-later'];
  const osHeader=page.locator('[data-column-key="os"] button');
  await osHeader.click();
  assert.deepEqual(await names(),asc);
  await osHeader.click();
  assert.deepEqual(await names(),[...asc].reverse());
  await page.getByRole('button',{name:'OS version: All versions',exact:true}).click();
  const versionOptions=await page.locator('.multiFilterMenu label span').allTextContents();
  assert.deepEqual(versionOptions.map(value=>value.match(/\.\d+$/)?.[0]),['.9999','.10000','.10001']);
  await page.keyboard.press('Escape');
  await page.locator('.tableColumns').click();
  await page.locator('.rawColumnList').getByText('OS version',{exact:true}).click();
  await page.locator('.tableColumns').click();
  const rawHeader=page.locator('[data-column-key="raw:OS version"] button');
  await rawHeader.click();
  assert.deepEqual(await names(),asc);
  await rawHeader.click();
  assert.deepEqual(await names(),[...asc].reverse());
  await page.locator('.inventorySession').getByRole('button',{name:'Clear inventory',exact:true}).click();
  await page.getByRole('dialog',{name:'Clear inventory?'}).getByRole('button',{name:'Cancel',exact:true}).click();
  assert.ok(await page.locator('.inventorySession').getByText('revision-order.csv',{exact:true}).isVisible());
  await page.locator('.inventorySession').getByRole('button',{name:'Clear inventory',exact:true}).click();
  await page.getByRole('dialog',{name:'Clear inventory?'}).getByRole('button',{name:'Clear inventory',exact:true}).click();
  await hero.waitFor();
  assert.deepEqual(await hero.locator('.homeActions button').allTextContents(),['Open Intune export','Explore demo inventory']);
  assert.equal(await page.locator('.inventorySession').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Dashboard browser checks: chart types, icons, five-row limits, expand/collapse, sort, mobile reflow and exact drill-through passed.');
} finally {
  await browser?.close();
  if(server.exitCode===null&&server.signalCode===null)await new Promise(resolve=>{server.once('exit',resolve);server.kill()});
}
