import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

test('Windows reference classifies the two tracks without requiring a later OOB', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { getWindowsIntelligence, windowsReferenceDate } = await vite.ssrLoadModule('/src/deviceIntelligence.ts');
    const { default: WindowsUpdateHealth } = await vite.ssrLoadModule('/src/WindowsUpdateHealth.tsx');
    const { release } = getWindowsIntelligence('26200');
    const knownBuilds = [
      release.monthlySecurityBuild, release.latestBuild, release.monthlyHotpatchBuild, release.latestHotpatchBuild,
      ...(release.additionalCurrentBuilds ?? []),
    ];
    assert.ok(knownBuilds.every(Boolean));
    const maxKnownRevision = Math.max(...knownBuilds.map(build => Number(build.split('.')[1])));
    const cases = [
      ['26200.9550', 'behind'],
      ...knownBuilds.map(build => [build, 'current']),
      ['26200.' + (maxKnownRevision + 1), 'unknown'],
      ['22631.7714', 'edition-review'],
      ['99999.1', 'unknown'],
    ];
    for (const [build, expected] of cases) {
      assert.equal(getWindowsIntelligence('10.0.' + build).updateHealth, expected, build);
    }
    const { importInventory } = await vite.ssrLoadModule('/src/importer.ts');
    const csv = ['Device name,OS,OS version', ...cases.map(([build], i) => `LAB-${i},Windows,10.0.${build}`)].join('\n');
    const { devices } = await importInventory(new File([csv], 'lab-builds.csv'));
    assert.equal(devices.length, cases.length);
    const html = renderToStaticMarkup(createElement(WindowsUpdateHealth, { devices }));
    assert.ok(html.includes('Reference data:'));
    assert.ok(html.toLowerCase().includes('datetime="' + windowsReferenceDate + '"'));
    assert.ok(html.includes('Monthly security (standard)'));
    assert.ok(html.includes('Monthly security (Hotpatch)'));
  } finally {
    await vite.close();
  }
});

test('shared scope and findings distinguish recent, stale and unknown devices', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { parseInventoryDate, inventoryAge, selectInventoryScope, summarizeInventory } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const now = Date.parse('2026-12-14T23:59:59Z');
    assert.equal(parseInventoryDate('2026-12-14 17:58:57.9250000'), Date.parse('2026-12-14T17:58:57.925Z'));
    assert.equal(parseInventoryDate('2026-12-14T18:58:57.925+01:00'), Date.parse('2026-12-14T17:58:57.925Z'));
    for (const date of ['0001-01-01 00:00:00.0000000','9999-12-31','2026-02-30','invalid','']) assert.equal(parseInventoryDate(date), null);
    assert.equal(inventoryAge('2026-12-15', now), null);
    const device = (id, platform, lastCheckIn, compliance, raw={}, serialNumber=null) => ({id,platform,lastCheckIn,compliance,raw,serialNumber,userUpn:null,userDisplayName:null});
    const rows = [
      device('a','windows','2026-12-13','Noncompliant',{'Encrypted':'False','Intune registered':'ApprovalPending','Management certificate expiration date':'2026-12-01','Total storage':'100','Free storage':'9'},'SYNTH-01'),
      device('b','android','2026-12-10','Compliant',{'Encrypted':'True','Security patch level':'2026-08-01','Total storage':'100','Free storage':'0','Management certificate expiration date':'2027-01-01'},'SYNTH-01'),
      device('c','ios','2026-09-01','Noncompliant',{'Encrypted':'Unknown','Device state':'WipePending'},'0'),
      device('d','ipados','0001-01-01 00:00:00.0000000','Not Evaluated',{},'0'),
      device('e','windows','2026-11-14T23:59:59Z','Compliant',{'Encrypted':'True'}),
      device('f','windows','2026-11-14T23:59:58Z','Noncompliant',{'Encrypted':'True'}),
    ];
    const s = summarizeInventory(rows, now);
    assert.deepEqual(s.activity,{active:3,inactive:2,unknown:1});
    assert.deepEqual(s.complianceByActivity.active,{compliant:2,noncompliant:1,grace:0,other:0});
    assert.deepEqual(s.encryption,{encrypted:3,notEncrypted:1,unknown:2});
    assert.deepEqual(s.certificates,{expired:1,due30:1,valid:0,unknown:4});
    assert.deepEqual(s.androidPatches,{fresh:0,old:1,unknown:0});
    const ids=id=>s.findings.find(f=>f.id===id).deviceIds;
    for(const [id,expected] of [
      ['active-noncompliant',['a']],['active-unencrypted',['a']],['android-patch-old',['b']],
      ['certificate-expired',['a']],['certificate-due',['b']],['critical-storage',['a']],
      ['approval-pending',['a']],['wipe-pending',['c']],['inactive-90',['c']],
      ['unknown-checkin',['d']],['duplicate-serial',['a','b']]
    ]) assert.deepEqual(ids(id),expected,id);
    const scoped=selectInventoryScope(rows,['windows','android'],'active',now);
    assert.deepEqual(scoped.map(d=>d.id),['a','b','e']);
    assert.equal(summarizeInventory(scoped,now).findings.find(f=>f.id==='active-noncompliant').deviceIds.length,1);
    assert.deepEqual(selectInventoryScope(rows,['applemobile'],'all',now).map(d=>d.id),['c','d']);
  } finally { await vite.close(); }
});

test('scoped report preview uses aggregate results without exposing device identities', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { summarizeInventory } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const { default: ReportsPage } = await vite.ssrLoadModule('/src/ReportsPage.tsx');
    const now=Date.parse('2026-12-14T23:59:59Z');
    const rows=[{id:'secret-device-id',deviceName:'secret-device-name',userUpn:'private@example.invalid',platform:'windows',lastCheckIn:'2026-12-14',compliance:'Compliant',raw:{Encrypted:'True'}}];
    const html=renderToStaticMarkup(createElement(ReportsPage,{devices:rows,summary:summarizeInventory(rows,now),assessmentTime:now,demoMode:false,scopeLabel:'Windows'}));
    assert.ok(html.includes('Report Builder'));
    assert.ok(html.includes('Download HTML'));
    assert.ok(html.includes('100.0%'));
    assert.ok(!html.includes('secret-device-name')&&!html.includes('private@example.invalid')&&!html.includes('secret-device-id'));
  } finally { await vite.close(); }
});

test('health cards present full status labels, zero compromised and explicit unknowns', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { summarizeInventory, certificateState, mobileIntegrityState } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const { default: HealthSecurity } = await vite.ssrLoadModule('/src/HealthSecurity.tsx');
    const now=Date.parse('2026-12-14T23:59:59Z');
    const rows=[
      {id:'a',platform:'windows',compliance:'InGracePeriod',lastCheckIn:'2026-12-14',raw:{Encrypted:'True','Management certificate expiration date':'2026-12-20'}},
      {id:'b',platform:'android',compliance:'Noncompliant',lastCheckIn:'2026-10-14',raw:{Encrypted:'False',Jailbroken:'Unknown'}},
      {id:'c',platform:'ios',compliance:'Compliant',lastCheckIn:'2026-12-14',raw:{Encrypted:'True',Jailbroken:'False'}}
    ];
    assert.equal(certificateState(rows[0],now),'due30');
    assert.equal(certificateState(rows[1],now),'unknown');
    assert.equal(mobileIntegrityState(rows[1]),'unknown');
    assert.equal(mobileIntegrityState(rows[2]),'notCompromised');
    const summary=summarizeInventory(rows,now);
    assert.deepEqual(summary.complianceByActivity.active,{compliant:1,noncompliant:0,grace:1,other:0});
    assert.equal(summary.grace,1);
    for(const state of ['active','inactive','unknown']) assert.equal(Object.values(summary.complianceByActivity[state]).reduce((a,b)=>a+b,0),summary.activity[state]);
    const html=renderToStaticMarkup(createElement(HealthSecurity,{devices:rows,summary,assessmentTime:now,onInspect:()=>{}}));
    assert.ok(html.includes('1 in grace period · not counted as compliant'));
    assert.ok(html.includes('3 of 3 devices report an encryption state.'));
    assert.ok(html.includes('1 in grace period, 0 other.'));
    assert.ok(html.includes('In grace period'));
    assert.ok(html.includes('Reported compromised'));
    assert.ok(html.includes('Reported not compromised'));
    assert.ok(html.includes('Management certificates'));
    assert.ok(html.includes('healthCardIcon'));
    assert.ok(html.includes('Unknown means the status was not established'));
    const bars = [...html.matchAll(/<div[^>]*class="healthStatusRows withBars">([\s\S]*?)<\/div>/g)];
    assert.equal(bars.length, 2);
    for (const [,markup] of bars) {
      assert.ok(markup.includes('healthStatusTrack'));
      assert.ok(!markup.includes('healthStatusDot'));
    }
    const donutLegends = [...html.matchAll(/<div[^>]*class="healthStatusRows">([\s\S]*?)<\/div>/g)];
    assert.equal(donutLegends.length, 2);
    assert.ok(donutLegends.every(([,markup]) => markup.includes('healthStatusDot')));
  } finally { await vite.close(); }
});


test('shared CSS reading scale preserves larger and intentionally hidden font sizes', async () => {
  const { loadConfigFromFile } = await import('vite');
  const loaded = await loadConfigFromFile({ command: 'build', mode: 'production' });
  const plugin = loaded.config.css.postcss.plugins.find(p => p.postcssPlugin === 'intune-minimum-readable-font');
  for (const [prop, value, expected] of [['font-size','13px','14px'],['font-size','10.5px','14px'],['font-size','19px','19px'],['font-size','0','0'],['font-size','0px','0px'],['font-size','0.8rem','max(14px, 0.8rem)'],['font','600 12px/1.5 system-ui','600 14px/1.5 system-ui']]) {
    const declaration = { prop, value };
    plugin.Declaration(declaration);
    assert.equal(declaration.value, expected);
    plugin.Declaration(declaration);
    assert.equal(declaration.value, expected);
  }
});

test('Windows lifecycle separates edition families and preserves exact device scope', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { default: WindowsLifecycle, buildWindowsLifecycleRows, sortWindowsLifecycleRows } = await vite.ssrLoadModule('/src/WindowsLifecycle.tsx');
    const { getWindowsIntelligence } = await vite.ssrLoadModule('/src/deviceIntelligence.ts');
    const release=getWindowsIntelligence('10.0.26100.1').release;
    assert.ok(release);
    const date=Date.parse(release.endOfUpdatesHomePro+'T23:59:59Z')+86400000;
    const rows=buildWindowsLifecycleRows([
      {id:'p',osVersion:'10.0.26100.1',raw:{SkuFamily:'Professional'}},
      {id:'e',osVersion:'10.0.26100.1',raw:{SkuFamily:'Enterprise'}},
      {id:'u',osVersion:'10.0.26100.1',raw:{}}
    ],date);
    assert.equal(rows.length,3);
    assert.equal(rows.find(r=>r.edition==='Home / Pro').tone,'expired');
    assert.equal(rows.find(r=>r.edition==='Enterprise / Education').endDate,release.endOfUpdatesEnterpriseEducation);
    assert.deepEqual(rows.find(r=>r.edition==='Unknown / specialist').deviceIds,['u']);
    assert.equal(rows.find(r=>r.edition==='Unknown / specialist').tone,'unknown');
    assert.equal(rows.reduce((n,r)=>n+r.deviceIds.length,0),3);
    const devices=[
      {id:'p',osVersion:'10.0.26100.1',raw:{SkuFamily:'Professional'}},
      {id:'e',osVersion:'10.0.26100.1',raw:{SkuFamily:'Enterprise'}},
      {id:'u',osVersion:'10.0.26100.1',raw:{}}
    ];
    const html=renderToStaticMarkup(createElement(WindowsLifecycle,{devices,assessmentTime:date,onInspect:()=>{}}));
    assert.ok(html.includes('>1 release</span>'));
    assert.ok(!html.includes('3 groups'));
    assert.ok(html.includes('class="windowsLifecycleColumns"'));
    assert.equal((html.match(/class="lifecycleSortHeader(?: lifecycleNumber)?"/g)||[]).length,6);
    assert.ok(html.includes('End of support: sorted ascending. Sort descending'));
    assert.ok(html.includes('class="lifecycleField lifecycleDevices"'));
    assert.deepEqual(sortWindowsLifecycleRows(rows,{field:'endDate',direction:'desc'}).map(r=>r.edition),['Enterprise / Education','Home / Pro','Unknown / specialist']);
    assert.deepEqual(sortWindowsLifecycleRows(rows,{field:'remaining',direction:'asc'}).map(r=>r.edition),['Home / Pro','Enterprise / Education','Unknown / specialist']);
    assert.deepEqual(sortWindowsLifecycleRows(rows,{field:'edition',direction:'desc'}).map(r=>r.edition),['Home / Pro','Enterprise / Education','Unknown / specialist']);
    const varied=[{...rows[0],label:'Windows 11 23H2',deviceIds:['a'],percentage:.1},{...rows[1],label:'Windows 11 25H2',deviceIds:['b','c','d'],percentage:.3},{...rows[2],releaseName:null,deviceIds:['e','f'],percentage:.2}];
    assert.deepEqual(sortWindowsLifecycleRows(varied,{field:'release',direction:'desc'}).map(r=>r.deviceIds.length),[3,1,2]);
    for(const field of ['devices','share']){
      assert.deepEqual(sortWindowsLifecycleRows(varied,{field,direction:'desc'}).map(r=>r.deviceIds.length),[3,2,1]);
      assert.deepEqual(sortWindowsLifecycleRows(varied,{field,direction:'asc'}).map(r=>r.deviceIds.length),[1,2,3]);
    }
    assert.deepEqual(varied.map(r=>r.deviceIds.length),[1,3,2]);
    assert.ok(html.includes('class="lifecycleFieldLabel">Edition</span>'));
    assert.equal((html.match(/<button class="windowsLifecycleRow [^"]+ clickable"/g)||[]).length,3);
    assert.ok(!html.includes('<table'));
    assert.ok(html.includes('Show Windows 11 24H2, Home / Pro devices'));
    assert.ok(html.includes('Show Windows 11 24H2, Enterprise / Education devices'));
    assert.ok(html.includes('class="lifecycleRemaining">Expired</span>'));
    const withUnmapped=renderToStaticMarkup(createElement(WindowsLifecycle,{devices:[...devices,{id:'x',osVersion:'10.0.99999.1',raw:{}}],assessmentTime:date}));
    assert.ok(withUnmapped.includes('>1 mapped release</span>'));
  } finally { await vite.close(); }
});

test('management report uses aggregate conclusions and escapes scope labels', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { buildManagementSections, reportMarkup } = await vite.ssrLoadModule('/src/ReportsPage.tsx');
    const { summarizeInventory } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const now=Date.parse('2026-12-14T23:59:59Z');
    const devices=[{id:'secret-device-id',platform:'windows',lastCheckIn:'2026-12-14',compliance:'Noncompliant',model:'secret-model-name',raw:{Encrypted:'False'}}];
    const sections=buildManagementSections(devices,summarizeInventory(devices,now),now);
    const html=reportMarkup(sections,'<script>invalid</script>','Assessment date',true,1);
    assert.ok(html.includes('Recommended focus')&&html.includes('Priority findings')&&html.includes('DEMO DATA'));
    assert.ok(!html.includes('<script>')&&!html.includes('secret-device-id')&&!html.includes('secret-model-name'));
    assert.ok(!html.includes('Top manufacturers')&&!html.includes('<svg'));
  } finally { await vite.close(); }
});


test('refreshed demo has consistent scope and realistic release and patch variety', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { createDemoInventory, demoPreviewStats } = await vite.ssrLoadModule('/src/demoData.ts');
    const { getWindowsIntelligence } = await vite.ssrLoadModule('/src/deviceIntelligence.ts');
    const { inventoryAge, parseInventoryDate, summarizeInventory } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const { devices } = createDemoInventory();
    assert.equal(devices.length, 10000);
    assert.equal(new Set(devices.map(d=>d.id)).size,devices.length,'Synthetic registration IDs must be unique');
    assert.deepEqual(new Set(devices.map(d=>d.platform)),new Set(['windows','macos','ios','ipados','android','linux']));
    assert.equal(createDemoInventory(15462).devices.length,15462,'Large synthetic stress fixture remains available');
    assert.equal(demoPreviewStats.total, devices.length);
    assert.equal(demoPreviewStats.encrypted + demoPreviewStats.notEncrypted + demoPreviewStats.encryptionUnknown, devices.length);
    const windows = devices.filter(d => d.platform === 'windows');
    assert.equal(demoPreviewStats.windowsTotal, windows.length);
    assert.equal(demoPreviewStats.windowsVersions.reduce((n, r) => n + r.count, 0), windows.length);
    const health = new Set(windows.map(d => getWindowsIntelligence(d.raw['OS version'])?.updateHealth));
    assert.ok(health.has('behind'));
    assert.ok(health.has('edition-review'));
    if (Date.now() >= Date.parse('2026-12-15')) {
      assert.ok(health.has('current'));
      assert.ok(devices.some(d => d.platform === 'ios' && d.raw['OS version'] === '27.3'));
      assert.ok(devices.some(d => d.platform === 'macos' && d.raw['OS version'] === '27.3'));
      assert.ok(devices.some(d => d.platform === 'android' && d.raw['OS version'] === '17'));
      assert.ok(devices.some(d => d.raw['Security patch level'] === '2026-12-05'));
    }
    if (Date.now() >= Date.parse('2026-12-23')) {
      for (const platform of ['ios','ipados','macos']) {
        assert.ok(devices.some(d=>d.platform===platform && d.raw['OS version']==='27.3.1'),platform+' includes the December 21 update');
      }
      assert.ok(devices.some(d=>d.platform==='macos' && d.raw['OS version']==='26.7.5'));
      for (const d of devices.filter(d=>['27.3.1','26.7.5'].includes(d.raw['OS version']))) {
        const observed=parseInventoryDate(d.lastCheckIn);
        if(observed!==null)assert.ok(observed>=Date.parse('2026-12-21'));
      }
    }
    const specialized = windows.filter(d => d.raw['OS version'].startsWith('10.0.28000.'));
    assert.ok(specialized.length > 0);
    for (const d of specialized) {
      assert.equal(d.raw.ProcessorArchitecture, 'ARM64');
      assert.ok(!d.raw.Model || /^Surface Laptop (8th Edition \(Snapdragon\)|Ultra)$/.test(d.raw.Model));
    }
    for (const d of devices) {
      const observed = parseInventoryDate(d.lastCheckIn);
      const enrollment = parseInventoryDate(d.raw['Enrollment date']);
      if (observed !== null && enrollment !== null) assert.ok(enrollment <= observed);
      if (d.raw.Model === 'Surface Laptop Ultra' && Date.now() >= Date.parse('2026-10-16')) {
        const availability = Date.parse('2026-10-16');
        if (enrollment !== null) assert.ok(enrollment >= availability);
        if (observed !== null) assert.ok(observed >= availability);
      }
      if (observed !== null && d.raw['Security patch level'] && Date.now() >= Date.parse('2026-12-15')) {
        assert.ok(Date.parse(d.raw['Security patch level']) <= observed);
      }
    }
    const stale = devices.filter(d => {
      const age = inventoryAge(d.lastCheckIn, Date.now());
      return age !== null && age > 30;
    }).length;
    assert.equal(stale, demoPreviewStats.stale30);
    const summary=summarizeInventory(devices,Date.now());
    assert.equal(demoPreviewStats.activeNoncompliant,summary.findings.find(f=>f.id==='active-noncompliant')?.deviceIds.length);
    assert.equal(demoPreviewStats.activeUnencrypted,summary.findings.find(f=>f.id==='active-unencrypted')?.deviceIds.length);
  } finally {
    await vite.close();
  }
});


test('dashboard fleet cards have useful notes and no duplicate list-count paragraph', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { default: DashboardSections } = await vite.ssrLoadModule('/src/DashboardSections.tsx');
    const { createDemoInventory } = await vite.ssrLoadModule('/src/demoData.ts');
    const { summarizeInventory } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const devices = createDemoInventory().devices.slice(0, 500);
    const assessmentTime = Date.now();
    const summary = summarizeInventory(devices, assessmentTime);
    const html = renderToStaticMarkup(createElement(DashboardSections, {
      devices, allDevices: devices, total: devices.length, compliance: [],
      compliant: summary.compliant, noncompliant: summary.noncompliant, grace: summary.grace,
      stale: summary.activity.inactive, platform: null, drill:()=>{}, onInspect:()=>{}, assessmentTime, summary,
    }));
    assert.ok(html.includes('Laptop and desktop share:'));
    assert.ok(html.includes('manufacturer share:'));
    assert.ok(html.includes('model share:'));
    assert.ok(html.includes('Show all') && html.includes('aria-expanded="false"'));
    assert.ok(!html.includes('class="dashboardListNote">Showing '));
    assert.ok(html.includes('class="hardwareDonutLayout"><div class="donut"'));
    assert.ok(html.includes('class="healthDonutLayout"><div class="healthStatusDonut"'));
  } finally {
    await vite.close();
  }
});

test('Apple mobile versions partition family and version without double counting', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { buildAppleFamilyVersionGroups, AppleFamilyVersionCards, sortVersionRows } = await vite.ssrLoadModule('/src/DashboardSections.tsx');
    const { appleDeviceFamily } = await vite.ssrLoadModule('/src/hardwareClassification.ts');
    const make=(id,model,osVersion,platform='ios')=>({id,model,osVersion,platform,sourceOS:'iOS/iPadOS',raw:{}});
    const devices=[
      make('p1','iPhone','iOS/iPadOS 27.2'),
      make('p2','iPhone','iOS/iPadOS 27.2'),
      make('p3','iPhone','iOS/iPadOS 27.3'),
      make('t1','iPad','iOS/iPadOS 27.2','ipados'),
      make('t2','iPad',null,'ipados'),
      make('u1',null,'iOS/iPadOS 27.2')
    ];
    assert.equal(appleDeviceFamily(devices[5]),'Unknown');
    const groups=buildAppleFamilyVersionGroups(devices);
    assert.deepEqual(groups.map(({family,total})=>[family,total]),[['iPhone',3],['iPad',2],['Unknown',1]]);
    assert.deepEqual(groups[0].versions,[['iOS 27.3',['p3']],['iOS 27.2',['p1','p2']]]);
    assert.deepEqual(groups[1].versions,[['iPadOS 27.2',['t1']],['Unknown',['t2']]]);
    assert.deepEqual(groups[2].versions,[['iOS/iPadOS 27.2',['u1']]]);
    assert.deepEqual(groups.flatMap(g=>g.versions.flatMap(([,ids])=>ids)).sort(),devices.map(d=>d.id).sort());
    const html=renderToStaticMarkup(createElement(AppleFamilyVersionCards,{devices,onInspect:()=>{}}));
    assert.ok(html.includes('iPhone versions'));
    assert.ok(html.includes('iPad versions'));
    assert.ok(html.includes('Unknown family versions'));
    assert.ok(html.includes('iOS 27.2'));
    assert.ok(html.includes('iPadOS 27.2'));
    assert.ok(!html.includes('Versions by device family'));
    assert.equal((html.match(/class="distributionAction"/g)||[]).length,5);
    assert.ok(html.includes('Share of 3 iPhone devices'));
    assert.ok(html.includes('Share of 2 iPad devices'));
    const many=Array.from({length:10},(_,i)=>make('phone'+i,'iPhone','iOS/iPadOS 27.'+i));
    const manyHtml=renderToStaticMarkup(createElement(AppleFamilyVersionCards,{devices:many,onInspect:()=>{}}));
    assert.equal((manyHtml.match(/class="distributionAction"/g)||[]).length,5);
    assert.ok(manyHtml.includes("Show all 10 versions"));
    assert.ok(manyHtml.includes("Showing 5 of 10 versions"));
    assert.deepEqual(sortVersionRows([["27.3",2],["27.2",8],["26.1",99]],{field:"devices",direction:"desc"}).map(([v])=>v),["26.1","27.2","27.3"]);
    assert.ok(!manyHtml.includes('iPad versions'));
  } finally { await vite.close(); }
});

test('dashboard chart types, legend colors and shared expansion follow the presentation contract', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
  try {
    const { default: DashboardSections } = await vite.ssrLoadModule('/src/DashboardSections.tsx');
    const { createDemoInventory } = await vite.ssrLoadModule('/src/demoData.ts');
    const { summarizeInventory } = await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const { categoryColor, chartColors } = await vite.ssrLoadModule('/src/DashboardPresentation.tsx');
    const devices=createDemoInventory().devices, assessmentTime=Date.now(), summary=summarizeInventory(devices,assessmentTime);
    const html=renderToStaticMarkup(createElement(DashboardSections,{devices,allDevices:devices,total:devices.length,compliance:[],compliant:summary.compliant,noncompliant:summary.noncompliant,grace:summary.grace,stale:summary.activity.inactive,platform:null,drill:()=>{},onInspect:()=>{},assessmentTime,summary}));
    const cards=[...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/g)].map(([,card])=>card);
    const donutCards=cards.filter(card=>/class="(?:healthStatusDonut|donut)"/.test(card)).map(card=>card.match(/<h2>([^<]+)<\/h2>/)?.[1]);
    assert.deepEqual(donutCards,['Compliance status','Encryption status','Primary user coverage','Ownership','OS breakdown']);
    assert.ok(cards.every(card=>card.includes('data-icon-tone=')));
    const osBreakdown=cards.find(card=>card.includes('<h2>OS breakdown</h2>'));
    const fragmentation=cards.find(card=>card.includes('<h2>Version fragmentation</h2>'));
    const identityGlyphs=card=>[...card.matchAll(/class="(?:truncate )?distributionLabelWithIcon"[^>]*>(<svg[\s\S]*?<\/svg>)<span>([^<]+)<\/span>/g)].map(([,svg,label])=>({svg,label}));
    assert.deepEqual(identityGlyphs(fragmentation),identityGlyphs(osBreakdown));
    assert.deepEqual(identityGlyphs(fragmentation).map(r=>r.label),['Windows','Android','iOS / iPadOS','macOS','Linux']);
    assert.ok(!fragmentation.includes('distributionDot')&&!fragmentation.includes('class="donut"'));
    const bios=cards.find(card=>card.includes('<h2>BIOS inventory</h2>'));
    assert.ok(bios&&!bios.includes('distributionLabelWithIcon'));
    const identityCards=cards.filter(card=>card.includes('distributionLabelWithIcon')).map(card=>card.match(/<h2>([^<]+)<\/h2>/)?.[1]).sort();
    assert.deepEqual(identityCards,['Device family','Device types','Devices per user','Models','OS breakdown','Ownership','Ownership','Primary user coverage','Version fragmentation'].sort());
    const manufacturers=cards.find(card=>card.includes('<h2>Manufacturers</h2>'));
    assert.ok(manufacturers&&!manufacturers.includes('distributionLabelWithIcon')&&manufacturers.includes('Apple')&&!manufacturers.includes('distributionDot'));
    for(const card of cards.filter(card=>/<h2>(Device family|Cellular capability|Supervision|Storage availability)<\/h2>/.test(card))){
      assert.ok(card.includes('unifiedDistribution'));
      assert.ok(!card.includes('distributionDot'));
      assert.ok(!card.includes('class="donut"'));
    }
    assert.equal(categoryColor('Other / Unknown',5),chartColors.neutral);
    assert.ok(html.includes('Show all 9 release and edition combinations'));
    assert.equal((html.match(/<button class="windowsLifecycleRow [^"]+ clickable"/g)||[]).length,5);
    assert.match(html,/Show all [6-9] versions/);
    assert.ok(html.includes('distributionLabelWithIcon'));
  } finally { await vite.close(); }
});

test('fleet identity markers use registered hardware type and shared device glyphs', async () => {
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const { classifyFleetModelTypes }=await vite.ssrLoadModule('/src/DashboardSections.tsx');
    const { createDemoInventory }=await vite.ssrLoadModule('/src/demoData.ts');
    const { hardwareType }=await vite.ssrLoadModule('/src/hardwareClassification.ts');
    const devices=createDemoInventory().devices;
    const {types,modelTypes}=classifyFleetModelTypes(devices);
    assert.equal(types.reduce((n,[,count])=>n+count,0),devices.length);
    for(const [model,expected] of [['Dell Pro 16 PC16250','Laptop'],['ThinkPad T14 Gen 5','Laptop'],['iPhone 16e','Smartphone'],['Galaxy A56 5G','Smartphone'],['Surface Pro 11','Tablet'],['OptiPlex 7020 Micro Plus','Desktop']]){
      assert.equal(modelTypes.get(model),expected,model);
    }
    const make=type=>({manufacturer:'Example',model:'Shared model',platform:'windows',raw:{'Device type':type}});
    const conflicting=[make('Laptop'),make('Desktop')];
    assert.deepEqual(conflicting.map(hardwareType),['Laptop','Desktop']);
    assert.equal(classifyFleetModelTypes(conflicting).modelTypes.get('Shared model'),'Mixed / uncertain');
    assert.equal(classifyFleetModelTypes([make('')]).modelTypes.get('Shared model'),'Unknown');
    assert.equal(classifyFleetModelTypes([make('Laptop'),make('')]).modelTypes.get('Shared model'),'Laptop');
    const {InsightGlyph,deviceTypeGlyph}=await vite.ssrLoadModule('/src/InsightCardHeader.tsx');
    for(const [type,icon] of [['Laptop','laptop'],['Desktop','desktop'],['Smartphone','phone'],['Tablet','tablet'],['Virtual','virtual'],['Server','server'],['Mixed / uncertain','devices'],['Unknown','unknown']]){
      assert.equal(deviceTypeGlyph(type),icon);
      assert.ok(renderToStaticMarkup(createElement(InsightGlyph,{icon})).includes('viewBox="0 0 24 24"'));
    }
  } finally {await vite.close()}
});


test('user and ownership rows use semantic local icons without changing the chart contract', async () => {
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {primaryUserRowIcon,userDensityRowIcon,ownershipRowIcon}=await vite.ssrLoadModule('/src/DashboardSections.tsx');
    assert.deepEqual(['Primary user assigned','No primary user','Unknown'].map(primaryUserRowIcon),['user','user-unassigned','unknown']);
    assert.deepEqual(['1 device','2 devices','3 devices','4 devices','5+ devices'].map(userDensityRowIcon),['desktop','devices','multiple-devices','multiple-devices','multiple-devices']);
    assert.deepEqual(['Corporate','Personal',' Unknown ','Other'].map(ownershipRowIcon),['ownership','user-personal','unknown','unknown']);
  } finally {await vite.close()}
});

test('version ordering compares variable-width Windows build and revision components across labels and raw columns', async () => {
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {compareVersionValues,parseWindowsBuild,isVersionColumn}=await vite.ssrLoadModule('/src/versionOrdering.ts');
    const {getWindowsIntelligence}=await vite.ssrLoadModule('/src/deviceIntelligence.ts');
    const {sortVersionRows}=await vite.ssrLoadModule('/src/DashboardSections.tsx');
    const ordered=['26100','Windows 11 24H2 · build 10.0.26100.9999','10.0.26100.10000','26100.10001','10.0.26100.100000','10.0.26200.12'];
    const values=[ordered[3],ordered[5],ordered[0],ordered[2],ordered[4],ordered[1],'Unknown'];
    assert.deepEqual([...values].sort(compareVersionValues),[...ordered,'Unknown']);
    assert.deepEqual([...values].sort((a,b)=>compareVersionValues(a,b,'desc')),[...ordered].reverse().concat('Unknown'));
    assert.equal(compareVersionValues('Windows 11 24H2 · build 10.0.26100.10000','26100.10000'),0);
    assert.deepEqual(parseWindowsBuild('Windows 11 24H2 · build 10.0.26100.10000'),{build:26100,revision:10000});
    assert.deepEqual(parseWindowsBuild('26100'),{build:26100,revision:null});
    assert.equal(getWindowsIntelligence('10.0.26100.10000').revision,10000);
    assert.ok(compareVersionValues('9999','10000')<0);
    assert.ok(compareVersionValues('Android 9.10','Android 10.1')<0);
    assert.ok(compareVersionValues('iOS 27.9','iOS 27.10')<0);
    const rows=values.map(value=>[value,1]);
    assert.deepEqual(sortVersionRows(rows,{field:'version',direction:'asc'}).map(([v])=>v),[...ordered,'Unknown']);
    assert.deepEqual(sortVersionRows(rows,{field:'version',direction:'desc'}).map(([v])=>v),[...ordered].reverse().concat('Unknown'));
    for(const key of ['os','raw:OS version','raw:OS build','raw:Update build revision','raw:UBR','raw:SystemManagementBIOSVersion'])assert.ok(isVersionColumn(key),key);
    for(const key of ['device','raw:Enrollment date','raw:OS build date'])assert.ok(!isVersionColumn(key),key);
  } finally {await vite.close()}
});

test('Explorer facets expose compatible options, preserve multi-select and honor scope', async () => {
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {buildInventoryFacets}=await vite.ssrLoadModule('/src/inventoryFacets.ts');
    const rows=[
      {manufacturer:'Google',model:'Pixel 9',os:'Android 16',signals:['Missing serial number','Missing model']},
      {manufacturer:'Google',model:'Pixel 11',os:'Android 17',signals:[]},
      {manufacturer:'Dell',model:'Dell Pro',os:'Windows 11',signals:['Missing serial number']},
      {manufacturer:'Apple',model:'iPhone',os:'iOS 27',signals:[]}
    ];
    const run=(manufacturer=[],model=[],eligible=()=>true)=>buildInventoryFacets(rows,[
      {key:'manufacturer',selected:manufacturer,values:d=>[d.manufacturer]},
      {key:'model',selected:model,values:d=>[d.model]},
      {key:'os',selected:[],values:d=>[d.os]},
      {key:'quality',selected:[],values:d=>d.signals}
    ],eligible);
    const google=run(['Google']);
    assert.equal(google.filtered.length,2);
    assert.deepEqual(google.available.model,['Pixel 9','Pixel 11']);
    assert.deepEqual(google.available.os,['Android 16','Android 17']);
    assert.deepEqual(google.available.manufacturer,['Apple','Dell','Google']);
    assert.equal(run(['Google','Dell']).filtered.length,3);
    assert.deepEqual(run([],['Pixel 9']).available.manufacturer,['Google']);
    const incompatible=run(['Google'],['Dell Pro']);
    assert.equal(incompatible.filtered.length,0);
    assert.deepEqual(incompatible.available.model,['Pixel 9','Pixel 11']);
    assert.deepEqual(incompatible.available.manufacturer,['Dell']);
    assert.deepEqual(incompatible.available.os,[]);
    const scoped=run([],[],d=>d.os==='Android 17');
    assert.deepEqual(scoped.filtered,[rows[1]]);
    assert.deepEqual(scoped.available.model,['Pixel 11']);
    assert.deepEqual(run([],[],()=>false).available.model,[]);
  } finally {await vite.close()}
});

test('management report distinguishes platform applicability, empty scope and aggregate ownership', async()=>{
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {buildManagementSections,reportMarkup}=await vite.ssrLoadModule('/src/ReportsPage.tsx');
    const {summarizeInventory}=await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const now=Date.parse('2026-12-15T00:00:00Z');
    const devices=[
      {id:'private1',platform:'android',ownership:'Corporate',lastCheckIn:'2026-12-14',compliance:'Compliant',raw:{Encrypted:'True','Security patch level':'2026-08-01'}},
      {id:'private2',platform:'android',ownership:'Personal',lastCheckIn:'2026-12-14',compliance:'Compliant',raw:{Encrypted:'True','Security patch level':'2026-12-01'}},
      {id:'private3',platform:'android',ownership:null,lastCheckIn:null,compliance:'Unknown',raw:{}}
    ];
    const sections=buildManagementSections(devices,summarizeInventory(devices,now),now);
    assert.deepEqual(sections.find(s=>s.id==='servicing').measures.map(m=>m.label),['Android patch over 90 days']);
    assert.ok(!sections.find(s=>s.id==='hardware').measures.some(m=>m.label.includes('BIOS')));
    const ownership=sections.find(s=>s.id==='users');
    assert.equal(ownership.measures.find(m=>m.label==='Corporate ownership').value,'33.3%');
    assert.equal(ownership.measures.find(m=>m.label==='Personal ownership').value,'33.3%');
    assert.ok(ownership.narrative.includes('1 registration reports unknown or other ownership'));
    const html=reportMarkup(sections,'Android · All activity states','15 December 2026',true,3);
    assert.ok(html.includes('Synthetic demo inventory')&&html.includes('DEMO DATA')&&html.includes('Android · All activity states'));
    assert.ok(!html.includes('Windows behind build reference')&&!html.includes('private1')&&!html.includes('<svg'));
    const empty=buildManagementSections([],summarizeInventory([],now),now);
    assert.ok(empty.every(section=>section.measures.length===0&&section.action.includes('Select a scope with devices')));
  } finally {await vite.close()}
});

test('fleet composition uses selected registrations, groups Apple platforms and keeps unknown form factors explicit', async()=>{
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {buildManagementSections,reportMarkup}=await vite.ssrLoadModule('/src/ReportsPage.tsx');
    const {summarizeInventory}=await vite.ssrLoadModule('/src/inventoryIntelligence.ts');
    const now=Date.parse('2026-12-15T00:00:00Z');
    const fixtures=[
      {platform:'windows',model:'Test laptop',raw:{'Chassis type':'Laptop'}},
      {platform:'windows',model:'Test desktop',raw:{'Chassis type':'Desktop'}},
      {platform:'ios',model:'iPhone 16',raw:{}},
      {platform:'ipados',model:'iPad',raw:{}},
      {platform:'unknown',model:'Unclassified confidential model',raw:{}}
    ].map((device,i)=>({...device,id:'private-fleet-'+i,manufacturer:null,lastCheckIn:null,compliance:'Unknown'}));
    const sections=buildManagementSections(fixtures,summarizeInventory(fixtures,now),now);
    assert.equal(sections.length,8);
    const fleet=sections.find(s=>s.id==='fleet'),byLabel=label=>fleet.measures.find(m=>m.label===label);
    assert.equal(byLabel('Operating system families').value,'2');
    assert.match(byLabel('Operating system families').detail,/Windows: 2 \(40\.0%\)/);
    assert.match(byLabel('Operating system families').detail,/iOS \/ iPadOS: 2 \(40\.0%\)/);
    assert.match(byLabel('Operating system families').detail,/Unknown: 1 \(20\.0%\)/);
    assert.equal(byLabel('Laptops & desktops').value,'40.0%');
    assert.equal(byLabel('Smartphones & tablets').value,'40.0%');
    assert.equal(byLabel('Other / unknown device types').value,'20.0%');
    assert.match(byLabel('Other / unknown device types').detail,/Unknown: 1/);
    const appleOnly=fixtures.filter(d=>d.platform==='ios'||d.platform==='ipados');
    const selected=buildManagementSections(appleOnly,summarizeInventory(appleOnly,now),now).find(s=>s.id==='fleet');
    assert.equal(selected.measures.find(m=>m.label==='Smartphones & tablets').value,'100.0%');
    assert.equal(selected.measures.find(m=>m.label==='Operating system families').value,'1');
    assert.ok(!selected.measures.some(m=>m.label==='Other / unknown device types'));
    const html=reportMarkup([fleet],'All platforms','Assessment date',true,5);
    assert.ok(!html.includes('private-fleet-')&&!html.includes('Unclassified confidential model'));
  } finally {await vite.close()}
});

test('CSV import rejects unrelated and malformed files; exported formula-like cells are escaped', async () => {
  const vite=await createServer({server:{middlewareMode:true,ws:false},appType:'custom'});
  try {
    const {importInventory}=await vite.ssrLoadModule('/src/importer.ts');
    const {csvCell}=await vite.ssrLoadModule('/src/csvExport.ts');
    await assert.rejects(importInventory(new File(['Name,Price\nExample,15'],'not-inventory.csv')),/does not look like a device inventory/);
    await assert.rejects(importInventory(new File(['Device name,OS\nExample,Windows,extra'],'malformed.csv')),/Could not read the inventory CSV/);
    const empty=await importInventory(new File(['Device name,OS\n'],'empty.csv'));
    assert.equal(empty.devices.length,0);
    const valid=await importInventory(new File(['Device name,OS\nExample,Windows'],'valid.csv'));
    assert.equal(valid.devices.length,1);
    assert.equal(csvCell('A "quote"'),'"A ""quote"""');
    assert.equal(csvCell('=1+1'),'"\'=1+1"');
    assert.equal(csvCell('  @SUM(1,2)'),'"\'  @SUM(1,2)"');
    assert.equal(csvCell(-12),'"-12"');
  } finally {await vite.close()}
});
