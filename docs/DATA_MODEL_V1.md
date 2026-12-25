# LIFE OS — Data Model v1

**Status:** Specification v1  
**Storage principle:** Personal data stays on the user's device. No central user database or mandatory account.

## 1. Design principles

1. Every user-created record receives a stable random ID (UUID).
2. Store timestamps as UTC ISO-8601 strings; display them in the device's local timezone.
3. Use soft deletion where history or recovery matters. Do not silently erase linked history.
4. Save each meaningful change promptly; do not rely on a final Save button.
5. Keep shared catalogue content separate from personal progress.
6. Never derive reported work time from planned time. Record actual session events.
7. Journal plaintext must never enter ordinary stores, search indexes, logs, analytics, or unencrypted exports.
8. Every record has a schema version or belongs to a versioned database migration.
9. Optional fields should be omitted or null consistently; do not use empty strings as missing values.
10. Keep provenance for educational facts and quotations.

## 2. Common record conventions

Most personal records use:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | UUID, immutable |
| `createdAt` | ISO timestamp | Creation time |
| `updatedAt` | ISO timestamp | Last change |
| `deletedAt` | ISO timestamp or null | Soft deletion, when supported |
| `schemaVersion` | integer | Record shape version |

Records that represent events (focus sessions, check-ins, journal metadata) also preserve their event time. Do not overwrite historical event timestamps when correcting a record; record correction metadata.

## 3. Profile and preferences

### `profile`
- `id`
- `displayName` (optional)
- `createdAt`
- `updatedAt`
- `onboardingCompletedAt` (optional)
- `interests[]` — user-selected interest IDs
- `mode` — `simple | advanced`

Avoid collecting date of birth, precise location, contacts, or other unnecessary personal data.

### `preferences`
- `theme` — `dark | light | system`
- `accentColor` — validated palette token or approved hex value
- `weekStartsOn` — v1 default `sunday`
- `timeFormat` — `12h | 24h`
- `defaultFocusStrategyId` (optional)
- `notifications` — per-feature preferences
- `backupReminder` — enabled, cadence (monthly by default), last successful backup date
- `reducedMotion` — boolean
- `updatedAt`

### `dashboardLayout`
- `widgetOrder[]`
- `hiddenWidgetIds[]`
- `widgetSettings` — bounded JSON object keyed by known widget ID
- `updatedAt`

## 4. Tasks, planner and calendar

### `task`
- `id`, `createdAt`, `updatedAt`, `deletedAt`
- `title` — required, bounded length
- `description` — optional plain text
- `status` — `inbox | planned | in_progress | completed | cancelled`
- `priority` — `low | normal | high | urgent`
- `dueAt` — optional timestamp
- `startAt` — optional timestamp
- `allDay` — boolean
- `categoryId` — optional user or built-in category
- `projectId` — optional relation
- `goalId` — optional relation
- `parentTaskId` — optional relation for subtasks
- `tags[]`
- `completedAt` — optional timestamp
- `completionNote` — optional
- `source` — `manual | quick_capture | recurring_instance | imported`
- `recurrenceRule` — optional structured rule, never free-form executable text

A task may belong to a project or goal, but deleting either must not delete the task. Mark broken relations as detached and preserve the task.

### `calendarEvent`
- `id`, `createdAt`, `updatedAt`
- `title`
- `startAt`, `endAt`
- `allDay`
- `notes` (optional)
- `linkedTaskIds[]`
- `source` — `manual | task_plan | habit_schedule`
- `timezoneId` (optional IANA timezone)

Do not imply that a task's planned time is actual time spent.

### `inboxCapture`
- `id`, `createdAt`, `updatedAt`
- `content`
- `captureType` — `task | idea | reminder | experience | note | undecided`
- `convertedToType` and `convertedToId` (optional)
- `processedAt` (optional)

## 5. Projects

### `project`
- `id`, `createdAt`, `updatedAt`, `deletedAt`
- `name`
- `description` (optional)
- `status` — `not_started | active | on_hold | completed | archived`
- `startAt`, `targetAt` (optional)
- `categoryId` (optional)
- `tagIds[]`
- `milestoneIds[]` (or resolve by indexed `projectId`)
- `completedAt` (optional)

Project progress should be computed from explicitly linked milestones/tasks using a documented rule. Do not silently treat task count as effort or importance.

## 6. Goals, milestones and habits

### `goal`
- `id`, `createdAt`, `updatedAt`, `deletedAt`
- `title`
- `description` (optional)
- `areaId` — built-in or custom category
- `status` — `active | paused | completed | abandoned`
- `startAt`, `targetAt` (optional)
- `successDefinition` — plain-language measurable outcome
- `progressMode` — `manual | milestones | linked_tasks`
- `progressValue` — optional 0–100 only for manual mode
- `completedAt` (optional)
- `reviewNote` (optional)

### `milestone`
- `id`, `createdAt`, `updatedAt`
- `goalId` (optional)
- `projectId` (optional)
- `title`
- `description` (optional)
- `status` — `not_started | active | completed | skipped`
- `targetAt` (optional)
- `completedAt` (optional)
- `sortOrder`

A milestone can belong to a goal, a project, or neither; if both are set, the relationship must be intentional. Deleting a parent must preserve milestone history.

### `habit`
- `id`, `createdAt`, `updatedAt`, `deletedAt`
- `name`
- `description` (optional)
- `schedule` — structured recurrence definition
- `trackingType` — `boolean | quantity | duration`
- `targetValue` (optional)
- `unit` (optional)
- `activeFrom`, `activeUntil` (optional)
- `reminder` (optional)
- `areaId` (optional)
- `archivedAt` (optional)

### `habitLog`
- `id`, `habitId`, `localDate`
- `status` — `completed | partial | skipped | not_recorded`
- `value` (optional number)
- `note` (optional)
- `recordedAt`, `updatedAt`
- Unique logical key: `habitId + localDate`; editing updates the day's log rather than creating duplicates.

Support daily, weekly, selected weekdays, and custom interval schedules. Missing logs are not automatically failures. No punitive streak mechanics.

## 7. Focus and digital wellbeing

### `focusStrategyProgress`
- `id`, `strategyId` — references bundled strategy content
- `favourite` — boolean
- `lastUsedAt` (optional)
- `customSettings` (optional bounded JSON)
- `updatedAt`

### `focusSession`
- `id`, `createdAt`, `updatedAt`
- `startedAt`, `endedAt` (optional until ended)
- `status` — `running | completed | interrupted | abandoned`
- `strategyId` (optional)
- `activityCategory` — `academics | project | reading | personal | custom`
- `activityLabel` (optional)
- `taskId`, `projectId`, `goalId` (optional)
- `plannedWorkSeconds`
- `plannedBreakSeconds`
- `actualWorkSeconds` — computed from event intervals, with explicit correction metadata
- `actualBreakSeconds`
- `shieldEnabled` — boolean
- `completionReason` (optional)
- `manualCorrection` — optional object with reason, correctedAt and original values

### `focusEvent`
- `id`, `sessionId`
- `type` — `work_started | break_started | paused | resumed | ended | correction`
- `occurredAt`
- `metadata` — allow-listed small object

Derive active work and breaks from event intervals. Pauses and idle time must not count as active work. Keep original events when a user corrects totals.

### `focusPreset`
- `id`, `name`
- `workSeconds`, `breakSeconds`, `cycles`
- `longBreakSeconds` (optional)
- `longBreakEvery` (optional)
- `breakMode` — `automatic | manual`
- `soundEnabled`, `notificationEnabled`
- `activityCategory`
- `updatedAt`

### `digitalWellbeingLog`
- `id`, `localDate`
- `userEnteredScreenTime` or supported device-derived aggregate only with explicit permission
- `reflection` (optional)
- `recordedAt`

Do not claim a PWA can block other Android apps. Native Focus Shield capabilities require separate Android implementation and user-granted permissions. Essential phone and emergency functions must remain available.

## 8. Journal privacy boundary

Journal content is a separate encrypted data domain. The ordinary application database may contain only non-sensitive metadata needed for navigation.

### `journalEntryMetadata` (ordinary IndexedDB)
- `id`
- `createdAt`, `updatedAt`
- `entryDate`
- `entryTypeId`
- `tagIds[]` — only if the user accepts that tags are not encrypted; safer default is to encrypt tags too
- `favourite` — only if the user accepts metadata leakage
- `encryptedPayloadId`
- `payloadVersion`

**Safer default:** encrypt title, body, tags, mood/reflection fields, and other revealing metadata together. Keep only random entry ID and minimum cryptographic envelope metadata outside ciphertext.

### Encrypted payload envelope
- `entryId`
- `cipher` — e.g. AES-GCM identifier
- `nonce` — unique per encryption operation
- `ciphertext`
- `kdfVersion`
- `keyEnvelopeVersion`
- `createdAt`

The PIN is an unlock credential, not the encryption key. Use a reviewed password/PIN-based KDF with a unique salt and a random data-encryption key (DEK); wrap the DEK with a key derived from the PIN. Use a fresh nonce for each encryption. Six-digit PINs have limited entropy; a local rate limit alone cannot stop offline guessing if an attacker copies the data. Provide a separate recovery mechanism and clear warnings that losing both credentials may make entries unrecoverable.

Do not store plaintext journal content in ordinary IndexedDB, localStorage, browser search indexes, logs, analytics, crash reports, or default backups. Backups must preserve ciphertext and cryptographic metadata. Never claim production-grade security without independent review and testing.

### Reflection records
Reflection guidance should initially use a curated offline library and optional local rules. Do not send journal text to an external AI or service without explicit, informed consent.

## 9. Learning and Growth

Shared catalogue assets are bundled/versioned separately from personal progress.

### Shared content item (static asset)
- `contentId`
- `contentType` — `course | subject | chapter | concept | flashcard | exam | strategy | article`
- `title`
- `body` — original or properly licensed material
- `parentContentId` (optional)
- `curriculum` — board, class, subject, stream as applicable
- `syllabusYear` (optional)
- `sourceRecords[]`
- `verificationStatus` — `verified | supplementary | unverified | needs_review`
- `contentVersion`
- `lastCheckedAt` (optional)

### `learningProgress`
- `id`, `contentId`
- `status` — `not_started | learning | revising | mastered`
- `confidence` — optional user-reported level
- `lastStudiedAt` (optional)
- `nextReviewAt` (optional)
- `notes` (optional, user-created)
- `updatedAt`

### `flashcardReview`
- `id`, `cardContentId`
- `reviewedAt`
- `recallResult` — `again | hard | good | easy`
- `responseTimeMs` (optional)
- `schedulerVersion`

### `knowledgeNote`
- `id`, `createdAt`, `updatedAt`, `deletedAt`
- `title`, `body`
- `contentLinks[]`
- `tagIds[]`
- `favourite`

### `contentSource`
- `sourceId`
- `publisherOrInstitution`
- `title`
- `url` (optional)
- `sourceType`
- `accessedAt`
- `licenceOrUsageNote`
- `verificationNote`

Important educational facts should be cross-checked. AI drafting alone is not verification. Unverified content must be labelled. Do not copy entire textbooks or protected source material.

## 10. Wisdom Library and Hall of Greatness

These are versioned shared content assets, not user records.

### `wisdomItem`
- `contentId`
- `kind` — `quote | original_phrase | perspective`
- `text`
- `displayAuthor`
- `themeIds[]`
- `provenance` — internal source and verification data
- `rightsStatus`
- `contentVersion`

Only display an attributed author when the attribution has been verified. Original LIFE OS phrases are attributed to LIFE OS.

### `personProfile`
- `personId`
- `displayName`
- `profileSummary`
- `lifeStory`
- `turningPoints[]`
- `achievements[]`
- `setbacks[]`
- `lessons[]`
- `sources[]`
- `lastVerifiedAt`
- `contentVersion`

Avoid arbitrary rankings and avoid equating wealth with human worth or success.

### `perspectiveHistory`
- `id`, `contentId`, `shownAt`
- Used to avoid immediate repetition across app reopenings.

## 11. Check-ins, wellbeing and personal insights

### `dailyCheckIn`
- `id`, `localDate`, `createdAt`, `updatedAt`
- `energy` — optional user-selected scale
- `moodLabel` — optional user-selected label
- `intention` (optional)
- `reflection` (optional)
- `sleepDurationMinutes` (optional user-entered)
- `movementNote` (optional)

Keep this optional and non-diagnostic. Avoid medical inferences.

### `lifeBalanceSnapshot`
- `id`, `localDate`
- `areas` — user-defined qualitative ratings/notes
- `createdAt`

### `insightPreference`
- `id`
- `enabledCategories[]`
- `dismissedInsightIds[]`
- `updatedAt`

Insights must be explainable, based on recorded data, and disclose the time window and limitations. Do not create one universal productivity score or present correlations as causes.

## 12. Finance basics

### `expense`
- `id`, `createdAt`, `updatedAt`
- `amountMinor` — integer in smallest currency unit (e.g. paise)
- `currency` — ISO 4217 code, default INR
- `occurredAt`
- `categoryId`
- `note` (optional)
- `paymentMethodLabel` (optional user-defined)

No bank credentials or automatic account access in v1. Finance tracking is manual and local.

## 13. Tags and categories

### `userTag`
- `id`, `name`, `colourToken` (optional), `createdAt`, `updatedAt`

### `userCategory`
- `id`, `domain` — e.g. task, goal, habit, expense
- `name`
- `isBuiltIn`
- `createdAt`, `updatedAt`

Built-in IDs must be stable across releases. User-created IDs must never collide with built-in IDs.

## 14. Backup and restore

### `backupRecord`
- `id`
- `createdAt`
- `appVersion`
- `databaseSchemaVersion`
- `backupFormatVersion`
- `includedDomains[]`
- `encryptedJournalIncluded` — boolean
- `integrityHash`
- `destinationLabel` (optional)
- `status` — `created | verified | failed`

Backup files should be user-controlled. Validate format, schema, integrity, and journal encryption envelope before restore. Restore into staging, validate relationships, then commit atomically where supported. Keep rollback capability until commit succeeds. Never overwrite current data silently.

## 15. Relationships (summary)

- Profile 1 → 1 Preferences
- Profile 1 → 1 Dashboard layout
- Project 1 → many Tasks and Milestones
- Goal 1 → many Milestones and optionally linked Tasks
- Habit 1 → many Habit logs
- Focus session 1 → many Focus events
- Task/Project/Goal 0..1 → many Focus sessions
- Journal entry 1 → 1 encrypted payload
- Shared content item 1 → many Learning progress/review records
- Wisdom item 1 → many Perspective history records

Relationships are references by stable ID. IndexedDB does not enforce relational foreign keys; validate references in application services and backup restore.

## 16. Derived analytics

Derived values should be computed from source records and not treated as independent truth:
- Daily/weekly/monthly focus time: sum actual work intervals, excluding breaks and pauses.
- Habit completion: completed/partial logs over scheduled opportunities; missing records remain unknown.
- Goal progress: use the goal's declared progress mode.
- Learning activity: use actual review/study events, not merely opening a screen.
- Forecasts: disclose data window, assumptions, and uncertainty.
- Life balance: show user-entered observations, not a medical or psychological assessment.

## 17. Out of scope for v1

- Cloud accounts and central user database
- Automatic cross-device sync
- Bank integrations
- Medical diagnosis or treatment
- PWA-level blocking of other Android apps
- Unreviewed AI-generated educational or psychological claims
- Cloud processing of private journal entries
- Personal document/resource vault
