#!/usr/bin/env node
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import worker from '../worker.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const output = resolve(root, '../artifacts/browser');
await mkdir(output, { recursive: true });
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.webp':'image/webp', '.gif':'image/gif', '.mp4':'video/mp4', '.woff2':'font/woff2' };
// Match Cloudflare Assets: Range is ignored and the full asset is returned.
// The real Worker, not this adapter, must provide the video's 206 responses.
const assets = { async fetch(request) {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url).pathname); } catch { return new Response(null, {status:400}); }
  let file = resolve(root, '.' + pathname);
  if (file !== root && !file.startsWith(root + '/')) return new Response(null, {status:400});
  let info = await stat(file).catch(() => null);
  if (info?.isDirectory()) { file = join(file, 'index.html'); info = await stat(file).catch(() => null); }
  let status = 200;
  if (!info?.isFile()) { file = join(root, '404.html'); status = 404; }
  const body = await readFile(file);
  const headers = new Headers({ 'Content-Type':types[extname(file)] || 'application/octet-stream' });
  // The edge may add Content-Length on the wire without exposing it through
  // the ASSETS binding. Exercise this case for the actual walkthrough.
  if (extname(file) !== '.mp4') headers.set('Content-Length', String(body.length));
  return new Response(request.method === 'HEAD' ? null : body, {status,headers});
} };
const server = createServer(async (req,res) => {
  try {
    const response = await worker.fetch(new Request(`http://${req.headers.host}${req.url}`, {method:req.method,headers:req.headers}), {ASSETS:assets});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) { res.writeHead(500).end(String(error)); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
const readings = [];
try {
  const mediaBytes = await readFile(join(root, 'media/hiewbie-demo.mp4'));
  const mediaProbe = await fetch(origin + '/media/hiewbie-demo.mp4', {headers:{Range:'bytes=0-1'}});
  assert.equal(mediaProbe.status,206, 'Worker must handle the initial Safari media probe');
  assert.equal(mediaProbe.headers.get('Content-Range'),`bytes 0-1/${mediaBytes.length}`);
  assert.deepEqual(Buffer.from(await mediaProbe.arrayBuffer()),mediaBytes.subarray(0,2));
  browser = await chromium.launch({
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {}),
    ...(process.env.PLAYWRIGHT_CHROMIUM_ARGS ? {args:JSON.parse(process.env.PLAYWRIGHT_CHROMIUM_ARGS)} : {}),
  });
  for (const width of [320,390,768,1440]) {
    const height = width === 1440 ? 1000 : width === 390 ? 844 : 900;
    const context = await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
    await context.grantPermissions(['clipboard-read','clipboard-write'], {origin});
    const page = await context.newPage();
    const errors = [];
    const failedRequests = [];
    const externalRequests = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', message => { if(message.type()==='error') errors.push(message.text()); });
    page.on('requestfailed', req => failedRequests.push(`${req.url()}: ${req.failure()?.errorText}`));
    page.on('request', req => { if(new URL(req.url()).origin !== origin) externalRequests.push(req.url()); });
    const response = await page.goto(origin);
    assert.equal(response.status(),200);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#hero-screen').evaluate(image => image.decode());
    const dimensions = await page.evaluate(() => ({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,heroFont:getComputedStyle(document.querySelector('h1')).fontSize}));
    readings.push(dimensions);
    assert(dimensions.scrollWidth <= width+1, `${width}: horizontal document overflow (${dimensions.scrollWidth})`);
    await page.screenshot({path:join(output,`home-${width}.png`),fullPage:true});
    await page.screenshot({path:join(output,`hero-${width}.png`)});

    await page.getByRole('tab',{name:'02 Hex',exact:true}).click();
    assert.equal(await page.locator('#hero-screen').getAttribute('src'),'/media/hex.webp');
    assert.equal(await page.locator('#hero-preview').getAttribute('aria-labelledby'),'view-hex');
    await page.getByRole('tab',{name:'02 Hex',exact:true}).press('ArrowRight');
    assert.equal(await page.locator('#hero-screen').getAttribute('src'),'/media/structures.webp');
    assert.equal(await page.locator('#view-structures').getAttribute('aria-selected'),'true');
    await page.locator('.hero-image-button').click();
    assert(await page.locator('#screenshot-dialog').isVisible());
    await page.locator('#dialog-image').evaluate(image => image.decode());
    assert.equal(await page.locator('#dialog-image').getAttribute('src'),'/media/structures.webp');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#screenshot-dialog').isVisible(),false);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains('hero-image-button')),true);

    await page.locator('[data-byte="4"]').click();
    assert.equal(await page.locator('#byte-name').textContent(),'64-bit class');
    await page.locator('[data-byte="4"]').press('ArrowRight');
    assert.equal(await page.locator('#byte-name').textContent(),'Little-endian encoding');
    await page.locator('[data-byte="24"]').click();
    assert.equal(await page.locator('#byte-name').textContent(),'Entry point: 0x401000');

    await page.locator('.install-tabs').getByRole('tab',{name:'Windows',exact:true}).click();
    const commands = await page.locator('#build-command').textContent();
    assert(commands.includes('.\\target\\release\\hiewbie.exe'), 'Windows command must use the Windows binary');
    await page.getByRole('button',{name:'Copy build and run commands',exact:true}).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()),commands);
    assert.equal(await page.locator('#copy-label').textContent(),'Copied');
    await page.locator('.install-tabs').getByRole('tab',{name:'Windows',exact:true}).press('Home');
    assert.equal(await page.locator('#install-macos').getAttribute('aria-selected'),'true');

    await page.locator('#demo-video').scrollIntoViewIfNeeded();
    const mediaState = await page.locator('#demo-video').evaluate(video => ({paused:video.paused,autoplay:video.autoplay,controls:video.controls,preload:video.preload}));
    assert.deepEqual(mediaState,{paused:true,autoplay:false,controls:true,preload:'none'});
    if(width === 1440) {
      const media = await page.locator('#demo-video').evaluate(async video => {
        function waitFor(event) {
          return new Promise((resolve, reject) => {
            const controller = new AbortController();
            const timer = setTimeout(() => {
              controller.abort();
              reject(new Error(`Timed out waiting for ${event}`));
            }, 15000);
            function finish(result) {
              clearTimeout(timer);
              controller.abort();
              result();
            }
            const options = { once: true, signal: controller.signal };
            video.addEventListener(event, () => finish(resolve), options);
            video.addEventListener('error', () => finish(() => reject(new Error('Walkthrough video could not load'))), options);
          });
        }
        const metadata = waitFor('loadedmetadata');
        video.load();
        await metadata;
        const seek = waitFor('seeked');
        video.currentTime = video.duration - 1;
        await seek;
        return { duration: video.duration, width: video.videoWidth, height: video.videoHeight, position: video.currentTime };
      });
      assert(media.duration > 149 && media.duration < 152, `Unexpected walkthrough duration ${media.duration}`);
      assert.deepEqual([media.width, media.height], [888, 694]);
      assert(Math.abs(media.position - (media.duration - 1)) < .1, 'The walkthrough must seek to its final chapter');
    }
    for (const image of await page.locator('.screenshot-grid img').all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate(image => image.decode());
    }
    assert.deepEqual(externalRequests,[], 'The page must not contact third-party services');
    assert.deepEqual(errors,[], `${width}: JavaScript/CSP/console errors`);
    // Chromium can cancel the remaining MP4 download once metadata is known.
    // The metadata and seek assertions above verify the media; other failures remain fatal.
    const unexpectedFailures = failedRequests.filter(failure => !(width === 1440 && failure === `${origin}/media/hiewbie-demo.mp4: net::ERR_ABORTED`));
    assert.deepEqual(unexpectedFailures,[], `${width}: failed network requests`);
    await context.close();
  }

  const context = await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:900}});
  const page = await context.newPage();
  await page.goto(origin);
  assert(await page.getByRole('heading',{level:1}).isVisible());
  assert((await page.locator('#build-command').textContent()).includes('cargo build --release --locked --package hiewbie'));
  assert(await page.locator('#hero-screen').isVisible());
  const missing = await page.goto(origin+'/missing-offset/');
  assert.equal(missing.status(),404);
  assert.match(await page.getByRole('heading',{level:1}).textContent(),/Offset\s*not found/);
  assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex');
  await page.screenshot({path:join(output,'404-mobile.png'),fullPage:true});
  await context.close();
  console.log('Browser checks passed: 320/390/768/1440 layouts; keyboard tabs; byte inspector; screenshot dialog; clipboard; real video; no third-party requests; no-JS content; real 404.');
} finally {
  await writeFile(join(output,'layout.json'),JSON.stringify(readings,null,2)+'\n');
  await browser?.close();
  await new Promise(done => server.close(done));
}
