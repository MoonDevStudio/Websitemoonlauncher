# Moon Launcher Website

Moon Launcher is a multi-page HTML, CSS, and JavaScript website that deploys to Vercel without a build command. Public pages fetch versions, dates, changelogs, and installers directly from GitHub Releases for `moonlaunchermc/moonlauncher`.

Windows, Linux, and Android builds are available from the website. Android is a beta build, with published ARM64 and ARMv7 APK assets.

## Pages

- `/home` — Home (canonical URL remains `/`)
- `/features` — feature status by platform
- `/download` — real GitHub release assets only
- `/documentation` — searchable installation, game management, modding, account, and troubleshooting guide
- `/changelog` — published release history
- `/faq` — accessible native FAQ disclosures
- `/about` — project background and independent-project disclaimer
- `/brand` — live design system; `/brand.md` serves the full brand standard
- `/admin/` — protected release upload dashboard

Shared presentation and behavior live in `assets/site.css` and `assets/site.js`. Product claims follow the public launcher README; unverified mod-loader support is not shown as confirmed.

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

For the simpler setup, create a fine-grained personal access token limited to `moonlaunchermc/moonlauncher` with **Contents: Read and write** permission. Set:

- `ADMIN_PASSWORD`: a unique, strong panel password.
- `GITHUB_TOKEN`: the fine-grained token. Store it only in Vercel, never in the website or Git. Use an expiration date and revoke it if it is no longer needed.

The token is held in browser memory only while the admin session is active, so use the narrowest repository permission available. Alternatively, create a GitHub App installed only on `moonlaunchermc/moonlauncher` with **Contents: Read and write**, and set `ADMIN_PASSWORD`, `GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID`, and `GITHUB_APP_PRIVATE_KEY` instead. App mode issues short-lived installation tokens.

The browser uploads files directly to a selected GitHub Release draft, avoiding serverless request-size limits. Publish the release from the admin panel to make assets public. GitHub's maximum release asset size is 2 GB per file.