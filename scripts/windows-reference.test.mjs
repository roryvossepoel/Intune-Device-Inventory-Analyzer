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
