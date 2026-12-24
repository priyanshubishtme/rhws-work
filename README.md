# RWHS photo library

A read-only gallery with block, site, date, activity and record filters. The same collection supports one-photo downloads, site or block ZIPs, an all-photos ZIP and a delivery workbook. The viewer can rotate and zoom without changing any delivered file.

## Prepare a private delivery

Use Node 22.13 or newer. Run these commands in PowerShell. Keep the four block archives and RWHS Delivery History.xlsx together outside the repository. The input must consist of ordinary stored ZIP entries, with one block per archive and paths like Block/Site/Activity/REC123.jpg. A private data/catalog.json file can provide an array named photos containing path, checksum, site, activity, time, edits, changed and note fields. The generated index uses the ZIP path and leaves missing register dates blank if that catalog is absent.

```powershell
npm ci
npm test
npm run prepare:delivery -- "D:\path\to\delivery"
$env:BUILD_DIR="D:\path\to\empty-output"
npm run build
node verify.js
npm start
```

The local preview listens on loopback port 3010 without authentication. Use a fresh empty output directory for each new build. The verification command needs temporary disk space for one full ZIP. It checks each reconstructed block against the supplied digest and reads each site and all-photos archive independently.

## Cloudflare Worker

The Worker serves the private assets. Every asset request runs through the Worker first. Keep run_worker_first enabled. The shared Basic login uses username client and a random ASCII password of at least 16 characters. Keep the PORTAL_PASSWORD secret in a private JSON object outside Git. When hosting the frontend on Render, also set FRONTEND_ORIGIN to the exact HTTPS Render origin with no trailing slash. Use one production secret file containing both keys and keep .dev.vars for local testing only.

```powershell
npx wrangler login
npx wrangler deploy --assets "$env:BUILD_DIR" --secrets-file "D:\private\secrets.json"
```

Verify that unauthenticated requests return 401 for the homepage, report and media. Check the authenticated view and downloads before sharing the URL. Treat files on the user's device as private copies. A shared password provides the same access to the full report and all photos to every person who has it. Rotate the Worker secret to revoke that access.

## Render static frontend

Connect the main branch as a static site with build command `npm ci --include=dev && node render/build.js` and publish directory `render-dist`. Set LIBRARY_URL to the HTTPS workers.dev URL. Set the matching FRONTEND_ORIGIN on the Worker. The Render build contains only the interface. The browser sends credentials directly to the fixed Worker origin over HTTPS. Credentials live in memory until the page closes or reloads. Use a regular browser with service workers enabled. The sign-in page also links to the direct Cloudflare library.

## Downloads

Each full photo is stored once alongside a small preview. The browser verifies each full image with SHA-256 and streams the selected ZIP in the original order. Original paths, EXIF and archive timestamps are retained. The combined download contains block folders. Keep the tab open and use a current desktop browser for large downloads. A full download requests one file per photo and counts toward Worker request limits. Keep the source ZIPs as an offline backup. The repository contains no client data.

