# LifeArc independent Cloudflare pilot

This is a separate pilot, not a migration of the ChatGPT-hosted playtest. The
old host, existing accounts, photos and all previous migrations stay untouched.
Use a new D1 database, a new R2 bucket (if enabled), and a separate Google OAuth
client. Do not copy data or credentials from the existing host.

## Free-first setup

- Select Cloudflare Workers Free. Static assets are served separately; the
  Worker handles authentication and the existing APIs. Use the provided
  workers.dev address; a paid domain is unnecessary.
- Use D1 Free within its quotas. The pilot defaults to 100 accounts, not a
  guarantee that usage cannot exceed free quotas.
- R2 is optional for setup but necessary for photo uploads. Activating R2
  requires accepting its subscription/billing terms. Do not activate it without
  the account owner's approval. With no PHOTOS binding, photo endpoints fail
  closed and other features remain available. Manual photo approval is retained.
- Google uses OpenID Connect (openid email only). No paid SMS, bank, UPI, or
  external tracking is introduced. Choose an external Google OAuth audience and
  add pilot test users according to Google's current consent-screen rules.
- Do not enable a paid Workers plan or an R2 paid usage commitment by default.
  Monitor Cloudflare quota and usage dashboards before inviting more users.

## Deployment from the repository

The app is under `site/`. Run these commands there on Node 22+ with the current
Wrangler CLI (available via npx). No runtime packages are added.

1. Create a Cloudflare account and verify it. Log in using
   `npx wrangler login`. Set up a free workers.dev subdomain.
2. Create a **new** database:
   `npx wrangler d1 create lifearc-pilot-db`. Copy the generated database UUID.
3. If the owner approves R2's billing terms, create a new photo bucket:
   `npx wrangler r2 bucket create lifearc-pilot-photos`.
4. Generate the local, ignored configuration:

   ```sh
   npm run configure:cloudflare -- https://lifearc-pilot.YOUR-SUBDOMAIN.workers.dev YOUR-D1-UUID
   # If R2 is enabled and approved, add lifearc-pilot-photos as the final argument.
   ```

   Review `wrangler.jsonc`: it references the new DB only, separates public
   assets from protected app/admin HTML, and limits signup to 100 accounts.
   The new Worker is named `lifearc-pilot`.
5. In Google Cloud Console, create an OAuth **Web application** client. Set the
   exact authorized redirect URI to the URL printed by the previous command
   (ending in `/auth/google/callback`). The consent screen must show LifeArc,
   support email, and the correct test audience. Do not send the client secret
   in chat or check it into Git. Use secret entry:

   ```sh
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   # Owner's verified Gmail address for moderation/admin, only if approved:
   npx wrangler secret put PROGRESS_MODERATOR_EMAIL
   npx wrangler secret put ANALYTICS_ADMIN_EMAIL
   ```

6. Apply the original migrations unchanged plus additive auth migration 0012,
   and deploy:

   ```sh
   npm test
   npm run build:cloudflare
   npx wrangler d1 migrations apply DB --remote
   npx wrangler deploy
   ```

   If Wrangler prompts to create resources or enable paid products, decline
   and review the account configuration first.

## Smoke test before giving anyone the link

- Open the workers.dev URL in a fresh browser. Accept the age check and use
  Google sign-in. The callback must be HTTPS and match the configured origin.
- Create a profile and a first habit. Create an expense and confirm the amount
  persists after reload. Use a second Google account to check that its finance
  and private progress are empty; verify the first account can recover its data.
- Create a crew invite, open it with a second account, and confirm existing
  crew rules still work. Open the admin funnel only with the selected Gmail.
- If R2 is enabled, upload a photo and confirm it stays invisible pending manual
  approval. Test report/block/mute. Verify exports and deletion on a test account.
- Sign out from Settings and confirm the device no longer exposes account data.
  Sign out is POST-only, with local storage cleared on sign-out/account changes.
- Fresh navigation needs internet for account verification; static app files can
  still be cached, but authenticated HTML is deliberately not cached.

## Security and maintenance

The legacy API trusts identity headers only when the independent wrapper strips
inbound headers and reconstructs them from an authenticated session. Do not
deploy the legacy bundle directly to the public Internet. Google ID tokens are
verified by RSA signature, issuer, audience, nonce, lifetime and verified email;
the stable Google subject (hashed) is the account ID. OAuth attempts use
one-time state, PKCE and a ten-minute expiry. Sessions are randomly generated,
hashed in D1, stored in secure HttpOnly cookies for up to 30 days, revoked on
sign-out and fully removed on account deletion. Google tokens are not persisted.
Email-based moderation and admin are limited to verified Gmail addresses in
this pilot; never grant those privileges via public client input.
The server age check is self-attestation, not identity proof. The old host has
its own identity boundary and should not use this wrapper.

The Google provider and real Cloudflare deployment must be verified live
after account setup. Automated tests use a local D1-compatible SQLite mock and
locally signed test tokens; these cannot establish real OAuth provider consent
or Cloudflare quota/CPU performance. Monitor logs without capturing token,
session-cookie or finance payloads.

## Workers Builds

Keep the account-specific configuration outside Git. For a new Worker choose
production branch `cloudflare-pilot`, root directory `site`, and a build command
that runs `npm run configure:cloudflare -- "$PILOT_ORIGIN" "$PILOT_DB_ID"` before
`npm run build:cloudflare`. Set the origin and database ID only in private
Cloudflare build settings. Use `npx wrangler deploy` as deploy command and disable
other-branch preview builds. Initialize the D1 migrations separately before live
sign-in. Never commit secrets or account-specific config to Git.

### v2.8 additive migration
Before deploying the Crew Instants release, apply `drizzle/0013_crew_instants.sql` to the independent pilot D1 database only. It is idempotent and does not alter any prior migration or table. No R2 activation or paid AI services are required. For a configured `PROGRESS_MODERATOR_EMAIL`, the reported Instants queue is available to that moderator from Crew. Keep the original public-photo manual review unchanged.

### v2.10 daily loop
Apply additive \`drizzle/0014_daily_loop.sql\` to the independent pilot only
before deploying. The Workers build config generator adds a five-minute
Cron Trigger. The Worker schedules only due, opted-in devices and sends
encrypted standard Web Push with a VAPID key generated in D1; never expose
the private key or device credentials. No task names or financial information
are in the lock-screen payload. Sign-out/session revocation cascades to
subscriptions, and expired sessions are never sent notifications.
Test notification delivery on an installed iOS Home Screen app and Android
Chrome. Cron and mobile OS delivery are best effort; native Clock remains
the correct choice for precise wake-up alarms. Calendar export remains a
backup. No new services, billing plans or runtime dependencies are required.
Monitor Workers Free scheduled CPU limits and D1 usage in the pilot.

### v2.12 Arc Buddy
The generated Workers configuration binds Workers AI as `AI` and the
per-account, approximate rate limiter as `COACH_RATE` (four requests per
minute per location). It uses `@cf/meta/llama-3.1-8b-instruct-fast`. Keep the
pilot on the Free plan; the account-wide daily AI allocation is shared.
If the AI binding, response, or quota is unavailable, the app displays a
clearly labelled knowledge-base answer instead of claiming it is generated AI.

Retrieval ranks the reviewed first-party chunks in `web/coach-knowledge.js`
with lexical relevance; no external vector database or private index is used.
The same-origin, signed-in chat accepts consent, bounded transient conversation
history and optional focus plus completion counts only. It never fetches
financial data, photos, notes, or friend records. There is no persistent chat
table, server-side transcript logging, or model tool access. Suggested actions
must be opened and reviewed by the user. Cloudflare processes submitted text
for inference; see the provider's data usage policy.

Smoke test: sign in, open Arc Buddy on Today or Progress, consent and ask
"How can I get started with my habits?" Check the answer mode and sources.
Switch off optional progress and verify a fresh conversation. Try a focus
timer suggestion and verify the duration is offered for review. Close the
chat, reopen, and verify there is no transcript. Test the fallback offline.
No migrations, authentication changes, or additional paid services are needed.

### v2.12.1 corner help UI
The signed-in shell renders one Arc Buddy launcher above the bottom tabs.
The topic menu is local and works without inference; fixed guidance is marked
as LifeArc guide and links to existing reviewable actions. The custom question
composer reveals the AI consent and optional progress choice only when needed.
A separate voice update still opens the existing local draft interface.
Closing or choosing New chat clears the conversation and consent. No auth,
API, model, rate-limit, squad or database changes were required.

### v2.12.2 reliable voice updates
Arc Buddy's private voice-update screen records up to 12 seconds using
MediaRecorder, normalizes the capture locally to mono 16 kHz PCM WAV, releases
the microphone, and sends only after the explicit Transcribe tap. The
`/api/coach/transcribe` endpoint requires the existing signed-in session,
same-origin request, voice-consent header, validated capped audio and the
existing coach rate limiter. It calls `@cf/openai/whisper-large-v3-turbo` through
the already-configured Workers AI binding. No audio file or transcript is
persisted, logged or automatically saved as a life update. The result is text
for the existing reviewable draft flow. Free-plan AI usage is shared with chat;
if the binding, quota, network or microphone is unavailable, use the
existing browser voice recognition or phone keyboard dictation. Test on a
physical iPhone and Android device with actual microphone permission and live AI.

### v2.12.3 voice-controlled Arc Buddy
Voice commands are the first quick-help choice. After short speech transcription
(or typed/keyboard-dictated text), the local parser immediately prepares an
editable action. Supported commands include new routine reminders (time in India,
repeat and date), habit creation/check-off, goal creation/step completion, new
income/expense entries, current-month budget, mood check-in and focus timer
setup. Exact unique record names can be preselected; otherwise the user chooses.
No command automatically writes, deletes, starts a timer, or posts a photo.
Unrecognised commands can open AI chat with an unsent question, retaining the
existing consent boundary. Voice drafts do not require an additional model call.
No new API, auth, migration, storage, or paid dependency is introduced.
