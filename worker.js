import { latestReleaseLabel } from './src/latest-release.js';

/**
 * Astro writes the complete site to dist/. This Worker adds canonical redirects
 * and response headers. Cloudflare's ASSETS binding serves files and 404s;
 * the bundled MP4 also needs explicit byte ranges for Safari media requests.
 */
const securityHeaders = Object.freeze({
  'Content-Security-Policy': [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
});

const videoPath = '/media/hiewbie-demo.mp4';
const maxVideoBytes = 4 * 1024 * 1024;

// Unsupported/malformed or multipart ranges fall back to a normal 200.
// Large decimal offsets are clamped or rejected before any buffer slicing.
function parseRange(value) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value?.trim() || '');
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    return { suffix: Number(match[2]) };
  }
  const first = Number(match[1]);
  const requestedLast = match[2] ? Number(match[2]) : Infinity;
  if (requestedLast < first) return null;
  return { first, last: requestedLast };
}

async function serveVideoRange(request, response) {
  if (
    response.status !== 200 ||
    Number(response.headers.get('Content-Length')) > maxVideoBytes ||
    response.headers.get('Content-Type')?.split(';')[0].trim() !== 'video/mp4' ||
    (response.headers.has('Content-Encoding') && response.headers.get('Content-Encoding') !== 'identity')
  ) return response;

  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const range = request.method === 'GET' ? parseRange(request.headers.get('Range')) : null;
  const ifRange = request.headers.get('If-Range');
  const etag = response.headers.get('ETag');
  // Assets supplies a strong ETag, not Last-Modified. Unknown dates and weak or
  // changed validators must receive the full file instead of mixed versions.
  const validatorMatches = !ifRange || (etag?.startsWith('"') && ifRange.trim() === etag);
  if (!range || !validatorMatches) {
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
  // This is deliberately limited to the small, checked-in walkthrough. The
  // build regression enforces the same 4 MiB limit before a deployment. Assets
  // need not expose Content-Length inside the Worker, so use the actual bytes.
  const content = await response.arrayBuffer();
  const length = content.byteLength;
  if (length > maxVideoBytes) {
    headers.delete('Accept-Ranges');
    headers.set('Content-Length', String(length));
    return new Response(content, { status: 200, headers });
  }
  const first = range.suffix === undefined ? range.first : Math.max(0, length - range.suffix);
  const last = range.suffix === undefined ? Math.min(range.last, length - 1) : length - 1;
  if (first >= length) {
    headers.set('Content-Range', `bytes */${length}`);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${first}-${last}/${length}`);
  headers.set('Content-Length', String(last - first + 1));
  return new Response(content.slice(first, last + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (
      url.hostname === 'www.hiewbie.com' ||
      (url.hostname === 'hiewbie.com' && url.protocol === 'http:')
    ) {
      url.hostname = 'hiewbie.com';
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 308);
    }

    if (url.hostname === 'hiewbie.com' && /^\/docs(\/|$)/.test(url.pathname)) {
      // A path such as //example.com must not become a host.
      const target = new URL('https://docs.hiewbie.com/');
      target.pathname = url.pathname.slice('/docs'.length);
      target.search = url.search;
      return Response.redirect(target.toString(), 308);
    }

    const isVideo = url.pathname === videoPath && ['GET', 'HEAD'].includes(request.method);
    let assetRequest = request;
    if (isVideo && request.headers.has('Range')) {
      const assetHeaders = new Headers(request.headers);
      assetHeaders.delete('Range');
      assetHeaders.delete('If-Range');
      assetRequest = new Request(request, { headers: assetHeaders });
    }
    if (request.method === 'GET' && url.pathname === '/') {
      const assetHeaders = new Headers(assetRequest.headers);
      assetHeaders.delete('If-None-Match');
      assetHeaders.delete('If-Modified-Since');
      assetRequest = new Request(assetRequest, { headers: assetHeaders });
    }
    let response = await env.ASSETS.fetch(assetRequest);
    if (isVideo) response = await serveVideoRange(request, response);
    const isHome = request.method === 'GET' && url.pathname === '/' && response.status === 200 &&
      response.headers.get('Content-Type')?.startsWith('text/html');
    if (isHome && typeof HTMLRewriter === 'function') {
      const label = await latestReleaseLabel();
      if (label) {
        response = new HTMLRewriter()
          .on('[data-latest-release]', { element: (element) => element.setInnerContent(label) })
          .transform(response);
      }
    }
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
    if (isHome) {
      headers.delete('ETag');
      headers.delete('Last-Modified');
      headers.set('Cache-Control', 'no-cache');
    }
    if (url.protocol === 'https:') headers.set('Strict-Transport-Security', 'max-age=31536000');
    if (url.hostname.endsWith('.workers.dev')) headers.set('X-Robots-Tag', 'noindex');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
