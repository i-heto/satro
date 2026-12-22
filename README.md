# Satro — deployed front end

A copy of this site's front end exactly as it was served on 2026-12-22, moved out of Cloudflare Pages and into GitHub so the project can be worked on again.

## Where it lives

- **Live:** https://satro.cc.cd/
- **Cloudflare Pages project:** `satro`
- **pages.dev address:** https://satro.pages.dev/
- **Fetched:** 2026-12-22, Africa/Cairo (all times 16:57-17:05)
- **Files:** 136 (1,807,928 bytes)

## What this is

Arabic programming and school-curriculum lessons, one static page per lesson.

## What is not here

The lesson list is static in the deployment, but any progress/account API it calls runs in the backend with a D1 database called satro. None of it is here.

Cloudflare Pages deployments for this project were **direct uploads**, not builds from a Git repository. Cloudflare therefore only ever held the finished output, and it does not give the source back. Anything that ran on the server side has to be rewritten from scratch; this folder is the browser-side half only.

## How it was collected

- Every file was fetched over HTTPS from the live domain, following links, script/style tags, images, fonts and manifest references on the same host, and written to the same path it is served at.
- Query strings such as `app.js?v=68` are cache-busters for the same file; the file is stored once, at its plain path, and the HTML that references it is unchanged.
- Every saved file was fetched a second time and its SHA-256 compared; the results are in `FILES.md` and in `site-manifest.json` (next to this README).
- Nothing in Cloudflare was changed, deployed or deleted.

## Files

See [FILES.md](FILES.md) for every path with its size and SHA-256.

