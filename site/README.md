# LifeArc v0.13 — Our Place
Mobile-first PWA and Cloudflare Worker, with a device-local personal RPG plus authenticated shared squad and public progress features.
 
## Development
- Node 22+ (built-in SQLite is used by the integration tests).
- `npm test` builds the worker and runs all tests.
- `npm run dev` starts an anonymous development preview after the build.
- `npm run build` produces `dist/server/index.js` from `web` and `worker`.
- Hosting binds D1 as `DB`, R2 as `PHOTOS`. Apply the ordered SQL migrations in `drizzle/`. The platform supplies authenticated user headers; never expose this worker directly with untrusted identity headers.
- Set the runtime secret `PROGRESS_MODERATOR_EMAIL` to the authorized reviewer. It is not part of source control. Public photos remain pending until manually approved.
 
## Side quests
28 original rotating daily adventures, IST day boundary, Monday–Sunday crew story, last eight weeks browsable, no paid activity required. Members can create or join a four-person squad using an invite code and share a link. Each player may check in once per date with a private JPEG proof (hash only, not stored), or explicitly attach their own public progress photo (only visible after approval). Weekly memory levels depend on actual contributions; approved photos and positive reactions are dynamic. No comments. Removing a memory hides the record; leaving a squad deletes the member's shared adventure records.
 
Personal avatar and city are device-local. A completed adventure counts toward the existing two-spark cap for real activity on a day. No native mobile notifications or phone OTP are implemented; platform ChatGPT sign-in is used for online features.

## Our Place — shared luxury residence
Four original room concepts (Penthouse, After Hours, Archive, Cloud Nine), six collectible designer objects and one personal nook per squad member. The crew earns one lasting point per authenticated daily adventure check-in, capped by an opaque daily receipt. Existing visible check-ins are grandfathered at first home access. Room and furnishing unlocks use permanent thresholds; décor can move between three display spots in each room without spending points. Current members can style the home, but can only change their own character and nook. The gallery dynamically shows recent current-member memories and only photos already approved for public display. Leaving removes the person's nook and memories; previously earned home points stay with the squad until the squad itself is deleted.

Artwork is generated 3D-style environment and product imagery, not a realtime 3D engine. Guests can tour every room before sign-in; actual unlock, decoration and nook customization require membership.

## LifeArc 2.0 — reconstruction phase 1
Four primary tabs: Today, Circle (My people / Explore), Our Place (solo / crew), and Me. The daily win is the primary action; adventures, logic games, squad battles and the optional map remain available without competing for the home screen. Onboarding no longer requires an interests screen. Current Gen Z voice is centralized for easy future revisions.

The private daily ledger uses migration 0005; India-time dates, one proof photo per account/day, duplicate-image digest detection, and explicit public sharing through the existing manually reviewed one-photo feed. Proof bytes are discarded, not AI-verified. Personal capture categories sync to signed-in accounts; guest captures are stored on the device (only the newest new capture retains the photo to protect browser storage). A guest can explicitly import today's win after sign-in. Earlier device history remains on the device. Public photo and circle category sharing require explicit consent; public photos retain human review, reactions, report and moderator ban. No new payment, device permissions or push subscription were added.

Solo residence uses distinct nonconsecutive active days, four rendered original rooms, six collectibles and real device-local placement. Next unlocks at 3, 7, 14, 21, 30, 45, 60, 90 days. Account history is durable, solo decoration and profile are device-local. The prior shared home retains existing progression and all unlocks. The 180/365-day content, unified crew progression, native phone login, contact discovery, push notifications and full account controls are later milestones.

## LifeArc 2.1 — reconstruction phase 2
Migration 0006 adds account-scoped appearance (nickname, model, outfit, era, preferred reminder), revision-checked solo styling, bilateral blocking, and a retryable account deletion workflow. Saved settings sync on the same authenticated account; older device settings remain until explicitly changed. Export is account metadata, not original image bytes. Deletion removes the individual's account data, photos and crew membership, while shared anonymous credits, safety bans and the hosting-platform account remain.

Crew homes now credit at most one qualifying date per crew, through either a captured daily win explicitly shared to the crew or an adventure check-in. One player can contribute to only one crew per date; existing credits and earned décor are grandfathered, and new homes use matching solo/crew unlock thresholds. The shared wall can show daily win categories; only human-approved public photos appear. A captain may rotate the crew invite. Blocking hides posts, photos and direct reactions in both directions; membership and shared aggregate progress can remain until a player leaves. Explore loads older approved posts in pages of 12. Calendar reminders require the user to import a repeating event; SMS login, contact discovery and native/background push still need providers, permissions and production infrastructure.

## LifeArc 2.2 — reconstruction phase 3
Earned full-body couture: Moonlight at 7, After Hours at 21, Icon at 90 distinct real-win dates. Two character presentations; no paid or random drops. Evolution titles at 1/7/21/45/90/180/365 days are driven by the same retained daily ledger. Quarter-specific keepsakes at 7 days and signature editions at 15 days are archived from retained history; missing a date does not reset or reduce progress. Deleting the underlying win history can remove eligibility.

Migration 0007 adds room-specific palettes to the revision-checked solo styling record and durable weekly crew keepsakes. Palettes use real-win thresholds, work in every unlocked residence, and sync with the same account. Crew rituals award one badge per Monday–Sunday India-time week when the crew has credited at least three distinct dates and at least two current players contribute qualifying shared wins/adventures. Once earned, group badges survive a member leaving or removing their own content while the crew exists. Past badge archives and group counts are visible only to current crew members. Earned couture can also be explicitly selected in a shared home nook; seasonal keepsakes can be worn on your personal avatar and sync to the account. No phone contacts, native push or realtime 3D added.

### Scratchbook (2.2.1)
Open Calendar from the main navigation or Today. Tap an eligible date, rub the gold foil (mouse/touch), or use the accessible Reveal instead button. A scratch is a private, self-reported day marker, not evidence for XP, avatar rewards or public posting. Past dates may be backfilled; future dates remain locked, and mistakes can be undone. Guest dates are stored locally; signed-in dates sync in D1 under the authenticated account. Guest and cloud calendars remain separate. Account export, deletion and private-history clear include scratch dates.
