# LIFE OS — Data Dictionary v1

## Naming and types

- IDs: UUID strings, generated locally.
- Timestamps: ISO-8601 UTC strings (e.g. `2026-12-25T12:30:00.000Z`).
- Local dates: `YYYY-MM-DD`, interpreted with the device timezone captured where needed.
- Durations: integer seconds unless a field explicitly says minutes or milliseconds.
- Money: integer minor units plus ISO currency code; INR amounts use paise.
- Booleans: true/false; avoid string booleans.
- Enumerations: lowercase stable tokens; never persist translated display labels.
- Arrays: deduplicate IDs and preserve order only where order has meaning.
- User text: plain text in v1; render safely as text, never trusted HTML.
- JSON settings: allow-listed shape, bounded size and depth.

## Validation baseline

- Required title/name fields: trim whitespace; reject empty values.
- IDs are immutable after creation.
- `updatedAt` changes on every successful mutation.
- End timestamps cannot precede start timestamps.
- Durations cannot be negative.
- Percentage values must be within 0–100.
- Currency amounts must be non-negative for expense records; refunds should use a separately defined transaction type in a later version.
- Recurrence rules must use a validated schema, not executable strings.
- Unknown enum values from newer backups must be preserved where safe or reported; never silently coerce them into a different meaning.
- Limit user text lengths and JSON payload sizes to prevent accidental storage abuse.

## Deletion and history

- Archive or soft-delete goals, projects, habits and tasks where history is meaningful.
- Deleting a parent record must not cascade-delete historical focus sessions, habit logs or completed milestones.
- Provide explicit permanent-delete controls for sensitive data.
- Journal deletion must remove ciphertext and relevant metadata, with a clear confirmation. Explain backup copies are unaffected.

## Privacy classification

| Classification | Examples | Handling |
|---|---|---|
| Ordinary personal | tasks, goals, preferences | Local IndexedDB |
| Sensitive personal | check-ins, expenses, wellbeing notes | Local IndexedDB; exclude from telemetry |
| Highly sensitive | journal text, title, tags, mood/reflection | Encrypt before persistence |
| Shared public catalogue | verified study content, wisdom items | Versioned static app assets |

No personal record should be transmitted to a server in v1.
