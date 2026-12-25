# LIFE OS — Implementation Notes v1

## 1. Suggested IndexedDB stores

Create stores with stable primary keys and indexes appropriate to the access patterns:

- `profile`
- `preferences`
- `dashboardLayout`
- `tasks` — indexes: status, dueAt, projectId, goalId, updatedAt
- `calendarEvents` — indexes: startAt, endAt
- `inboxCaptures` — indexes: createdAt, processedAt
- `projects` — indexes: status, targetAt
- `goals` — indexes: status, targetAt, areaId
- `milestones` — indexes: goalId, projectId, targetAt
- `habits` — indexes: archivedAt
- `habitLogs` — compound unique index: habitId + localDate
- `focusSessions` — indexes: startedAt, status, taskId, projectId
- `focusEvents` — indexes: sessionId + occurredAt
- `focusPresets`
- `journalEnvelopes` — ciphertext and cryptographic envelope only
- `journalEntryMetadata` — minimum non-revealing metadata only
- `learningProgress` — indexes: contentId, nextReviewAt
- `flashcardReviews` — indexes: cardContentId + reviewedAt
- `knowledgeNotes` — indexes: updatedAt
- `dailyCheckIns` — unique index: localDate
- `lifeBalanceSnapshots` — unique index: localDate
- `expenses` — indexes: occurredAt, categoryId
- `userTags`
- `userCategories`
- `backupRecords`
- `perspectiveHistory` — indexes: shownAt

Shared catalogue assets should be shipped as static versioned files and cached by the service worker; do not copy the full catalogue into every user's personal records.

## 2. Application service boundaries

UI components should call domain services rather than directly mutating IndexedDB:
- `TaskService`
- `GoalService`
- `HabitService`
- `FocusSessionService`
- `JournalCryptoService`
- `LearningProgressService`
- `InsightService`
- `BackupService`
- `ContentCatalogueService`

Each service validates input, writes atomically where possible, updates timestamps, and emits a local application event only after persistence succeeds.

## 3. Journal cryptography boundary

- Use a reviewed cryptographic design and browser Web Crypto primitives.
- Derive a wrapping key from the PIN using a deliberately costly, versioned KDF with unique random salt.
- Generate a random DEK and wrap it; use the DEK for journal payload encryption.
- Use authenticated encryption such as AES-GCM with a fresh unique nonce per encryption.
- Store KDF parameters and versioned key-envelope metadata with ciphertext.
- Never reuse a nonce with the same AES-GCM key.
- Keep decrypted content in memory only while unlocked; clear references and lock on timeout/background according to the UX design.
- A six-digit PIN is low entropy. A copied offline database can be attacked outside UI rate limits. Provide a separate recovery key/passphrase and clear loss warnings.
- Do not implement custom cryptography. Obtain independent security review before making security claims.

## 4. Backup pipeline

1. Ask the user which domains to include; journal is encrypted by default in the export.
2. Snapshot a consistent database view.
3. Serialize a versioned manifest and records.
4. Include encrypted journal envelopes, never plaintext.
5. Compute integrity metadata.
6. Write a user-controlled file.
7. Re-open and verify the generated backup before marking it successful.
8. Record last successful backup date.

Restore:
1. Parse into an isolated staging area.
2. Validate format version, schema version, integrity, required fields and record sizes.
3. Validate references and encrypted journal envelope structure.
4. Preview import/replace/merge behavior.
5. Require explicit confirmation.
6. Commit atomically where supported; retain rollback until successful.
7. Report skipped or incompatible records clearly.

## 5. Migration discipline

- Every database schema change has a numbered migration.
- Migrations are deterministic and idempotent where feasible.
- Back up before destructive migrations.
- Test upgrade from each supported prior version.
- Never drop unknown user data silently.
- Keep shared content version separate from personal database schema version.

## 6. Reliability and privacy tests

Minimum tests before release:
- Save and reload every record type offline.
- Kill/reopen app during writes; verify no partial records.
- Check recurrence edge cases: month end, leap day, daylight-saving changes, timezone changes.
- Confirm habit logs do not duplicate for a local date.
- Confirm focus breaks and pauses are excluded from active work.
- Confirm manual corrections preserve original event history.
- Search/export/logging scans confirm no journal plaintext leakage.
- Wrong PIN, recovery, lock timeout, corrupted ciphertext and missing recovery credential tests.
- Backup corruption, unsupported version, partial restore and rollback tests.
- Confirm no personal network requests occur in normal v1 operation.
