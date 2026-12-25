# LIFE OS — Planned repository structure

```text
life-os/
├── README.md
├── docs/
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── DATA_MODEL.md                 # next design deliverable
│   ├── CONTENT_STANDARDS.md          # source and verification rules
│   ├── UI_SPECIFICATION.md           # six screen specifications
│   └── TEST_PLAN.md                  # acceptance and release gates
├── public/
│   ├── icons/
│   ├── manifest.webmanifest
│   └── service-worker.js
├── src/
│   ├── app/
│   │   ├── main.ts
│   │   ├── router.ts
│   │   └── app-shell.ts
│   ├── core/
│   │   ├── database/
│   │   ├── migrations/
│   │   ├── backup/
│   │   ├── crypto/
│   │   ├── search/
│   │   ├── notifications/
│   │   └── validation/
│   ├── modules/
│   │   ├── home/
│   │   ├── growth/
│   │   ├── focus/
│   │   ├── goals/
│   │   ├── journal/
│   │   └── insights/
│   ├── content/
│   │   ├── curriculum/
│   │   ├── examinations/
│   │   ├── flashcards/
│   │   ├── focus-strategies/
│   │   ├── daily-perspective/
│   │   ├── hall-of-greatness/
│   │   └── mind-and-brain/
│   └── styles/
│       ├── tokens.css
│       ├── themes.css
│       └── global.css
├── android-native/
│   └── README.md                     # future Kotlin companion
└── tests/
    ├── unit/
    ├── integration/
    └── e2e/
```

## Folder ownership

- `app/`: startup, routing and global shell only.
- `core/`: shared infrastructure; no screen-specific UI.
- `modules/`: each of the six destinations owns its presentation and module logic.
- `content/`: versioned bundled reference material, separate from personal records.
- `styles/`: shared design tokens and themes.
- `android-native/`: future native Android work; not part of the PWA build.
- `tests/`: tests grouped by scope.
