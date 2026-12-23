# Moon Launcher Website

Moon Launcher is a multi-page HTML, CSS, and JavaScript website that deploys to Vercel without a build command. Public pages load versions, dates, changelogs, and installers through server-side Vercel functions that access GitHub Releases for `moonlaunchermc/moonlauncher`.

Windows, Linux, and Android builds are available from the website. Android is a beta build, with published ARM64 and ARMv7 APK assets.

## Pages

- `/home` — Home (canonical URL remains `/`)
- `/features` — feature status by platform
- `/download` — real GitHub release assets, with scheduled maintenance status
- `/documentation` — searchable installation, game management, modding, account, and troubleshooting guide
- `/changelog` — published release history
- `/faq` — accessible native FAQ disclosures
- `/about` — project background and independent-project disclaimer
- `/strimer-top-moonlauncher` — Moon Launcher streamers and their TikTok profiles
- `/brand` — live design system; `/brand.md` serves the full brand standard
- `/admin/` — protected release upload dashboard

Shared presentation and behavior live in `assets/site.css` and `assets/site.js`. Product claims follow the public launcher README; unverified mod-loader support is not shown as confirmed.

Scheduled download availability is configured in `lib/download-maintenance.js`. Windows and Linux downloads resume at the configured time; Android APKs remain under maintenance until the platform status changes. The status endpoint drives the website UI, and the download endpoint enforces each platform's availability server-side.

The public Download page currently provides release downloads only. It has no VirusTotal lookup, file-upload, or scan controls, and visiting the page does not upload files or trigger scan emails.

## Automatic download abuse protection

The release-download endpoint can count requests per client IP using Vercel's `x-forwarded-for` header and persistent Upstash Redis storage. The rules are:

- More than 20 download requests in 10 minutes, or more than 10 malformed/nonexistent release or asset requests in 5 minutes, counts as one violation.
- A violation blocks that IP for 24 hours. Three violations within 7 days create a permanent ban.
- IP addresses are HMAC-hashed before being stored; raw addresses are not written to Redis. This detects request patterns only—it cannot tell whether somebody copies a file after downloading it.

Enable the protection by setting `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, and a random `DOWNLOAD_IP_HASH_SECRET` of at least 32 characters in Vercel, then redeploy. Without all three settings the protection is inactive and downloads continue normally. If the settings are incomplete or Redis is unavailable after enabling, downloads fail closed with HTTP 503 rather than silently bypassing the protection. Rotating the hash secret resets existing bans and strike history.

## Local preview

Run a static server from the repository root, for example:

```sh
python3 -m http.server 4173
```

Open `http://localhost:4173`. The serverless admin login endpoint requires Vercel environment configuration; a static local server cannot upload release assets.

## Manual screenshots

When browser automation is unavailable, start the local server above and open `http://localhost:4173` in Chrome or Edge. Open DevTools, enable the device toolbar, and set the viewport to `1440 × 900` for desktop or `390 × 844` for mobile. Use the DevTools command menu and select **Capture full size screenshot**. Repeat on `/download.html`, `/docs.html`, and `/features.html` if page screenshots are needed. Save genuine captures under `screenshots/`; do not use the design reference as a screenshot.

## Deploy to Vercel

Import this repository into Vercel, use the **Other** framework preset, and leave the build command empty. Vercel serves the static pages and deploys the Node.js handlers under `api/`. The production domain is `moonlauncher.devs.surf`; the robots and sitemap routes publish that domain as the canonical host.

## Configure admin uploads

Choose one GitHub authentication method. Add the required variables to Vercel's **Production** environment, then redeploy.

The release listing and download endpoints read `GITHUB_TOKEN` in Vercel; existing `MOON_GITHUB_TOKEN` or `moon_github_token` variables are also supported. Create a fine-grained personal access token limited to `moonlaunchermc/moonlauncher` with **Contents: Read-only** permission for downloads. If the admin dashboard must upload and publish releases too, it needs **Contents: Read and write**. Set:

- `GITHUB_TOKEN`: the fine-grained token. Store it only in Vercel, never in the website or Git. Use an expiration date and revoke it if it is no longer needed.
- `ADMIN_PASSWORD`: a unique, strong panel password (only required for admin uploads).
- `ADMIN_GITHUB_TOKEN`: a separate fine-grained token limited to `MoonDevStudio/Websitemoonlauncher`, with **Contents: Read and write** permission. It enables the Admin panel to add and remove streamer profiles and upload their photos. The server verifies repository access and write permission after admin login, then returns the token for that browser session only. `WEBSITE_GITHUB_TOKEN` remains a fallback for existing Vercel setups.

Never commit a GitHub token or keep it in a public asset folder. Add it to the Vercel **Production** environment as `ADMIN_GITHUB_TOKEN`, redeploy, then log out and back into the admin panel. Local secret file `foto-website/moon-key.txt` is ignored by Git and must not be uploaded or committed.

Public release pages receive published release metadata; private release assets are streamed through a Vercel function. Alternatively, the admin dashboard can use a GitHub App installed only on `moonlaunchermc/moonlauncher` with **Contents: Read and write**, and set `ADMIN_PASSWORD`, `GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID`, and `GITHUB_APP_PRIVATE_KEY`.

The browser uploads files directly to a selected GitHub Release draft, avoiding serverless request-size limits. Publish the release from the admin panel to make assets public. GitHub's maximum release asset size is 2 GB per file.

Streamer profile data is stored in `data/streamers.json`; uploaded images go to `foto-website/`. Admin changes commit to the website repository's `main` branch and appear publicly after the Vercel deployment finishes. After saving or removing a profile, the panel checks the public streamer data for up to 45 seconds and distinguishes a completed deployment from a change still waiting on Vercel; do not retry a save that was already committed to `main`. The panel automatically assigns the next streamer position and role; removing a profile does not renumber existing profiles. If an admin leaves the description blank, the public page generates one from the supplied name, role, photo, and TikTok username; it does not invent biography, stream schedule, content type, or audience statistics. Streamer photo cleanup after profile removal is manual.

## Configure TikTok follower counts

Follower counts use TikTok's official user-info API. They remain unavailable until a TikTok Developer app is approved for Login Kit, TikTok API/Display API, and the `user.info.stats` scope. Each streamer must then authorize their own account; the callback verifies the TikTok username against the profile before saving anything. Never ask streamers to share their TikTok passwords.

Set these values in the Vercel **Production** environment, then redeploy:

- `TIKTOK_CLIENT_KEY` and `TIKTOK_CLIENT_SECRET`: credentials from the approved TikTok Developer app.
- `TIKTOK_REDIRECT_URI`: `https://moonlauncher.devs.surf/api/tiktok/callback`. Register this exact HTTPS URI in the TikTok app.
- `TIKTOK_STATE_SECRET`: a random secret of at least 32 characters for OAuth state signatures.
- `TIKTOK_TOKEN_ENCRYPTION_KEY`: a separate random secret of at least 32 characters for encrypting TikTok tokens.
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`: the Upstash REST database used to store encrypted authorization tokens and cached public counts.

Generate each secret locally with `openssl rand -hex 32`; add the output only to Vercel, never to Git or chat. Once the app is approved and deployed, send each account owner their matching authorization link:

- Izameiru: `https://moonlauncher.devs.surf/api/tiktok/authorize?account=izameiru`
- Masyogbae: `https://moonlauncher.devs.surf/api/tiktok/authorize?account=masyogbae`

The page checks for updated counts when it loads and polls while open. TikTok results are cached for one hour to avoid unnecessary API requests, so this is periodic rather than second-by-second live data. If the TikTok app or an account has not been approved/connected, the page shows that the count is unavailable instead of inventing one.

## Configure VirusTotal scans and email reports

The optional scan service remains unavailable until all required values are set in Vercel and the deployment is redeployed. Add:

- `VIRUSTOTAL_API_KEY`: a VirusTotal API key with file-upload and report-read access under the account's plan.
- `RESEND_API_KEY`: API key for the Resend account.
- `RESEND_FROM_EMAIL`: sender address on a domain verified with Resend.
- `SCAN_REPORT_EMAIL`: private recipient address for scan reports; it is not exposed to the browser.
- `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`: a Cloudflare Turnstile widget configured for the production website hostname.
- `SCAN_JOB_SECRET`: a cryptographically random secret of at least 32 characters for signing temporary scan jobs.

The existing `GITHUB_TOKEN` must be able to read release metadata. Never put these credentials in frontend files or send them over chat. Scans are limited to the latest published platform release and require the selected file to match GitHub's published SHA-256 digest. The browser submits the file directly to VirusTotal only after the user checks the consent box. VirusTotal can share uploaded files and reports with its security community. Keep the download page open while it polls for results and sends the email. VirusTotal quotas and file-size limits depend on the account; the browser's local hashing limit is 256 MiB.