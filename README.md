# hiewbie.com

The public product website for [hiewbie](https://github.com/stokaro/hiewbie), an
open-source, cross-platform terminal hex editor and disassembler.

**Website:** [hiewbie.com](https://hiewbie.com) ·
[Build checks](https://github.com/stokaro/hiewbie.com/actions/workflows/check.yml)

## Architecture

Like [ptah.run](https://github.com/stokaro/ptah.run), this site uses Astro 7.5.3
to produce a static directory of HTML, CSS, JavaScript and media. It has no
application server, database, analytics, or external font dependency. The Worker
uses cached public GitHub release metadata to show the latest stable version. The design is independent of ptah.run. The documentation is
[docs.hiewbie.com](https://docs.hiewbie.com/), which the product repository builds
and publishes.

Node.js 24 or later is required.

```sh
npm ci
npm run dev
```

Production build and local preview:

```sh
npm run build
npm run preview
```

The production output is `dist/`.

## Source layout

- `src/pages/index.astro`: the product page and semantic content.
- `src/layouts/Base.astro`: common metadata, fonts, and document structure.
- `src/pages/404.astro`: a custom not-found page.
- `src/styles/site.css`: responsive layout and visual system.
- `src/scripts/site.js`: screenshot tabs, sample ELF byte explorer, screenshot
  dialog, source-build platform tabs, and accessible clipboard feedback.
- `public/media/`: actual hiewbie screenshots and the README walkthrough.
- `public/fonts/`: self-hosted Instrument Sans and IBM Plex Mono with OFL texts.

The gallery screenshots are lossless crops of the native recording in the
product repository. The walkthrough is a newer native macOS capture with a
matching poster, MP4, and GIF. The player provides pause, seek, and fullscreen
controls. Playback starts on request. See `public/media/SOURCES.md` for each
capture’s source and reproduction steps.

The byte explorer is an explicitly labelled illustrative ELF64 header, not a
browser build of the editor. It processes no files and makes no network calls.

## Product copy

Current capabilities are verified against the product README. Full HIEW
parity, HEM compatibility, and a general-purpose plugin runtime are identified
as roadmap goals. The install area names the current release and leads to the
stable GitHub release for its files and the latest documentation for installation.
The static page keeps both links available when release metadata is unavailable.
The block below it has direct
links to the [nightly build](https://github.com/stokaro/hiewbie/releases/tag/nightly).
The stable and nightly links update independently, with no site rebuild needed.

## Accessibility and motion

The page provides a skip link, visible focus, native dialog semantics, labelled
tab lists with arrow-key navigation, polite status announcements, and readable
content without JavaScript. The screenshots and build commands are static HTML.
Optional interactions enhance them. The real screencast has native controls
and no autoplay. CSS honours `prefers-reduced-motion`.

## License

MIT. The screenshots and recording are from the MIT-licensed hiewbie project.
Bundled fonts retain their SIL Open Font License notices.

## Deployment and validation

Cloudflare Workers Builds deploys the `main` branch of `stokaro/hiewbie.com` to
the `hiewbie-site` Worker. The build command is `npm run build && npm run check`;
the deploy command is `npx wrangler deploy`, with `/` as the root directory.
Use Node.js 24. Dependencies are locked in `package-lock.json`. The Cloudflare
Git integration supplies deployment credentials; no API token is committed
to this repository or required in GitHub Actions.

The installed **Cloudflare Workers and Pages** GitHub App must include
`stokaro/hiewbie.com` in its selected repositories. Public read access alone
can support an initial clone, but the explicit repository connection is
required for automatic builds and deployment checks. Keep production builds
enabled for `main`; other branches use `npx wrangler preview`.

`wrangler.jsonc` binds both `hiewbie.com` and `www.hiewbie.com`. `worker.js`
redirects HTTP and `www` to `https://hiewbie.com`, preserving path and query,
then adds security headers and serves the static build through `ASSETS`. `/docs` and
the paths below it redirect to `https://docs.hiewbie.com`.
The bundled MP4 has explicit byte-range handling for playback and seeking
in browsers that require partial-content responses.
Missing paths return the custom page with HTTP 404. Preview hostnames stay
available for testing and send `X-Robots-Tag: noindex`.

Changes go through pull requests to the protected `main` branch. The GitHub
Actions job `Check` builds the site and verifies local links/assets, canonical
redirects, CSP, real 404s, responsive layout, keyboard interactions, screenshots,
clipboard, and the recorded media. It retains browser screenshots as artifacts.
Cloudflare publishes automatically after a change reaches `main`.

```sh
npm run build
npm run check
npx playwright install chromium
npm run check:browser
```

Browser checks use a local test adapter for the static asset binding and the
actual Worker response headers. Production DNS, TLS and Cloudflare delivery
are checked against the real deployed domain during release verification.
For a full Cloudflare development preview, run `npx wrangler dev`.
