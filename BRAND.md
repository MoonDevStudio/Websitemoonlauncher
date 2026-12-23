# Moon Launcher brand

The brand for Moon Launcher, written for agents and people. Read it before you design, build, or write anything. If this file and a request disagree, ask. If a rule is missing, follow the closest one and add the answer here.

The live guide is available at [/brand](/brand) and [/brand.md](/brand.md).

## Who it's for

1. Minecraft Java players choosing an official launcher build.
2. Current players checking platform support, release notes, or setup help.
3. Contributors looking for accurate project and feature information.

The site must make it easy to choose a platform, understand what that build supports, and find help without implying that desktop and Android are the same app.

## The idea in one line

**A moonlit field guide to Minecraft Java: a violet Moon mark, clear platform-specific release choices, and an original voxel world as the invitation.**

The site uses a near-black editorial canvas, quiet plum surfaces, fine borders, and generous spacing. Keep the existing violet Moon mark; use violet for key actions, selected states, links, and small annotations rather than glowing every surface.

## Voice

- Write in plain, direct English. Keep headings short and sentence case.
- Be welcoming, never pushy. Explain platform differences before asking people to install.
- Say "beta", "unverified", or "not documented" where it is true. Do not turn uncertainty into a promise.
- Say "latest published build for your platform" rather than implying one version applies to every platform.
- Do not promise "optimal" performance or a specific FPS. Performance depends on the device, game settings, version, and installed content.
- Use "Download", "Choose your platform", and "View release notes" for actions.
- Avoid unsupported superlatives, fake availability, fake reviews, and claims of official Mojang or Microsoft affiliation.

Examples:

- "Latest Minecraft Java builds, by platform."
- "Choose the official build for your device."
- "Desktop and Android releases are separate."
- "Check the release notes before installing."

## Color

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#090910` | Main page canvas |
| `--bg-soft` | `#101019` | Alternate dark canvas |
| `--surface` | `#12121c` | Main content surfaces |
| `--surface-raised` | `#1a1925` | Raised controls and panels |
| `--surface-soft` | `#211b2f` | Soft violet surface |
| `--ink` | `#f5f0ff` | Headlines and primary text |
| `--text` | `#ded8e8` | Default body text |
| `--muted` | `#b1aabe` | Supporting copy |
| `--subtle` | `#91899e` | Metadata and quiet labels |
| `--accent` | `#8b5cf6` | Moon mark violet and primary action |
| `--accent-light` | `#c4a9ff` | Links, labels, and accent text |
| `--accent-strong` | `#7652df` | Filled primary button |
| `--line` | `rgba(212, 197, 244, .13)` | Quiet borders |

Use violet to identify an action, selected state, or small annotation. Pair it with the dark canvas and high-contrast text. Content surfaces use quiet borders and minimal shadows, not a glow on every card. Keep release status visible in text; never communicate beta or availability by color alone.

## Type

- **Display and headings:** Space Grotesk, weights 500–600. Use tight tracking and sentence case.
- **Body:** Space Grotesk, weight 400–500. Standard body size 14–16px with 1.7 line height.
- **Metadata:** DM Mono, weight 400–500. Keep labels short and at least 10px.

| Role | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- |
| Hero | `clamp(54px, 6.25vw, 82px)` | 600 | `.99` | `-.065em` |
| Page title | `clamp(46px, 6vw, 72px)` | 600 | `1.04` | `-.05em` |
| Section title | `clamp(38px, 4.5vw, 58px)` | 600 | `1.04` | `-.05em` |
| Card title | `17–25px` | 600 | `1.2` | `-.02em` |
| Body | `14–16px` | 400 | `1.7–1.8` | normal |
| Metadata | `10–11px` | 400 | `1.5` | `.04–.12em` |

Do not shrink body copy to fit cards. Do not use uppercase for paragraphs or long headings. Keep metadata short and secondary.

## Layout

- Main content width: `1180px`; page gutters: `32px` on desktop and `16px` on narrow phones.
- Use an 8px spacing rhythm. Keep sections separated by 62–96px depending on viewport.
- Use 3 columns for broad feature collections, 2 columns for focused home-page evidence, and 1 column on small phones.
- Keep paragraphs to a readable measure. Use dividers for related steps and cards only when they help grouping.
- Cards use `20px` corners; compact controls use `10–12px`; primary buttons use `12px` corners; the hero artwork uses `30px`.
- Every page ends with the shared footer and links to the project, resources, and downloads.

## The signature element

The signature is the Moon mark paired with a restrained violet cue and a moonlit, block-built landscape. The home-page voxel scene is an original illustration, not a screenshot of the launcher. Keep its caption visible. Use it as an invitation to the game world, never as evidence of an in-app feature.

## Components

- `.site-header`: sticky, translucent near-black bar; active page has one violet indicator. Collapse to the menu button at `980px`.
- `.nav-download`: one filled violet action in the desktop navigation.
- `.button`: filled violet with a compact corner for the main action. `.button-secondary` is dark, quiet, and outlined. Keep no more than two adjacent hero actions.
- `.feature-card`: explain one capability with its platform scope. Keep unverified features explicitly marked.
- `.platform-card`: name the OS, architecture or package, current release, and official asset link.
- `.notice`: reserved for beta status, platform caveats, or safety notes.
- `.release-card`: show the actual version, date, notes, and available official assets.
- `.doc-section` and `.faq-item`: readable content surfaces; preserve native keyboard behavior.
- `.site-footer`: same grouping and language on every public page.
- `admin/index.html`: compact control-room layout using the same dark and violet tokens; keep success and error states distinct.

## Motion

Use short entrance and hover movement only to orient attention. Use the existing easing curve `cubic-bezier(.16, 1, .3, 1)` and keep transitions near `200ms`. The voxel scene may react gently to pointer movement; it must stop when the page is hidden and must not run for reduced-motion users. A static CSS scene remains the fallback.

The public pages share a quiet animated night sky: a small crescent moon, layered violet-white stars, and an occasional shooting star. Keep the sky behind content, low contrast, pointer-inert, and decorative; never place essential information in it. Pause it while the tab is hidden and whenever reduced motion is enabled. In reduced-motion mode, keep the same moon and stars as a static backdrop.

The Android maintenance card uses a slow violet orbit around its platform icon and a soft status pulse. Keep both animations exclusive to the Android card while it is under maintenance; reduced-motion users see a static icon and status.

## Imagery

The home-page example is the latest published release tag for each platform, followed by a path to the official download assets. The release tags are fetched from GitHub; do not hard-code a single "latest" version across platforms. The hero uses an original, generated moonlit voxel landscape to represent the Minecraft Java destination, with a visible note that it is illustrative and not an in-app screenshot. Do not create a fake launcher dashboard or claim that an illustration is a product capture.

Use only the Moon mark and original CSS/WebGL scene unless genuine first-party screenshots are added. The shared CSS night sky is ambience, not product imagery. On phones, keep the landscape and caption visible without shrinking controls. Reduced-motion mode hides the canvas and keeps its static CSS fallback. The home release strip must remain readable without JavaScript; show a clear loading or unavailable state when release data cannot be fetched.

Do not invent download counts, ratings, version support, security guarantees, or Android features. Read current build details from the public launcher repository or release notes.

## Accessibility

- Keep all text and controls readable at 320px and above. Do not use text smaller than 10px for essential labels.
- Keep visible keyboard focus, a skip link, semantic headings, descriptive links, and native `details` behavior.
- Include text for release and beta states. Never rely on color alone.
- Honor `prefers-reduced-motion`; keep the same information available in the static frame.
- Keep tap targets at least 44px where practical.

## Checklist before you ship

- [ ] Does the first screen say this is a Minecraft Java launcher and show the next useful action?
- [ ] Is each platform's release status and scope accurate?
- [ ] Is the hero scene clearly labeled as an illustration, not a product screenshot?
- [ ] Are all body copy and controls readable on desktop and phone?
- [ ] Does every page use the same header, navigation, and footer?
- [ ] Do download links point to official published release assets?
- [ ] Can every action be reached and understood by keyboard?
- [ ] Does reduced-motion mode preserve the scene and all information?
- [ ] Is the shared night sky decorative, low contrast, and static with reduced motion?
- [ ] Have unsupported features and claims been removed or labeled?

## Where things live

| Part | File |
| --- | --- |
| Color, typography, layout, and components | `assets/site.css` |
| Navigation, docs search, release rendering | `assets/site.js` |
| Original voxel illustration | `assets/voxel-world.js` |
| Home-page content and art caption | `index.html` |
| Platform downloads | `download.html` |
| Build-specific capabilities | `features.html` |
| Community streamers | `strimer-top-moonlauncher.html` |
| Protected release control room | `admin/index.html` |
| Shared visual standard | `BRAND.md` |

## References

These references informed techniques, not copied layouts or assets:

- [Linear](https://designtaste.wtf/sites/linear/): disciplined hierarchy and left-aligned product explanation.
- [Cursor](https://designtaste.wtf/sites/cursor/): strong product-first framing and restrained navigation.
- [Raycast](https://designtaste.wtf/sites/raycast/): clear download action and a distinct identity; its signature graphics were not reused.
- [Subframe](https://designtaste.wtf/sites/subframe/): let recognizable product evidence explain a tool; its light palette and layout were not reused.
- [Huly](https://designtaste.wtf/sites/huly/): make a product visual the focus, while avoiding its large glow treatment.
- [Payload](https://designtaste.wtf/sites/payload/): layer interface detail with clear copy; its proprietary interface and background were not reused.
- [Resend](https://designtaste.wtf/sites/resend/): calm dark surfaces and explicit technical details.

The dark-canvas update keeps Moon's violet mark and uses the public launcher repository and GitHub Releases as sources of truth. The existing information hierarchy remains direct and platform-specific: a clear Minecraft Java headline, live release tags, and official download actions. Reference sites informed hierarchy and restrained dark surfaces only; their assets, copy, and brand systems were not reused. Check rendered desktop and phone pages before release.
