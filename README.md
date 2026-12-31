# RWHS photo library

A read-only gallery with block, site, date, activity and record filters. The same collection supports one-photo downloads, site or block ZIPs, an all-photos ZIP and a delivery workbook. The viewer can rotate and zoom without changing any delivered file.

**Where to start**

Start with a synthetic photo collection and filter by site and date. Review access permissions and location metadata before sharing a gallery. Never commit private delivery archives or access credentials.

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

Every asset request passes through the Worker. Keep run_worker_first enabled. The Cloudflare library has one password field. Store these settings in a private JSON file outside Git.

- PORTAL_PASSWORD gives full gallery and file access. It also remains the Render frontend password.
- PREVIEW_PASSWORD gives access to the photo and site lists and existing WebP previews. The Worker denies original media, the full catalogue, ZIP layout and workbook.
- SESSION_KEY signs the session cookie. Generate it separately with at least 32 random bytes.
- FRONTEND_ORIGIN is the exact HTTPS Render origin, without a trailing slash.

Use distinct random ASCII passwords with at least 16 characters. Neither gallery password grants administrative access. Generate the Cloudflare pages with the main build or run `node access/prepare.cjs` after updating the access templates in an existing BUILD_DIR. Keep local secrets in ignored .dev.vars files.

```powershell
npx wrangler login
npx wrangler deploy --assets "$env:BUILD_DIR" --secrets-file "D:\private\secrets.json"
```

The public homepage shows the password form. Confirm signed-out file requests return 401 and preview requests for full files return 403. Sessions expire after about 30 minutes of inactivity. Sign out on shared devices. Rotating a role password invalidates that role's sessions. Rotating SESSION_KEY invalidates both. Viewers can still capture visible previews and read information printed on them. Browser controls discourage casual copying. There is no rate limit or additional watermark.

## Render static frontend

Connect the main branch as a static site with build command `npm ci --include=dev && node render/build.js` and publish directory `render-dist`. Set LIBRARY_URL to the HTTPS workers.dev URL. Set the matching FRONTEND_ORIGIN on the Worker. The Render build contains only the interface. The browser sends credentials directly to the fixed Worker origin over HTTPS. Credentials live in memory until the page closes or reloads. Use a regular browser with service workers enabled. The sign-in page also links to the direct Cloudflare library.

## Photo replacements on Cloudflare

Open a photo with full access, select **Replace photo**, compare the two images and choose **Save replacement**. Any full-password holder can do this. Reload other open tabs to see the latest version. Preview users can view the smaller image only. **Restore original** discards the current replacement and shows the delivered photo again.

The worker stores only the active replacement and a small preview in a SQLite Durable Object. Uploads are limited to 8 MiB each with an 800 MiB aggregate guard for active files and their previews. The record ID and archive path stay fixed. JPEG bytes, including the uploaded file's own EXIF, are kept. PNG and WebP uploads are converted to JPEG in the browser and lose embedded metadata. The Excel history, offline archives and Render portal remain snapshots of the original delivery. Download the updated ZIP for a local backup.

Keep the worker name, migrations and Durable Object binding across deployments. Run the Cloudflare preparation step after changes to the owner scripts. Use a fresh store if reusing record IDs for a different project.

## Downloads

Each full photo is stored once alongside a small preview. The browser verifies each full image with SHA-256 and streams the selected ZIP in the original order. Original paths, EXIF and archive timestamps are retained. The combined download contains block folders. Keep the tab open and use a current desktop browser for large downloads. A full download requests one file per photo and counts toward Worker request limits. Keep the source ZIPs as an offline backup. The repository contains no client data.

## Code reuse

The [MIT license](LICENSE) applies to original source code contributed by Priyanshu Bisht and participating collaborators who authorized this license. This grant excludes third-party code, artwork, media, fonts, model weights, datasets, personal documents and branding. Existing notices and attribution requirements remain in effect.
