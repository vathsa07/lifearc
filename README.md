# LifeArc — v0.2 development pilot

An original India-first real-life RPG for safe, voluntary growth: earn character progression by doing positive real-world activities, and celebrate with trusted friends.

## Run locally

Requires Node.js 24+ (includes SQLite). No npm dependencies, paid API keys, cloud database or external services are needed.

```sh
npm test
npm start
```

Open http://localhost:8080. Use separate browser profiles to sign up two **test accounts**, create an invite-only guild with one account, join with the other and try the shared progress feed. SQLite persists accounts, progress and guilds on the server. Keep test data non-sensitive.

For a static, browser-local demo: `npm run start:static`. The demo does not connect to other players. See [DEPLOYMENT.md](DEPLOYMENT.md) for local, container and future hosting setup.

## Implemented

- Adult acknowledgement and voluntary player charter; create an account, sign in/out, reset progress, delete account with password confirmation.
- Persistent SQLite database; salted scrypt password hashes and expiring hashed session tokens, server-side rate limits, input bounds and same-origin safeguards.
- Three approachable suggested quests, skip/rest alternatives, optional timer and self-attestation; server calculates XP and qualifying days in India time.
- Ten free earned forms, curated hidden quests, props and quarterly milestones.
- Three original stylised presets; character generation and new cosmetic art are still concepts.
- Private guilds (up to eight members), invite codes, shared text-only progress posts and author-only deletion. No public feed.
- Local proof image preview: never stored, uploaded or independently verified. No sensitive raw images are collected.
- In-app reminder preferences and export of personal progress.
- Mobile-first responsive interface, plus static offline demo (API data is never service-worker cached).

## Quality and limitations

The included Node test suite tests local game logic, guild membership and live HTTP/SQLite interactions. Browser visual and end-to-end flows still need manual testing on iOS/Android. Docker configuration is provided but container execution has not been verified here. This is not a production security audit; the single-process rate limiter, absence of email verification/recovery, registration access controls, human moderation/reporting, backups and legal/privacy review must be addressed before real-user publication.

No actual selfie-to-character AI, production proof verification, paid cosmetics, background notifications, Strava/Playo/Cult.fit integration, or public discovery. Do not collect personal photographs or financial information or expand beyond a controlled adult test cohort.

## Design

[ARCHITECTURE.md](ARCHITECTURE.md) documents original design, publicly documented lessons from the reference apps and migration considerations. The previous v0.1 commit remains a rollback baseline.
