# LIFE OS — UI Specification v1

**Status:** Pre-implementation specification. The approved Concept 1 visual direction is the design baseline; this document translates agreed behaviour into screen and component requirements. It is not a pixel-perfect implementation.

## 1. Product identity
- Name: LIFE OS
- Tagline: Your Life. Your World.
- Brand symbol: blue-to-teal infinity mark.
- No yellow star anywhere in logo, app icon, splash screen or UI.
- Philosophy: Don't just manage your life. Live it.
- Premium, calm, uncluttered, sophisticated visual language.

## 2. Approved colour tokens
- Abyss Navy `#071426`
- Midnight Ocean `#0B1F3A`
- Deep Sapphire `#123B63`
- Oceanic Blue `#174F83`
- Royal Atlantic `#286DA5`
- Black Sea Green `#062B2B`
- Emerald Abyss `#07534B`
- Deep Jade `#087F73`
- Ocean Teal `#16A394`
- Obsidian `#050608`
- Graphite `#171A20`
- Slate `#303640`
- Silver `#AAB4C0`
- Pearl `#E7EDF3`
- White `#FFFFFF`

Dark and light themes are required. Accent selection is independently adjustable. Purple and gold may appear as restrained secondary accents where consistent with the approved concept. Do not invent new core palette colours without design review.

Typography direction previously proposed: Orbitron for selected display headings, Inter for body, Montserrat for selected UI labels. Confirm font licensing, readability and fallback behaviour before bundling.

## 3. Global navigation and shell
Six primary destinations in bottom navigation:
1. Home
2. Growth
3. Focus
4. Goals
5. Journal
6. Insights

Settings and Universal Search are secondary destinations. Navigation must remain usable on narrow mobile screens and with larger text. Preserve scroll state where reasonable when switching tabs. Use clear active-state indication beyond colour alone.

## 4. Shared interaction principles
- Save meaningful changes immediately and show a clear saved/error state.
- Avoid destructive actions without confirmation and explain consequences.
- Use undo where practical for reversible changes.
- Empty states explain what the feature does and offer one useful next action.
- Loading, offline, error and permission-denied states must be designed.
- Respect reduced-motion preference.
- Never imply a feature works when the required browser or Android capability is unavailable.
- Do not rely on colour alone to communicate status.
- Use accessible labels, focus order, keyboard support where applicable and adequate touch targets.

## 5. Home
### Header
- Personal greeting.
- Date/context where useful.
- Entry points to search and settings.

### Dashboard
Balanced density with:
- Daily Perspective
- Quick Actions
- Today's Overview
- Tasks
- Goals
- Life Balance
- Personal Suggestions

Widgets can be reordered, hidden and restored. Persist layout locally. Daily Perspective changes on app reopen, not every tab navigation; persist display history and avoid immediate repetition.

## 6. Growth
Category-first Education navigation:
- School
- Undergraduate
- Postgraduate
- Examinations

Growth sections:
- Education
- Skills Academy
- Knowledge Library
- Mind & Brain

Search and filters operate within the selected category. Show board/class/subject/syllabus year for school content. Show source and verification status in content details. Clearly distinguish official material from supplementary explanations.

## 7. Focus
Sections:
- Focus Now
- Strategies
- Custom Timer
- Focus Shield
- History & Analytics

Focus Now: select task/activity, strategy or preset, and begin a session.

Strategies library: explain what it is, how it works, why use it, suitable tasks, who may find it useful, advantages/limitations, steps, example schedule, evidence/limitations and customisation. Distinguish evidence-backed learning techniques from practical planning frameworks and flexible routines.

Timer: Pomodoro presets and custom durations, break duration, cycles, optional long breaks, auto/manual breaks, category, sound/notifications and saved presets.

History: session timeline and summaries based on actual recorded intervals. Separate active work, breaks and pauses.

Focus Shield: PWA can only manage in-app behaviour. Cross-app Android restrictions require a separate native companion and explicit platform permissions. Never disable essential phone/emergency/system functions or trap the user. Any early-exit friction must retain a safe way to regain essential device access.

## 8. Goals
Four areas:
- Goals
- Habits
- Projects
- Milestones

Support built-in and custom goal categories. Habit schedules support daily, weekly, selected days and custom intervals. Goal progress can be manual, milestone-based or linked-task-based. Allow plan changes without erasing history. Avoid punitive streaks or guilt-driven messaging.

## 9. Journal
Entry types:
- Daily Diary
- Reflections
- Memories
- Decision Journal
- Gratitude
- Ideas
- Personal Growth
- Free Writing
- Custom categories

Support minimal and structured editors, optional prompts during and after writing, search, tags, calendar, favourites, optional reminders, optional reflection/mood logs and a Life Timeline from selected entries/milestones.

Security UI must explain local encryption, PIN limitations, recovery, backup behaviour and consequences of lost credentials. Never claim the six-digit PIN alone is encryption. Never transmit journal text to external services without explicit informed consent.

## 10. Insights
Reports:
- Daily
- Weekly (Sunday week start)
- Monthly
- Quarterly
- Half-yearly
- Annual

Sections:
- Productivity Reports
- Learning Analytics
- Focus Analytics
- Goals & Habits Analytics
- Life Balance Monitor
- Personal Intelligence

Present visuals plus plain-language explanations and practical recommendations. State data window, assumptions and uncertainty. Use recorded data only; do not invent activity or infer diagnoses. Offer PDF reports, CSV export and custom analytics where implemented.

## 11. Secondary areas
- Planner / Tasks / Calendar
- Basic manual finance and expense tracking
- Basic wellbeing tracking
- Personal Knowledge Library
- Universal Search
- Settings / Data Laboratory
- Daily Check-in & Review
- Universal Life Inbox
- Personal Interests Explorer
- Achievements and Milestone Memories
- Hall of Greatness
- Daily Perspective / Wisdom Library
- Personal Operating Manual from user-approved reflections
- Simple Mode / Advanced Mode

Do not add the removed personal document/resource vault.

## 12. Settings and Data Laboratory
Include theme/accent, interests, dashboard configuration, notifications, privacy/security, backup/restore, data export, storage status, app version, content version and accessibility preferences. Explain local-only storage and browser data-loss risks. Monthly backup reminder should show last successful backup and offer backup now, remind later or dismiss.

## 13. Responsive states
Design and test at minimum:
- narrow Android phone portrait
- larger phone portrait
- tablet width
- desktop browser

Mobile is the primary experience. Avoid desktop layouts that force horizontal scrolling on phones.

## 14. Design handoff requirements
Before implementation, each screen should have:
- layout hierarchy and component inventory
- interaction/state table
- empty/loading/error/offline states
- responsive notes
- accessibility notes
- data dependencies
- acceptance criteria

The previously generated concept image is a visual reference only, not production UI assets or implementation.
