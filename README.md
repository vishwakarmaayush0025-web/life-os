LIFE OS
Your Life. Your World.
LIFE OS is an offline-first personal productivity and growth workspace. This repository contains the first runnable PWA starter.
Current starter scope (v0.1.0)
Responsive six-tab app shell: Home, Growth, Focus, Goals, Journal, Insights.
Dark/light theme toggle.
Local task creation, completion and deletion using IndexedDB.
Basic service-worker app-shell caching.
No account, backend, analytics service or cloud database.
Important limitations
This is a starter, not the complete LIFE OS product.
Journal encryption is not implemented yet. The Journal screen is a placeholder. Do not enter sensitive or private journal content.
Focus timer/history, full goals/habits/projects, educational catalogue, insights, backup/restore and native Android Focus Shield are not implemented yet.
PWA cannot block other installed Android apps.
Offline behaviour should be tested after deployment over HTTPS. GitHub Pages supports HTTPS.
Browser storage may be cleared or evicted. Export/backup functionality is not yet implemented.
Run locally
Requires Node.js 20+.
npm install
npm run dev
Build
npm run build
npm run preview
Deploy to GitHub Pages
Use repository Settings → Pages and configure a GitHub Actions workflow for Vite. The starter is configured with a relative base path, but deployment still needs to be configured and tested for the repository.
Design identity
The approved blue-to-teal infinity mark and palette are used. No yellow star is included.
