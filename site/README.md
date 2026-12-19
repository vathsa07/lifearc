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
