# LifeArc — v0.1

An original, India-first real-life RPG for positive, voluntary growth. Local prototype, not a public production service.

## Start

Requires Python 3 for the static web server; Node.js 20+ for unit tests.

```sh
npm test
npm start
```

Open http://localhost:8080. No API keys, paid services or npm dependencies needed. Use a local HTTP server rather than opening index.html as a file because the app uses ES modules. On a deployed HTTPS origin, supported browsers may offer installation and offline caching through the manifest and service worker.

## This prototype
- Local adult onboarding and player charter.
- Three approachable daily quests with swap, optional self-attestation/timer, safe recovery activities.
- Daily capped XP, independent qualifying days and ten milestone forms: 0, 3, 7, 14, 21, 30, 45, 60, 75, 90.
- Optional curated hidden quests (up to two per week) and earned props.
- Original CSS character presets, form styling and progress.
- Quarterly theme, seasonal qualification and cosmetic concept preview.
- Guild draft, personal journal, preferences, export and deletion.
- Optional evidence file preview is temporary. No raw image is persisted or uploaded.

## Important gaps
No authentication, backend, AI selfie processing, actual multiplayer, photo verification, payment, automated notifications or partner integration. Local storage can be modified or cleared; never use it for actual competitive scoring. Previous season archive challenges are planned, not implemented. Future production releases need security, privacy, moderation, legal and accessibility review.

Five unit tests cover progression, duplicate rewards, quarterly rewards, limited hidden quests and unselected quest rejection. Browser end-to-end test script is available as a manual follow-up checklist below; the runtime used to create this build did not have a functioning Chromium executable, so interactive browser validation is pending.

### Browser acceptance checklist
At mobile and desktop widths: onboard, accept a quest, start and pause a timer, complete it, refresh, confirm XP is preserved and the quest cannot be repeated, swap a quest without penalty, reveal a side quest, finish it and see its reward in Hero, create a local guild draft, add/remove a journal entry, visit seasonal preview, change preferences and delete local data. Check keyboard navigation, screen-reader labelling, text wrapping and the offline experience.

## Architecture
See ARCHITECTURE.md for researched reference products and proposed backend boundaries. All names, character art, UI and code in this project are original; no third-party game assets are used.\n\n## Current hosted app\n\nThe latest hosted LifeArc source and build instructions are in [site/](site/README.md). Root files preserve the original v0.1 prototype.\n