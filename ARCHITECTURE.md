# Architecture decision record: LifeArc

**Status:** v0.3 proof-required local server pilot, deployment and scale decisions proposed. Research dated 19 Dec 2026.

## Studying successful products without copying them

| Reference | Documented evidence | Lesson for LifeArc |
|---|---|---|
| Strava | Its developer API supports activity update webhooks and asynchronous handling. [Webhooks](https://developers.strava.com/docs/webhooks/) | Adapter-based ingestion, event deduplication, background jobs and permission revocation. Imported activity data should remain private under the [Strava API Agreement](https://www.strava.com/legal/api?hl=en). Do not derive rewards or expose data without agreement review. |
| Cult.fit | [Public case study](https://openai.com/index/cultfit-builds-with-codex/) describes a shipped social feed and spec-driven engineering. | Build activity and community features incrementally; validate with real groups, not infinite scrolling. No confirmed attendance API or internal technology inventory. |
| Playo | [Official product description](https://playo.co/about) explains sports discovery and connection. | Model shared activities, attendance attestations, invites and mutual consent. Partnership/API availability unverified; do not scrape. |
| PUBG | [Developer server performance letter (2018)](https://steamcommunity.com/games/578080/announcements/detail/1689300456332644145) explains a client/server model; [2026 store update](https://pubg.com/en/news/11182) describes cosmetic passes. | Authoritative server writes, versioned quarterly content, transparent separation of earned progression and fixed-price cosmetics. No need for combat, action-game networking or Unreal Engine. |
| Clash of Clans | [Supercell engineering disclosure](https://supercell.com/en/news/game-engine-called-titan/) describes its proprietary Titan engine and shared services; [game page](https://supercell.com/en/games/clashofclans/) describes clans. | Private guilds, shared non-punitive objectives, central reusable game rules. Titan is proprietary; we cannot assume access. |
| Subway Surfers | [Unity case study](https://unity.com/resources/subway-surfers) describes configurable content, downloadable assets and animation; [related follow-up case study](https://unity.com/resources/sybo-subway-surfers-city) details modular design and performance budgets. | Load future cosmetics separately, data-drive seasons and ensure low-end mobile performance. Unity is a possible later 3D avatar renderer, not needed for the initial app. |

These are documented product and engineering principles, not a claim to know their complete internal stacks. LifeArc is not a recreation of any product.

## Proposed stack, staged by validation

- **Now:** dependency-free HTML/CSS/JS PWA and Node 24 HTTP + built-in SQLite. The pure JS game engine is isolated from the DOM and reused by the server. The local server is a single-process pilot; it uses scrypt password hashing, hashed sessions and server-authoritative quest actions.
- **After controlled pilot:** React/TypeScript client (or retain lightweight client as long as practical); migrate to managed PostgreSQL and managed auth if needs warrant. Java 21/Spring Boot remains an option aligned with the founder’s skillset, not an implemented dependency. No real user launch until HTTPS, moderation and consent controls are reviewed.
- **Social:** server-authenticated private guild feed and periodic refresh in v0.2. Add WebSocket/SSE or managed realtime only if demand justifies it. Membership filters determine what a member can see; no raw evidence, public feed or GPS.
- **AI and integrations:** queue/worker for approved selfie transforms, sanitised uploads and provider events; budgeted generation, retries, provenance and consent-based deletion. Prefer a simple transactional outbox in Postgres before adding a separate queue.
- **Scale when justified:** Redis cache/rate limits, worker queues, CDN, metrics, crash reports, deployments and horizontal scaling. Don't start with Kubernetes, Kafka, Spark or microservices at zero users. Introduce them for measured bottlenecks.
- **3D later:** a renderer only if testing shows it improves delight and works on affordable Indian phones; no paid engine or asset pipeline before validation.

## Backend domain boundaries

Identity/consent; quest catalogue and assignment; proof metadata; progression and ledger; character forms and inventory; guild membership and opt-in activity posts; seasonal manifest and entitlements; integrations; notification preferences; moderation; payments.

All progression writes must be server-authoritative. A quest completion transaction must verify authorization, assignment and request idempotency, then append immutable XP ledger and insert at most one qualifying day. Unique keys: (user, quest_instance_id), (user, local_day), (user, form_id), (user, season_id). Cap XP and guild contribution. A worker produces an avatar only for an earned entitlement. The current browser state is not trustworthy for competitive play.

## Target production API contract (future refinement; v0.2 uses local pilot routes)

- GET /v1/today and POST /v1/quests/{instanceId}/complete with idempotency key and opted-in attestation.
- GET /v1/profile/progress; GET /v1/inventory.
- POST /v1/guilds; POST /v1/guilds/{id}/invitations; POST /v1/feed (explicit opt-in).
- GET /v1/seasons/current; GET /v1/seasons/{id}/catalogue.
- POST /v1/proofs/sign-upload (short-lived scoped URL; no raw proof public).
- POST /v1/integrations/{provider}/authorize; POST /v1/webhooks/{provider}; DELETE /v1/integrations/{provider}.
- GET /v1/me/export; DELETE /v1/me.

## Before inviting real users

Server-controlled quests only; no coercion, harmful tasks or dangerous competition. Age policy, data consent, privacy notice, moderation owner and reporting, private uploads, revocation, retention, deletion, accessibility alternatives, budget cap and evidence limits tested. No pay-to-win, loot boxes or paid progression. Partner consent and commercial agreement must cover each use before any imported data enters the app. Legal terms must have professional review.

## Implemented v0.2 pilot routes

- GET /api/health; POST /api/auth/register, /login, /logout; GET /api/me.
- POST /api/progress/action: validated quest completion, skip, restore, reveal, profile, reset, account deletion. Server chooses day (Asia/Kolkata) and XP; duration remains self-reported.
- GET /api/guild; POST /api/guild/create, /join, /leave, /post, /deletepost. Authenticated membership and author checks.
- SQLite schema: users and progress JSON, sessions, guilds, memberships and text feed. JSON state is a pragmatic single-process pilot, not a distributed relational ledger; migrate to transactional idempotent event rows/unique constraints before load scaling.
- All API responses no-store, static asset allowlist, limited request size and rate limits. Session/auth controls are not a substitute for independent security review.

## Proof-required gate (v0.3)

A new completion requires image evidence, never only a checkbox or timer. The browser decodes and re-encodes a bounded JPEG and shows a preview. The server independently checks the encoded bytes, structure and limits; tracks an identifier and SHA-256 digest; rejects exact repeated images per player; and atomically creates the evidence record and accepted quest completion. The record's status is submitted-unverified, not proof of real-world activity. Original evidence bytes are not exposed to the guild feed or API responses. Retain evidence privately for up to 30 days with deletion on reset/account deletion. The local demo records the receipt only; no image is uploaded. Legacy earned progress is left intact and labelled as recorded before the rule.

### Future AI review (not implemented)
Use a private, opt-in provider adapter after legal/privacy and cost review. Assess whether the evidence reasonably relates to the specific quest and flag ambiguous, duplicate, or privacy-risk submissions; never infer personality, identity, body quality, health or income. Treat confidence as uncertain, not truth. Offer resubmission, accessibility alternatives, deletion and human appeal; never punish users for model errors. Do not send private partner imports or raw sensitive documents to the AI. Review processor storage/training settings and fund a small capped test before enabling it. For now there is no paid model and no claim of AI verification.
