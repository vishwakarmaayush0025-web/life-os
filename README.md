# LIFE OS — Your Life. Your World.

LIFE OS is a mobile-first, offline-first personal life tracker. The first release is a static Progressive Web App (PWA) designed to run from GitHub Pages without a server-side account or database.

## What is included in v1.0

| Area | Working v1 functionality |
|---|---|
| Home | Daily perspective, quick capture, task overview, habit check-off, daily check-in, expense capture, backup reminder |
| Growth | User-created learning tracks, study-time logging, flashcards with scheduled reviews, learning strategies and short Mind & Brain learning notes |
| Focus | Pomodoro/deep-work/custom timers, pause/resume, cycles, recorded active time, separate break time, session history, in-app quiet mode |
| Goals | Full task list (open/all/completed), goals and progress, habits (daily/selected weekdays/interval), projects and milestones |
| Journal | Local encrypted entries, six-digit PIN, separate recovery code, lock, entry types, tags, favourites and local search after unlock |
| Insights | Daily/weekly/monthly/quarterly/half-yearly/annual reports calculated from recorded tasks, focus, habits, learning, check-ins and expenses |
| Settings | Theme, accent, dashboard visibility/order, backup/restore, storage information, journal security notes and local data reset |

## Technical choices

- Plain JavaScript ES modules, HTML and CSS. No UI framework or runtime dependency.
- IndexedDB stores personal records in the current browser profile.
- Web Crypto API provides AES-GCM encryption for journal payloads.
- Service worker caches the app shell for offline reopening after the first successful online visit.
- `npm run build` runs syntax checks and the built-in Node test suite, then copies the static app into `dist/` for GitHub Pages.
- `npm test` runs domain, journal-crypto and UI-action contract tests.

## Local development

Requires Node.js 22 or later.

```bash
npm test
npm run build
python -m http.server 8080
```

Open `http://localhost:8080` in a browser. For journal encryption and service-worker testing, use `localhost` or HTTPS; browsers restrict Web Crypto and service workers on ordinary insecure origins.

## GitHub Pages deployment

The repository includes `.github/workflows/build.yml`. It runs the tests and build, uploads `dist/`, and deploys on pushes to `main`. In the repository, set **Settings → Pages → Source → GitHub Actions**.

## Data and privacy boundary

- LIFE OS v1 does not have an account, server database, cloud sync, analytics endpoint or AI connection.
- Personal records are stored in IndexedDB in the browser profile on this device.
- The service worker caches static application files only; it does not cache personal records as network resources.
- A browser can clear site data, a browser can be uninstalled, storage can be evicted, and a device can be lost. Use user-controlled backups regularly.
- A backup is a JSON file. Journal payloads remain encrypted inside it. Store the backup file and recovery code separately and privately.
- Restoring a backup merges missing records. It does not overwrite current records with the same IDs. Journal data is only merged when its vault matches the current one, or when the device has no vault.

## Journal security notice

Journal entries are encrypted before they are written to IndexedDB. The app generates a random AES-GCM data-encryption key, then wraps that key with a key derived from the six-digit PIN. A separate random recovery code can unwrap the same data key and set a new PIN. Each entry encryption uses a fresh random nonce.

**A six-digit PIN has only one million possible values.** PBKDF2 slows guesses but does not add entropy to the PIN. The in-app delay can be bypassed by someone attacking a copied database offline. This implementation has not received an independent security audit. Treat it as protection against casual access, not as a high-security vault. Do not store passwords, financial credentials, or information that would put you at risk if exposed. If both the PIN and recovery code are lost, entries cannot be decrypted.

## Current release boundaries

- Tasks support title, details, due date, priority, area, completion, editing and deletion. A full visual calendar, task recurrence, subtasks and scheduled background reminders are not included in this first release.
- Growth includes user-created learning tracks, study logs, flashcards and an offline strategy/learning-note library. It does not ship a verified board/university syllabus catalogue.
- Journal includes encrypted diary, reflection, memory, decision, gratitude, idea and free-writing entries. It does not yet include a calendar timeline, custom entry categories or scheduled prompts.
- Insights exports CSV. PDF report generation and advanced user-defined analytics are not included.

## Honest platform limits

- A PWA cannot block, monitor or restrict other Android apps. The included Focus Mode only reduces distractions inside LIFE OS. Cross-app Focus Shield would require a separate Android app and a platform feasibility/policy review.
- Browser timers can be suspended when the app is in the background. Focus history records elapsed time from timer events; very long background suspensions can make timing approximate.
- Background alarms and notifications are not guaranteed by a PWA on every Android/browser combination.
- The first app visit needs an internet connection to download the app shell. After successful caching, core screens and local records work offline.
- Data does not sync between devices in v1.
- Growth's user-created tracks are not an official curriculum database. The included methods and Mind & Brain notes are supplementary learning aids, not medical advice or diagnosis.

## Versioning and migration

The database name is `life-os-v2` and schema version is `1`. Future schema changes must include an explicit migration and tests. Do not silently delete or rename IndexedDB stores. The current app version is `1.0.0`.
