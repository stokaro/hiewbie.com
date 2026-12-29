#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker.js';
import { latestReleaseLabel } from '../src/latest-release.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const repo = resolve(root, '..');
const origin = 'https://hiewbie.com';
async function files(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? files(join(dir, e.name)) : join(dir, e.name)))).flat();
}
const htmlFiles = (await files(root)).filter(file => file.endsWith('.html'));
assert(htmlFiles.includes(join(root, 'index.html')), 'The homepage was not built');
assert(htmlFiles.includes(join(root, '404.html')), 'The custom 404 was not built');

let references = 0;
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, `${file}: duplicate element IDs`);
  assert.match(html, /<html lang="en">/, `${file}: document language`);
  assert.match(html, /<meta name="description" content="[^"]+"/, `${file}: missing description`);
  assert.match(html, /<link rel="canonical" href="https:\/\/hiewbie\.com\//, `${file}: wrong canonical domain`);
  assert(!/<script\b[^>]*>\s*[^<\s]/.test(html), `${file}: inline script would violate CSP`);
  assert(!/\bstyle="/.test(html), `${file}: inline style would violate CSP`);

  for (const [, attribute, raw] of html.matchAll(/\b(href|src|poster|data-full)="([^"]+)"/g)) {
    if (!raw || /^(mailto:|tel:|data:)/.test(raw)) continue;
    const url = new URL(raw, origin + '/' + file.slice(root.length + 1).replace(/index\.html$/, ''));
    if (url.origin !== origin) {
      assert.equal(attribute, 'href', `${file}: third-party runtime asset ${raw}`);
      continue;
    }
    let target = resolve(root, '.' + decodeURIComponent(url.pathname));
    assert(target === root || target.startsWith(root + '/'), `Path outside site: ${raw}`);
    let info = await stat(target).catch(() => null);
    // Cloudflare's auto-trailing-slash handler exposes file.html as /file.
    if (!info && !target.endsWith('.html')) {
      const cleanHtml = target.replace(/\/$/, '') + '.html';
      info = await stat(cleanHtml).catch(() => null);
      if (info) target = cleanHtml;
    }
    assert(info, `${file}: missing local ${attribute} ${raw}`);
    if (info.isDirectory()) target = join(target, 'index.html');
    await stat(target);
    if (url.hash) {
      const targetHtml = target === file ? html : await readFile(target, 'utf8');
      assert(targetHtml.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`), `${file}: missing anchor ${raw}`);
    }
    references++;
  }
}
const homepage = await readFile(join(root, 'index.html'), 'utf8');
assert.match(homepage, /href="\/media\/hiewbie-demo\.gif"/, 'The GIF walkthrough must remain available');
assert.match(homepage, /<video[^>]+poster="\/media\/demo-poster\.webp"/, 'Use the poster from the current recording');
assert.match(homepage, /preload="none"/, 'Large walkthrough must not load automatically');
assert(!/<video[^>]*\bautoplay\b/.test(homepage), 'Walkthrough must not autoplay');
assert.match(homepage, /data-latest-release>Latest release<\//, 'The static release label must be useful without metadata');
assert.match(homepage, /href="https:\/\/github\.com\/stokaro\/hiewbie\/releases\/latest"/, 'Latest stable downloads must stay available without metadata');
assert.match(homepage, /href="https:\/\/github\.com\/stokaro\/hiewbie\/releases\/tag\/nightly"/, 'Nightly release link must remain available');
assert.equal([...homepage.matchAll(/href="https:\/\/github\.com\/stokaro\/hiewbie\/releases\/download\/nightly\//g)].length, 9);
assert.match(await readFile(join(root, '404.html'), 'utf8'), /name="robots" content="noindex"/, '404 should not be indexed');

const config = JSON.parse(await readFile(join(repo, 'wrangler.jsonc'), 'utf8'));
assert.equal(config.name, 'hiewbie-site');
assert.equal(config.assets.not_found_handling, '404-page');
assert.equal(config.assets.run_worker_first, true);
assert.deepEqual(config.routes.map(route => route.pattern), ['hiewbie.com', 'www.hiewbie.com']);
assert(config.routes.every(route => route.custom_domain === true));
let assetCalls = 0;
const env = { ASSETS: { async fetch() { assetCalls++; return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/html' } }); } } };
for (const address of ['http://hiewbie.com/inspect/?a=1&b=two', 'http://www.hiewbie.com/inspect/?a=1&b=two', 'https://www.hiewbie.com/inspect/?a=1&b=two']) {
  const response = await worker.fetch(new Request(address), env);
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('Location'), 'https://hiewbie.com/inspect/?a=1&b=two', 'Canonical redirect lost path or query');
}
for (const [path, target] of [
  ['/docs', '/'],
  ['/docs/', '/'],
  ['/docs/guides/search/?from=site', '/guides/search/?from=site'],
  ['/docs//example.com/', '//example.com/'],
]) {
  const response = await worker.fetch(new Request(origin + path), env);
  assert.equal(response.status, 308, path);
  assert.equal(response.headers.get('Location'), `https://docs.hiewbie.com${target}`);
}
assert.equal(assetCalls, 0, 'A redirect should not read assets');
assert.equal((await worker.fetch(new Request(origin + '/docsify/'), env)).status, 404, 'Only /docs is the documentation');
const notFound = await worker.fetch(new Request(origin + '/missing/'), env);
assert.equal(notFound.status, 404, 'Worker must preserve missing-asset status');
assert.equal(await notFound.text(), 'Not found');
assert.equal(notFound.headers.get('Content-Type'), 'text/html');
assert.equal(notFound.headers.get('X-Content-Type-Options'), 'nosniff');
assert.match(notFound.headers.get('Content-Security-Policy'), /script-src 'self'/);
const preview = await worker.fetch(new Request('https://hiewbie-site.example.workers.dev/'), env);
assert.equal(preview.headers.get('X-Robots-Tag'), 'noindex');
console.log(`Checked ${htmlFiles.length} pages, ${references} local references, canonical redirects, headers, and 404 handling.`);
await import('./check-worker-ranges.mjs');

const stable = { tag_name: 'v0.2.0', published_at: '2026-12-28T17:57:58Z', draft: false, prerelease: false };
assert.equal(await latestReleaseLabel(async (url) => {
  assert.equal(url, 'https://api.github.com/repos/stokaro/hiewbie/releases/latest');
  return Response.json(stable);
}), 'Latest release v0.2.0 · Dec 28, 2026');
assert.equal(await latestReleaseLabel(async () => Response.json({ ...stable, prerelease: true })), null);
assert.equal(await latestReleaseLabel(async () => Response.json({ ...stable, tag_name: 'nightly' })), null);
assert.equal(await latestReleaseLabel(async () => new Response(null, { status: 503 })), null);
