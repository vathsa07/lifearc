# LifeArc — v0.3 proof-required development pilot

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
- Three approachable suggested quests, skip/rest alternatives, optional timer but mandatory photo/screenshot evidence; server calculates XP and qualifying days in India time.
- Ten free earned forms, curated hidden quests, props and quarterly milestones.
- Three original stylised presets; character generation and new cosmetic art are still concepts.
- Private guilds (up to eight members), invite codes, shared text-only progress posts and author-only deletion. No public feed.
- Mandatory proof: choose a genuine, non-sensitive photo/screenshot, review it and confirm completion. The browser decodes/re-encodes it as a bounded JPEG to remove original metadata. No checkbox-only or timer-only XP. Server mode stores accepted proof bytes privately for up to 30 days, with no public download/feed endpoint; static demo only records a receipt and discards raw image bytes. Exact-image repeats are rejected per player. **Submitted (unverified)** does not mean independently validated or AI-approved.
- In-app reminder preferences and export of personal progress.
- Mobile-first responsive interface, plus static offline demo (API data is never service-worker cached).

## Quality and limitations

The included Node test suite tests local game logic, guild membership and live HTTP/SQLite interactions. Browser visual and end-to-end flows still need manual testing on iOS/Android. Docker configuration is provided but container execution has not been verified here. This is not a production security audit; the single-process rate limiter, absence of email verification/recovery, registration access controls, human moderation/reporting, backups and legal/privacy review must be addressed before real-user publication.

No actual selfie-to-character AI, independent or AI proof verification, paid cosmetics, background notifications, Strava/Playo/Cult.fit integration, or public discovery. Use only non-sensitive test evidence (e.g. a book, redacted check-in, timer screenshot or your own notes). Do not collect sensitive photos, bank data, identifying records, or others’ private information, or expand beyond a controlled adult test cohort.

## Design

[ARCHITECTURE.md](ARCHITECTURE.md) documents original design, publicly documented lessons from the reference apps and migration considerations. The previous v0.1 commit remains a rollback baseline.
