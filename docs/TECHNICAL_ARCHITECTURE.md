# LIFE OS — Technical Architecture v1

Status: Architecture specification and repository skeleton. This is not a functioning app.

## 1. Product and platform decisions

- Product: LIFE OS.
- First release target: responsive, installable Progressive Web App (PWA).
- Hosting: GitHub Pages (static application files only).
- Core operation: offline-first after initial installation/cache.
- Personal data: stored on the user's device; no central user database.
- Structured local records: IndexedDB.
- Offline application shell: Service Worker.
- Shared reference content: versioned static files bundled with the app.
- Native Android companion: separate future phase for supported device-level Focus Shield capabilities.
- No mandatory paid APIs, subscriptions, cloud database, or paid hosting.

GitHub Pages hosts code and static content. It is not the user's database and does not provide a private backend.

## 2. Technology stack

### Web/PWA
- TypeScript for application logic.
- Vite for development and production builds.
- Semantic HTML and CSS, with reusable components.
- IndexedDB through a small repository/data-access layer (a wrapper such as Dexie may be evaluated before implementation).
- Web Crypto API for cryptographic primitives.
- Service Worker for app-shell caching and offline asset delivery.
- Vitest for unit tests and Playwright for browser-level tests.

The stack should remain lightweight. Avoid a large UI framework unless implementation evidence shows it is needed.

### Native Android
A later Kotlin Android project will provide only capabilities unavailable to the PWA. Device-level restrictions require a separate feasibility and policy review. Do not promise universal app blocking. Essential calling, emergency, accessibility, and system functions must remain usable.

## 3. High-level architecture

```text
Presentation layer
  ├── Home
  ├── Growth
  ├── Focus
  ├── Goals
  ├── Journal
  └── Insights

Application services
  ├── Navigation and dashboard composition
  ├── Planner and notifications
  ├── Focus session engine
  ├── Search and recommendations
  ├── Reporting and forecasting
  └── Backup and restore

Core infrastructure
  ├── IndexedDB repositories
  ├── Schema migrations
  ├── Validation and integrity checks
  ├── Encryption/key management
  ├── Service Worker/offline cache
  └── Import/export

Static bundled content
  ├── Curriculum and exam catalogue
  ├── Verified flashcards
  ├── Focus strategy guides
  ├── Daily Perspective library
  ├── Hall of Greatness
  └── Mind & Brain research summaries
```

Modules communicate through documented services and typed data contracts. A module must not directly manipulate another module's database tables.

## 4. Data ownership and persistence

IndexedDB stores personal records. All meaningful user actions should be committed through transactions and show save status.

Core record groups:
- profile and preferences
- dashboard layout and theme
- tasks, calendar items and reminders
- focus sessions, pauses and breaks
- goals, milestones, projects and habits
- journal metadata and encrypted entry payloads
- personal notes, bookmarks and learning progress
- wellbeing/life-balance logs
- report preferences and generated report snapshots
- backup metadata and migration history

Static catalogues are shipped once as versioned app assets, not copied into each user's personal database.

Storage is local, not an absolute guarantee against browser data eviction, device loss, uninstall, or clearing app data. Request persistent browser storage where supported, but keep user-controlled backups essential.

## 5. Journal security model

- Journal content is encrypted before persistence.
- Use authenticated encryption (for example AES-GCM through Web Crypto) with a fresh random nonce for each encryption.
- A six-digit PIN is an unlock credential, not an encryption algorithm.
- Use a vetted key-derivation implementation and unique random salt; calibrate parameters for supported devices.
- Prefer a random data-encryption key wrapped by a PIN-derived key, rather than deriving the content key directly from the PIN.
- Explain that a six-digit PIN has limited entropy. Provide a separately generated recovery mechanism and clear loss-of-access warnings.
- Rate limiting in the UI is useful but cannot alone prevent offline guessing if an attacker copies local files.
- Never log plaintext entries or place them in ordinary analytics, search indexes, crash reports, or unencrypted backups.
- Locking clears in-memory plaintext where practical.
- Security design requires independent review and testing before production claims.

## 6. Backup and restore

- User-initiated export to a file; no automatic cloud upload.
- Full backup format is versioned and validated.
- Journal payloads remain encrypted; offer an encrypted full-backup option protected by a separate user-chosen backup passphrase or recovery key.
- Validate structure, version, integrity and available storage before restore.
- Restore into a temporary staging area, then commit atomically where possible.
- Preserve a rollback snapshot before migration/restore.
- Show backup date and last successful export.
- Monthly in-app reminder, with snooze and dismiss controls.

## 7. Offline and update model

- First installation requires an internet connection to load the app and cache its shell.
- After successful caching, core modules and bundled content should work offline.
- Service Worker caches versioned static assets; do not cache sensitive personal records as ordinary HTTP resources.
- App updates may require internet. Use safe cache versioning and do not delete user IndexedDB data during an asset update.
- Database migrations are separate, tested, and reversible where feasible.

## 8. Content quality and provenance

Every educational/reference item should carry:
- stable content ID
- title and topic
- applicable board/course/exam
- syllabus or content version/year
- source title and official URL/reference
- date checked
- verification status
- reviewer/change history where available

Flashcards must distinguish official definitions from explanatory paraphrases. AI-assisted drafting is permitted only as a drafting aid; AI output alone is not verification. Unverified content must not be presented as verified.

Copyright: store original explanations, appropriately licensed material, public-domain content, and short quotations within applicable limits. Do not scrape or bundle entire copyrighted textbooks or websites.

## 9. Reporting rules

- Weekly reporting period starts Sunday.
- Daily, weekly, monthly, quarterly, half-yearly and annual views.
- Work duration comes from recorded active focus intervals, excluding breaks and pauses.
- Manual corrections are retained as corrections, not silently substituted for timer records.
- Forecasts show assumptions, uncertainty and the data window used.
- Avoid a single universal productivity score or guilt-based streak mechanics.

## 10. Performance and accessibility targets

Targets, not measured results:
- app shell startup under 2 seconds on a defined reference Android device
- responsive interaction and smooth navigation
- avoid blocking the main thread with large calculations
- lazy-load secondary modules
- search remains responsive with thousands of personal records
- no progressive memory growth during long sessions
- adjustable type size, high contrast, reduced motion, keyboard support and clear focus states

## 11. Testing and release gates

- Unit tests for calculations, date boundaries, timer state transitions and validation.
- IndexedDB transaction, migration, backup and restore tests.
- Offline install/update tests.
- Journal encryption, nonce uniqueness, lock/recovery and tamper tests.
- Cross-screen navigation and responsive layout tests.
- Android device testing for the native companion.
- Accessibility and performance audits.
- No feature is marked complete until its acceptance tests pass.

## 12. Explicit non-goals for v1

- No cloud account or multi-device sync.
- No server-side storage of personal records.
- No automatic scraping of third-party content.
- No claim that a PWA can block other Android apps.
- No diagnosis or medical recommendations.
- No AI service that receives private journal content by default.
