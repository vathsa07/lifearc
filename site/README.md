# LifeArc v0.12 — shared adventures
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
