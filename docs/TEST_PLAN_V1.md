# LIFE OS — Test Plan v1

**Purpose:** Define measurable quality gates for the first runnable PWA and future native Android companion. Passing a test plan requires actual execution and recorded results; this document itself is not evidence that tests have passed.

## 1. Test layers
- Unit tests: domain rules, validation, recurrence, calculations, crypto wrappers.
- Integration tests: services with IndexedDB and service worker.
- End-to-end tests: critical user journeys in supported browsers.
- Accessibility checks: automated checks plus manual keyboard/screen-reader review.
- Security/privacy tests: journal leakage, backup handling, permissions and network behaviour.
- Device tests: real Android browsers and representative screen sizes.
- Regression tests: migrations and previously fixed defects.

## 2. Core acceptance tests

### App shell and offline
- First online visit installs/caches the app shell and required v1 assets.
- After successful initial cache, core screens open in airplane mode.
- Offline status is visible when network-dependent updates are unavailable.
- A failed update does not destroy the last working cached version.
- Storage persistence request is handled gracefully; no guarantee of permanent browser storage is displayed.

### Local persistence
- Create, edit, complete, archive and reload each core record type.
- Changes survive app navigation and normal restart.
- Interrupted writes do not leave partially valid records.
- Storage quota errors are surfaced without falsely showing success.
- No personal records are sent to a server in normal v1 operation.

### Tasks and calendar
- Due dates, all-day events and timezone display behave consistently.
- Completing a task records completion time.
- Recurrence handles month-end, leap day and timezone changes.
- Parent deletion does not erase linked historical records.

### Goals, habits and projects
- Built-in and custom categories both work.
- Daily, weekly, selected-day and custom interval schedules generate expected opportunities.
- A habit has at most one log per habit/local date.
- Missing logs remain unknown, not automatically failed.
- Changing a goal plan preserves prior milestones and history.
- Progress follows the declared progress mode.

### Focus
- Timer handles pause, resume, break, long break, interruption and completion.
- Active work excludes breaks and pauses.
- Actual duration is derived from events, not planned duration.
- Manual correction retains original event history and reason.
- Session survives ordinary navigation/reload where feasible, with clear recovery if browser suspends it.
- Analytics match source event intervals.

### Journal
- Journal payload is encrypted before persistent storage.
- Search indexes, logs, crash reporting and ordinary stores contain no plaintext title/body/tags.
- Each encryption uses a fresh nonce with the same key.
- Wrong PIN does not expose plaintext.
- Locking removes decrypted content from visible UI and clears in-memory references where practical.
- Recovery and lost-credential warnings are understandable.
- Encrypted backup/restore preserves ciphertext and key-envelope metadata.
- Corrupted ciphertext fails closed; no silent plaintext fallback.
- Security claims are blocked pending independent review.

### Growth content
- School content is tagged to board, class, subject, chapter and syllabus year.
- Verification state and source metadata are accessible.
- Unverified content is visibly labelled.
- Flashcards have one clear learning objective and are checked for correctness, units, conditions and duplication.
- Syllabus updates mark affected content for review.
- Copyright/rights review is recorded.

### Insights
- Weekly reporting starts Sunday.
- Reports distinguish active focus from breaks and pauses.
- Equivalent periods are compared.
- Forecasts disclose data window, assumptions and uncertainty.
- Empty or sparse data produces a clear insufficient-data state.
- No universal productivity score or diagnostic inference is produced.

### Backup and restore
- Export includes manifest, app/schema versions and integrity metadata.
- Restore validates before modifying live data.
- Invalid/corrupt backup leaves current data unchanged.
- Unsupported versions produce a clear explanation.
- Partial restore and rollback are tested.
- Monthly reminder uses last successful backup date and does not claim a backup succeeded before verification.

## 3. Accessibility and usability
- All controls have accessible names.
- Keyboard focus is visible and logical.
- Text can be enlarged without clipping core controls.
- Contrast meets WCAG 2.2 AA targets where applicable.
- Meaning is not communicated by colour alone.
- Reduced-motion preference is respected.
- Touch targets are appropriately sized.
- Empty/error states explain recovery actions.

## 4. Performance targets (targets, not measured claims)
Set baseline devices before benchmarking. Initial targets:
- App shell usable quickly on a mid-range Android device after cache.
- No long main-thread tasks during ordinary navigation.
- Large lists use pagination or virtualisation where needed.
- Search remains responsive for realistic local datasets.
- No unbounded event or history growth without retention/archive strategy.

Record device, browser, dataset size, cold/warm state and measured result for each benchmark.

## 5. Release gates
Do not label a build release-ready until:
1. Critical user journeys pass on supported Android browsers.
2. Offline startup and update rollback pass.
3. Persistence and migration tests pass.
4. Journal privacy/security review is completed before production journal claims.
5. Backup corruption and restore rollback tests pass.
6. Accessibility review has no unresolved critical blockers.
7. No known critical/high severity defects remain.
8. Build version, change log and tested-device matrix are recorded.

## 6. Defect severity
- Critical: data loss, journal plaintext leakage, app unusable, emergency/essential access impaired.
- High: major workflow broken, incorrect analytics, backup/restore corruption.
- Medium: feature partially broken with workaround.
- Low: cosmetic or minor usability issue.

## 7. Test report template
For each run record:
- build/version and commit
- date and tester
- device, OS and browser
- test case ID
- expected result
- actual result
- pass/fail/blocked
- evidence or defect ID
- retest result

A written specification is not a test result. All status labels must reflect tests actually run.
