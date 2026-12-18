# LifeArc v0.3 developer pilot

This version is a **closed development pilot**, not a production-ready public service. Do not collect real selfies, upload sensitive proof, charge users, or enroll minors. Use non-sensitive sample images for the proof gate. Only use test accounts and non-sensitive sample data. We have not configured an internet host.

## Low-cost local development (Node 24+)

Clone the private repository and switch to the v0.2 branch or merged release:

```bash
git clone https://github.com/vathsa07/lifearc.git
cd lifearc
npm test
npm start
```

Open `http://localhost:8080` (or the port printed by the server). Node built-in SQLite provides persistent storage without installing a package or paying for an external database. Back up the database outside the repository and do not commit DB files.

Use two browser profiles or an incognito window to test two separate accounts. Create a guild in one profile, use an invite code in the other, submit a journal post, and check both accounts see the authorised guild feed. Accounts and progress belong to the SQLite database; closing one browser does not delete them.

Static UI-only development: `npm run start:static`. Static mode is explicitly a local demo, not connected multiplayer.

## Containerised development

```bash
docker compose up --build
```

The Compose configuration binds the port to loopback on your computer and keeps the database in a named volume. Docker is optional; direct Node startup is cheaper and simpler for a small pilot. Container execution is not yet verified in this environment.

## Hosting plan (not yet provisioned)

1. Select a no-cost/low-cost provider with persistent writable disk and a Node 24 runtime, or a low-cost single VM after explicit approval. A stateless static host cannot run this multiplayer backend.
2. Deploy one instance; use persistent DB storage and encrypted backups. Do not place SQLite on an unverified shared network filesystem or scale multiple writable app instances.
3. Require HTTPS, set `APP_ORIGIN` to the exact HTTPS origin and `SECURE_COOKIE=1`, private admin access, reverse-proxy log redaction, verified network origin, monitoring, and a restore test. Confirm actual platform costs and limitations.
4. Hold a closed adult test cohort after security review. Invite-based onboarding, moderation/report workflow, email verification or stronger auth, rate limits/trust boundaries, privacy compliance and legal terms require review before any external/public launch.
5. Migrate to managed PostgreSQL and external queue services only when measured demand justifies it.

## Rollback

The previous v0.1 commit is the working local prototype baseline. Stop the app before restoring a known-good SQLite backup. Do not overwrite a real user database with a demo or migration fixture. Keep any data or secrets out of Git.

## Not included

Paid hosting, domain, actual AI selfie generation, AI proof review, authorised external app integrations, payment collection, push notifications, public discovery, native mobile app or production moderation.

## Evidence handling in this pilot

Server-mode proof files are accepted only as bounded JPEGs, kept in the private database and removed by the app's 30-day retention cleanup or player reset/deletion. Restrict DB and backup access, including WAL/backups; enforce backup expiry, secure deletion practices and operational controls before involving real users. Image format checks and exact duplicate checks are not semantic verification. No proof image is made public or shared to guilds. The static owner-only preview discards the image and keeps only a local receipt.
