# LifeArc design system — Step 2B

LifeArc is a product for completing one real action a day, not an energy or engagement dashboard. Preserve the Today, Progress, Crew, and Character navigation, including earned/flagged features. Settings remains a top-bar action. This is a presentation-only release: no authentication, API, persistence, database migration, or squad changes.

## Before audit

Measured 15 original stylesheet files at the Step 2A source revision (literal CSS declarations, including artwork rules).

| Dimension | Before | New convention |
|---|---:|---|
| Font families | 5 different values | One system sans stack |
| Font sizes | 140 different values / 616 declarations | 12, 14, 16, 20, 24, 32px |
| Font weights | 13 | 400 and 600 |
| Foreground color values | 400 | Theme semantic colors |
| Background declarations | 419 different values | Neutral surfaces, primary and semantic states |
| Border radii | 56 | 8 and 16px; circles for actual circular objects |
| Shadow styles | 62 | Borders first; a single soft elevation token |
| Padding / margin / gap values | 124 / 88 / 25 | 4, 8, 12, 16, 24, 32px (zero allowed) |
| Gradients | 144 | No decorative UI surface gradients |
| Backdrop blur declarations | 11 | None |
| Motion styles | 8 transition values, 7 animation values | 180ms ease-out; reduced-motion respected |
| Button/icon sources | Several per-feature button variants; emoji, geometric glyphs and CSS artwork | Shared primary, secondary, text controls; offline Lucide SVGs |

## Tokens

Source of truth: `web/styles/tokens.css`. Dark and light follow the device setting; a future appearance preference may set `data-theme` to light or dark. The gray palette supplies background, card, secondary surface, border, text, muted text. Primary is indigo/periwinkle; semantic success, warning and danger have dedicated foreground/background pairs. Do not introduce colors as ad-hoc hex values for interface text or surfaces. Token contrast is tested at 4.5:1 for normal text and 3:1 for control boundaries. This is not a full WCAG certification.

- System sans, 12/14/16/20/24/32 px, 400/600.
- Spacing in 4 px increments from 4 through 32 as listed above. Fixed geometry for map tiles, calendar cells, game puzzles, and sprites is allowed; avoid changing it merely to reach a token.
- 8 px controls, 16 px cards/sheets. 50% is reserved for genuine circles.
- One soft shadow for the modal/toast layer. Borders for cards; no blur/glass/glow.
- Motion 180ms ease-out; no bouncing or particles. Existing scratch gesture remains interactive; static data/raster illustrations and the functional progress ring are exceptions to the non-gradient UI surface rule.

## Components and composition

`web/components/index.js` exports Button, Card, List row, Tab bar, Top bar, Input, Toggle, Bottom sheet, Toast, Empty state, Skeleton, Badge and icon helpers. Existing dynamic renderers receive the common primitives through the presentation adapter, which observes newly inserted markup rather than changing action handlers or data. New screens should use helpers and `web/styles/components.css` directly; do not create another button system. All visible new copy stays under `web/copy/`. Lucide SVG paths are vendored as a static offline subset in `web/components/icons.js`; attribution and applicable license are in `web/components/LUCIDE-LICENSE.txt`. Preserve user-entered text, actual reaction payload identifiers, and puzzle symbols where they carry gameplay meaning.

- 480 px maximum content column; 16 px page padding; the four-tab bottom bar stays visible, including desktop.
- 44 px minimum control height; compact calendar and puzzle grids may need narrower cells on small phones. Never hide an action behind artwork.
- One primary action for the core task; secondary and text variants for alternatives. Legacy extras retain their functional actions.
- Character and home illustrations remain original assets; use neutral presentation with square character cards and existing room illustration aspect ratio, no UI frames. Artwork may contain baked-in colors.
- Prefer existing loading, empty, error/retry states; the adapter adds skeletons to tracked loading views and shares empty/error styles. Each page also benefits from a global offline notice; it does not promise account writes are available offline. Do not add simulated loading or call network endpoints when a purely local page is displayed.

## Build and verification

The build assembles the stylesheet links in source order into `/lifearc.css`, reducing the app's stylesheet requests from 15 to one. Existing source styles remain available; service worker precaches the new bundle and SVG modules. No new runtime dependency. The combined CSS + JS + HTML gzip-size estimate (all non-image frontend files, old source vs new built files, excluding CSS copies not loaded by the main app) is 226,412 bytes before / 221,049 after; raw source-size estimate 719,879 / 770,246 bytes. Image assets are unchanged. Gzip is an estimate, not measured network delivery.

Run `npm test` and `npm run build`. Tests cover token contrast, component escaping and accessible SVG, emitted stylesheet order and offline assets alongside all existing behavioral tests. Visual QA: Today, Progress, Calendar, Crew, Character and Settings. The preview supports anonymous/local mode; account server flows verified by existing integration tests, not a production account.

### Lighthouse follow-up

A mobile Lighthouse executable was unavailable in the execution environment; performance/accessibility scores before and after are not fabricated. To measure reproducibly, run Lighthouse in Chrome DevTools against Step 2A and Step 2B on a cold navigation, Mobile mode, simulated throttling, with cleared site storage (use separate test profiles). Record median of three runs, Performance, Accessibility, LCP, CLS and TBT. Also test 320/360/390/480 px widths, system light/dark, reduced motion, offline, keyboard focus and screen reader labels. Test real sign-in and network failure on the hosted pilot before broader rollout.

## Independent pilot welcome

The Google-authenticated pilot has a separate, script-free welcome document.
It uses the existing dark tokens and original Bengaluru crew illustration
(`adventure-cover.webp`), the shared LifeArc icon, and inline Lucide icons.
The mobile layout stacks a compact brand, artwork, product promise, three
core concepts, age confirmation, and Google sign-in. The desktop layout
places the same artwork beside the form. Dark appearance is intentional on
this entry surface; the signed-in app retains the user's existing theme.

The same shell presents sign-in errors and sign-out confirmation. The
pre-login age gate, original callback and session behavior stay unchanged;
only same-origin artwork is allowed by the content security policy. The
welcome CSS is separate from the authenticated application's bundle and
introduces no new assets, fonts, libraries, network requests to third-party
asset providers, or analytics.

### LifeArc identity and installation

The original LifeArc mark is a rising arc with a dot: progress made one step
at a time. Its editable source is `brand/lifearc-mark.svg`. Exported 180,
192 and 512 px PNGs are provided for iOS Home Screen, favicon, and PWA icons.
Both signed-out and signed-in documents declare the manifest and Apple
touch icon; the signed-in header and welcome page use the same mark.
Previous icon files remain available for old links. The new icon filenames
avoid serving stale artwork. The welcome's example calendar is explicitly
labeled as a sample, not an account's progress. No account logic or data
is changed. Actual Home Screen installation should be verified on iOS
Safari and Android Chrome; an earlier installed shortcut may retain its
old artwork until it is re-added.

## Pilot dark-first refresh and Today's Focus

The signed-in app now begins in dark mode, matching the welcome surface and
warm-orange brand mark. Settings → Appearance can explicitly choose dark,
light or the device theme. Shared tokens remain the source of truth; the
new palette retains the automated AA contrast checks. A quieter decorative
surface border, actual character art and crew photography give Today,
Progress, Crew and Character consistent identity while keeping the four
tabs and all existing actions.

Today's Focus is one optional card below the real-win capture. Its ideas
rotate by the user's existing focus (Health, Career, Money, Mix), with an
unrestricted "Do my own task" choice. Choose 10, 20 or 30 minutes; the
deadline is device-local, pause/resume is supported, and returning to the
app recalculates the time from the saved deadline. A session expires on the
next India calendar day. The timer is not proof, cannot award XP, does not
create a public post, and sends no data or background notifications.
After the timer, the ordinary real-win proof flow is still required.
The session is included in device export, cleared on account changes,
local reset and account deletion, and stops once a real win is logged.
It does not sync between devices. No changes to APIs, migrations, squad
logic, authentication, or earned feature flags are needed.

User test: Choose Focus during onboarding; on Today start a 10-minute
session, pause, navigate away, reopen, resume, finish and log a real win.
Check that no progress is awarded until the existing proof is submitted.
Open Settings → Appearance and switch dark/light/system. Verify the
calendar, crew invite and Character still function; on a physical iPhone
and Android, verify layout and Home Screen installation before broad
release. The pilot still lacks public photo upload while R2 is unavailable.

### Pilot feedback — v2.7
- Progress opens on Week; Habits, Goals, Check-in and Money take the same navigation pattern, respecting existing tool entitlements. Goal setup defaults to an editable one-week deadline and one small step.
- The weekly strip shows private scratch marks in blue and actual logged wins in green. A scratch never grants XP, changes a verified streak, or creates a shared win.
- Budget fill uses meaningful semantic green/yellow/red gradients and matching text, not colour alone. Mood faces are a targeted exception to monochrome navigation icons.
- Mini-game artwork uses four modest semantic accent colours; selected tabs have a clear filled state. Game styles use stable identifiers independent of copy.
- The native image picker offers camera/gallery choices through one existing input; the browser controls the system UI. Existing required proof, private image processing and moderation remain in place.
- Map is paused. City and home features are hidden from primary navigation; earned city/home content remains accessible in Settings > Archived extras. Audio is deferred to the next version.

### Crew Instants and Arc Buddy — v2.8
- One crew-only photo and one optional 15-second voice note per person per India calendar day. A friendship streak advances only on dates both current crew members posted an active photo; audio never advances it. No posting pressure or lost-streak notifications.
- Media uses bounded private D1 rows for the free pilot, not a new R2 subscription. Media access expires after 24 hours and physical cleanup runs on Instant requests. Reported media may be held up to seven days for moderator review; retained receipt metadata supports streaks. Leaving the crew removes its member-scoped Instants via foreign-key cascades; account export includes receipt metadata.
- Reports immediately hide the update pending manual review. Moderator decisions use the existing configured moderator identity. Public feed preapproval remains unchanged. No automated NSFW classifier or automatic ban is claimed.
- Arc Buddy is an original animated, rule-based voice/text helper; no paid LLM or external chatbot service. It prepares existing private forms, never silently saves them. Browser speech recognition is optional and may use the browser's service; unsupported devices use typed input. Voice notes use MediaRecorder with explicit permission and preview before sending.

### 2.8.1 — pilot feedback
- Today starts with the existing three rotating ideas and surprise activity. Progress, Crew and Character still use the same tab bar; game access flags and previous daily win, focus, week, reward and crew tools are retained below the Ideas section. Quest card actions use a stable grid and nonwrapping labels, including a two-row narrow-phone layout.
- Google-pilot app rendering waits for the authenticated account snapshot, matches its opaque key to the server-provided document identity, and mirrors the confirmed saved name and appearance for legacy prefill consumers. Explicit profile edits persist the name; a mismatch offers the existing profile editor rather than overwriting a cloud nickname from untrusted local state. Google authentication and all existing migrations are unchanged.
- Metro puzzle uses contrasting playable tiles, ticket and station icons, a move/ticket counter, a shortest-route target, undo and replay. Practice never duplicates the saved daily result. Automated click-flow and 365-board route tests cover the rules and rendering.

### 2.9 — Personal routine
Progress → Routine and the Today shortcut use a private day timeline grouped by
morning, afternoon, evening and night. Each task has a name, India-time start,
repeat schedule (daily, weekdays, weekends or one-time), and optional reminder.
Today’s completion is independently reversible and uses the India day boundary.
No XP, wins, streaks or social feed changes. Other-day tasks are available for
editing/deleting. The existing revision-checked plan JSON stores tasks, with
40 tasks and up to 366 completion dates per task; legacy plans need no migration.
Existing account export and deletion include routines automatically. Guest and
account plans remain separate; the independent pilot also verifies the returned
private account key against the signed-in document.
While visible, LifeArc shows a recent due-task toast once per task/day per
browser session. Background push is not enabled. Calendar download generates
private .ics events and display alarms; the user must import them into their
calendar, allow calendar alerts, and manually update/remove imported events
when a task changes. No paid service, calendar account linking, or notification
permission request. Calendar providers may sync event names according to the
user’s settings. The download handles India-time to UTC conversion, including
weekday shifts before 05:30. Automated tests cover schedules, duplicate checks,
editing, legacy data, calendar escaping, date rollover, isolation and export.

### 2.9.1 — Custom focus and photo capture
Focus accepts any whole-minute duration from 1–180 with 10/20/30/45/60
presets, a +/-5 minute editor, optional custom task name, and saved last
duration on the current device. The SVG countdown ring uses the existing
deadline and pause/resume rules; a timer remains available after a logged
win, but never awards extra XP or a second win. The previous IST date reset
and device-local session storage remain. Photo inputs share a capture frame,
direct camera and gallery controls, processed image previews and a remove/
replace interaction. Existing file inputs, validation, moderation and
visibility/consent rules remain. Photo selection alone does not upload.
Generic legacy proof inputs without a processed-preview handler use a
temporary local object URL. Native source behavior depends on the device.

### v2.10 daily loop
My day prioritizes the next unfinished task, progress, a chronological list
and optional notification controls. A task can launch the existing adjustable
focus timer, snooze today's alert ten minutes, or move a one-off task to
tomorrow. The optional short in-app chime is session-scoped and does not
promise lock-screen audio. Crew's daily photo ritual shows sent statuses,
mutual friendship streaks and a five-day consistency target (the user and
at least one friend send a photo on each counted day), plus three positive
reactions. Older Crew actions remain under More crew activities.
# Guided starter journey

Today and the Week view in Progress show a compact Start small card, with seven
session markers and an always-available I’m stuck action. The journey uses
existing focus preferences to suggest a two-minute action, then introduces
habit cues, friction reduction, focused work, recovery, reflection and repeatable
habits. There is one self-reported session per IST date; missed dates do not
reset progress. The journey never adds XP or marks a win, habit or calendar day.
The adjustable focus timer opens prefilled without replacing an active timer.
Habit creation explicitly opens the existing editable private habit form.
Optional synthetic speech reads only the authored coaching text; no AI API,
microphone permission or extra dependency is used. The guide is general
wellbeing support, not treatment. Journey history is device-local, reset and
export aware, and cleared with account changes/sign-out by the existing pilot
storage boundary. Existing cloud-synced habits, reminder settings and other
features retain their original behaviour.

