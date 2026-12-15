# Moon Launcher brand

The brand for Moon Launcher, written for agents and people. Read it before you design, build, or write anything. If this file and a request disagree, ask. If a rule is missing, follow the closest one and add the answer here.

The live guide is available at [/brand](/brand) and [/brand.md](/brand.md).

## Who it's for

1. Minecraft Java players choosing an official launcher build.
2. Current players checking platform support, release notes, or setup help.
3. Contributors looking for accurate project and feature information.

The site must make it easy to choose a platform, understand what that build supports, and find help without implying that desktop and Android are the same app.

## The idea in one line

**A warm, light field guide to Minecraft Java: a violet Moon mark, straightforward platform choices, and an original voxel world as the invitation.**

The site uses a light editorial canvas and generous white surfaces instead of the previous dark dashboard look. Keep the violet brand mark and use violet only for key actions, selected states, and small details.

## Voice

- Write in plain, direct English. Keep headings short and sentence case.
- Be welcoming, never pushy. Explain platform differences before asking people to install.
- Say "beta", "unverified", or "not documented" where it is true. Do not turn uncertainty into a promise.
- Use "Download", "Choose your platform", and "View release notes" for actions.
- Avoid unsupported superlatives, fake availability, fake reviews, and claims of official Mojang or Microsoft affiliation.

Examples:

- "A clearer path to your next world."
- "Choose the official build for your device."
- "Desktop and Android releases are separate."
- "Check the release notes before installing."

## Color

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#f6f3eb` | Warm page canvas |
| `--bg-soft` | `#eeece4` | Quiet alternate canvas |
| `--surface` | `#fffefa` | Main content surfaces |
| `--surface-raised` | `#ffffff` | Raised controls and panels |
| `--surface-soft` | `#f0ecf7` | Soft violet surface |
| `--ink` | `#211b2c` | Headlines and primary text |
| `--text` | `#40394a` | Default body text |
| `--muted` | `#665f70` | Supporting copy |
| `--subtle` | `#746e7c` | Metadata and quiet labels |
| `--accent` | `#8b5cf6` | Moon mark violet and primary action |
| `--accent-light` | `#6341bb` | Accessible links, labels, and accent text |
| `--accent-strong` | `#6b46d0` | Filled primary button |

Use violet to identify an action, selected state, or small annotation. Pair it with dark text and a warm light canvas. Cards use quiet borders and restrained shadows, not a glow on every surface. Keep state copy visible; never communicate beta or availability by color alone.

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

- Main content width: `1180px`; page gutters: `32px` minimum on desktop and `16px` on narrow phones.
- Use an 8px spacing rhythm. Keep sections separated by 62–96px depending on viewport.
- Use 3 columns for broad feature collections, 2 columns for focused home-page evidence, and 1 column on small phones.
- Keep paragraphs to a readable measure. Use dividers for related steps and cards only when they help grouping.
- Cards use `20px` corners; compact controls use `10–12px`; primary buttons use `12px` corners; the hero artwork uses `30px`.
- Every page ends with the shared footer and links to the project, resources, and downloads.

## The signature element

The signature is the Moon mark paired with a restrained violet cue and a daylight, block-built landscape. The home-page voxel scene is an original illustration, not a screenshot of the launcher. Keep its caption visible. Use it as an invitation to the game world, never as evidence of an in-app feature.

## Components

- `.site-header`: sticky, translucent warm-white bar; active page has one violet indicator. Collapse to the menu button at `980px`.
- `.nav-download`: one filled violet action in the desktop navigation.
- `.button`: filled violet with a compact square corner for the main action. `.button-secondary` is white, quiet, and outlined. Keep no more than two adjacent hero actions.
- `.feature-card`: explain one capability with its platform scope. Keep unverified features explicitly marked.
- `.platform-card`: name the OS, architecture or package, current release, and official asset link.
- `.notice`: reserved for beta status, platform caveats, or safety notes.
- `.release-card`: show the actual version, date, notes, and available official assets.
- `.doc-section` and `.faq-item`: readable content surfaces; preserve native keyboard behavior.
- `.site-footer`: same grouping and language on every public page.
- `admin/index.html`: compact control-room layout using the same light and violet tokens; keep success and error states distinct.

## Motion

Use short entrance and hover movement only to orient attention. Use the existing easing curve `cubic-bezier(.16, 1, .3, 1)` and keep transitions near `200ms`. The voxel scene may react gently to pointer movement; it must stop when the page is hidden and must not run for reduced-motion users. A static CSS scene remains the fallback.

## Imagery

The home-page example is the path from an official platform build to a Minecraft Java setup. The hero uses an original, generated daylight voxel landscape to represent the destination, with a visible note that it is illustrative and not an in-app screenshot. Do not create a fake launcher dashboard or claim that an illustration is a product capture.

Use only the Moon mark and original CSS/WebGL scene unless genuine first-party screenshots are added. On phones, keep the landscape and caption visible without shrinking controls. Reduced-motion mode hides the canvas and keeps its CSS fallback.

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

The light-canvas update keeps Moon's violet mark and uses the existing page content as its source of truth. A text-level review of current public pages informed the new hierarchy: Linear's direct task framing, Raycast's clear download action, and Cursor's prominent product evidence. Their assets, copy, and brand systems were not reused. Browser renders were unavailable during this pass, so visual comparison on desktop and phone remains to be confirmed.
