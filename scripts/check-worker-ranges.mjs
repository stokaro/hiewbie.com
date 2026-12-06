#!/usr/bin/env node
import assert from 'node:assert/strict';
import { stat } from 'node:fs/promises';
import worker from '../worker.js';

const videoURL = 'https://hiewbie.com/media/hiewbie-demo.mp4';
const bytes = Uint8Array.from({ length: 32 }, (_, index) => index);
const etag = '"recording-v1"';
let lastAssetRequest;
let exposeLength = true;
// Cloudflare Assets ignores Range and returns the complete file with 200.
// Preconditions still run before ranges; the Worker must preserve their result.
const env = { ASSETS: { async fetch(request) {
  lastAssetRequest = request;
  const headers = { 'Content-Type': 'video/mp4', 'ETag': etag, 'Cache-Control': 'public, max-age=0, must-revalidate' };
  if (exposeLength) headers['Content-Length'] = String(bytes.length);
  if (request.headers.get('If-None-Match') === etag) return new Response(null, { status: 304, headers });
  if (request.headers.has('If-Match') && request.headers.get('If-Match') !== etag) return new Response('Precondition failed', { status: 412 });
  return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers });
} } };
async function fetch(range, options = {}) {
  const { url = videoURL, method = 'GET', headers = {} } = options;
  return worker.fetch(new Request(url, { method, headers: { ...(range === undefined ? {} : { Range: range }), ...headers } }), env);
}
const cases = [
  ['bytes=0-1', 0, 1], // Safari's initial media probe.
  ['bytes=8-15', 8, 15],
  ['bytes=28-', 28, 31],
  ['bytes=-4', 28, 31],
  ['bytes=-100', 0, 31],
  ['bytes=30-999999999999999999999999999', 30, 31],
];
for (const includeLength of [false, true]) {
  exposeLength = includeLength;
  for (const [range, first, last] of cases) {
    const response = await fetch(range);
    assert.equal(response.status, 206, `${range}, Content-Length exposed=${includeLength}: expected partial content from Assets`);
    assert.equal(response.headers.get('Content-Range'), `bytes ${first}-${last}/${bytes.length}`);
    assert.equal(response.headers.get('Content-Length'), String(last - first + 1));
    assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
    assert.equal(response.headers.get('Content-Type'), 'video/mp4');
    assert.equal(response.headers.get('ETag'), etag);
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes.slice(first, last + 1));
    assert.equal(lastAssetRequest.headers.get('Range'), null, 'Fetch the complete asset before slicing it');
  }
}
for (const range of ['bytes=32-', 'bytes=999999999999999999999999999-', 'bytes=-0']) {
  const response = await fetch(range);
  assert.equal(response.status, 416, range);
  assert.equal(response.headers.get('Content-Range'), 'bytes */32');
  assert.equal(response.headers.get('Content-Length'), '0');
  assert.equal((await response.arrayBuffer()).byteLength, 0);
}
for (const range of [undefined, 'bytes=not-a-range', 'items=0-1', 'bytes=0-1,4-5', 'bytes=-', 'bytes=9-8']) {
  const response = await fetch(range);
  assert.equal(response.status, 200, `Ignore unsupported or malformed range: ${range}`);
  assert.equal(response.headers.get('Content-Range'), null);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
}
const head = await fetch('bytes=0-1', { method: 'HEAD' });
assert.equal(head.status, 200, 'Range has no semantics for HEAD');
assert.equal(head.headers.get('Content-Length'), '32');
assert.equal(head.headers.get('Content-Range'), null);
assert.equal((await head.arrayBuffer()).byteLength, 0);
const unmodified = await fetch('bytes=0-1', { headers: { 'If-None-Match': etag } });
assert.equal(unmodified.status, 304, 'Conditional cache result must take precedence');
assert.equal((await unmodified.arrayBuffer()).byteLength, 0);
assert.equal(lastAssetRequest.headers.get('If-None-Match'), etag);
const failedPrecondition = await fetch('bytes=0-1', { headers: { 'If-Match': '"old"' } });
assert.equal(failedPrecondition.status, 412);
assert.equal(await failedPrecondition.text(), 'Precondition failed');
const matchingValidator = await fetch('bytes=0-1', { headers: { 'If-Range': etag } });
assert.equal(matchingValidator.status, 206);
assert.equal(lastAssetRequest.headers.get('If-Range'), null);
await matchingValidator.arrayBuffer();
for (const validator of ['"old"', 'W/"recording-v1"', 'Sun, 06 Dec 2026 10:00:00 GMT']) {
  const response = await fetch('bytes=0-1', { headers: { 'If-Range': validator } });
  assert.equal(response.status, 200, 'Do not combine bytes from an unverified representation');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
}
const otherAsset = await fetch('bytes=0-1', { url: 'https://hiewbie.com/media/hiewbie-demo.gif' });
assert.equal(otherAsset.status, 200, 'Only the bundled MP4 gets range handling');
assert.equal(otherAsset.headers.get('Accept-Ranges'), null);
assert.equal(lastAssetRequest.headers.get('Range'), 'bytes=0-1');
await otherAsset.arrayBuffer();
const preview = await fetch('bytes=0-1', { url: 'https://hiewbie-site.example.workers.dev/media/hiewbie-demo.mp4?preview=1' });
assert.equal(preview.status, 206);
assert.equal(preview.headers.get('X-Robots-Tag'), 'noindex');
assert.match(preview.headers.get('Content-Security-Policy'), /media-src 'self'/);
await preview.arrayBuffer();

// Normal GET, HEAD and failed If-Range validators keep the response streaming,
// even when Assets doesn't expose a length. Only valid GET ranges buffer bytes.
let bufferCalls = 0;
const streamingEnv = { ASSETS: { async fetch(request) {
  const response = new Response(request.method === 'HEAD' ? null : bytes, { headers: { 'Content-Type': 'video/mp4', ETag: etag } });
  const read = response.arrayBuffer.bind(response);
  response.arrayBuffer = () => { bufferCalls++; return read(); };
  return response;
} } };
for (const options of [
  {},
  { method: 'HEAD', headers: { Range: 'bytes=0-1' } },
  { headers: { Range: 'bytes=invalid' } },
  { headers: { Range: 'bytes=0-1', 'If-Range': '"old"' } },
]) {
  const response = await worker.fetch(new Request(videoURL, options), streamingEnv);
  assert.equal(response.status, 200);
  assert.equal(bufferCalls, 0, 'Non-range responses must remain streamed');
  assert.equal(response.headers.get('Accept-Ranges'), 'bytes');
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), options.method === 'HEAD' ? new Uint8Array() : bytes);
}

// Keep the full-file buffer bounded to this small recording. A larger video
// needs a streaming implementation or media storage with native range support.
const file = await stat(new URL('../public/media/hiewbie-demo.mp4', import.meta.url));
assert(file.size <= 4 * 1024 * 1024, 'Bundled walkthrough exceeds the Worker range-buffer limit');
const oversized = await worker.fetch(new Request(videoURL, { headers: { Range: 'bytes=0-1' } }), {
  ASSETS: { async fetch() { return new Response(bytes, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(4 * 1024 * 1024 + 1) } }); } },
});
assert.equal(oversized.status, 200, 'Do not buffer a video larger than the explicit limit');
assert.equal(oversized.headers.get('Accept-Ranges'), null);
await oversized.arrayBuffer();
console.log('Worker ranges passed with and without Content-Length: partial bytes, 416, streamed GET/HEAD, conditional requests, narrow scope, and buffer limit.');
