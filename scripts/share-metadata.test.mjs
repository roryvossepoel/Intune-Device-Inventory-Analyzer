import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url));
const html = read('index.html').toString('utf8');
const meta = key => html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]+)"\\s*/?>`))?.[1];
const pngDimensions = path => {
  const file = read('public/' + path);
  assert.equal(file.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(file.subarray(12, 16).toString('ascii'), 'IHDR');
  return [file.readUInt32BE(16), file.readUInt32BE(20)];
};

test('social image metadata is complete, static and consistent', () => {
  const publicUrl = 'https://intuneinventory.com/';
  assert.equal(meta('og:url'), publicUrl);
  assert.match(html, /rel="canonical" href="https:\/\/intuneinventory\.com\/"/);
  assert.equal(meta('og:title'), meta('twitter:title'));
  assert.equal(meta('description'), meta('og:description'));
  assert.equal(meta('description'), meta('twitter:description'));
  assert.equal(meta('og:image'), publicUrl + 'social-preview.png');
  assert.equal(meta('twitter:image'), meta('og:image'));
  assert.equal(meta('og:image:secure_url'), meta('og:image'));
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('og:image:type'), 'image/png');
  assert.equal(meta('og:image:alt'), meta('twitter:image:alt'));
  assert.deepEqual(pngDimensions('social-preview.png'), [Number(meta('og:image:width')), Number(meta('og:image:height'))]);
  assert.deepEqual(pngDimensions('favicon-48.png'), [48, 48]);
  assert.deepEqual(pngDimensions('apple-touch-icon.png'), [180, 180]);
  assert.ok(read('public/social-preview.png').length < 500_000);
});

test('public indexing stays scoped to the production homepage', () => {
  assert.equal(meta('robots'), 'index,follow');
  const robots = read('public/robots.txt').toString('utf8');
  assert.match(robots, /^Sitemap: https:\/\/intuneinventory\.com\/sitemap\.xml$/m);
  const sitemap = read('public/sitemap.xml').toString('utf8');
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), ['https://intuneinventory.com/']);
});
