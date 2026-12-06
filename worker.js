/**
 * Astro writes the complete site to dist/. This Worker adds canonical redirects
 * and response headers; Cloudflare's ASSETS binding serves the files and 404s.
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

    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
    if (url.protocol === 'https:') headers.set('Strict-Transport-Security', 'max-age=31536000');
    if (url.hostname.endsWith('.workers.dev')) headers.set('X-Robots-Tag', 'noindex');

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
