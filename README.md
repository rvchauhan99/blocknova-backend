# BlockNova Backend (Firebase Functions)

Backend repository for BlockNova.

## Scope

- Firebase Cloud Functions
- Firestore rules and indexes
- Leaderboard server authority (endless mode)
- Anti-abuse validation for submitted runs

## Source-of-truth docs

Read docs in the parent project:

- `../.cursor/docs/KNOWLEDGE_BASE.md`
- `../.cursor/docs/EXECUTION_STAGES.md`
- `../.cursor/docs/BACKEND_SYSTEMS.md`
- `../.cursor/docs/API_CONTRACT.md`
- `../.cursor/docs/QA_RELEASE_CHECKLIST.md`

## Prerequisites

- Node.js 20
- **JDK 21+** (required by current `firebase-tools` for Firestore emulators)
- Firebase CLI (`npm i -g firebase-tools`)
- Logged in: `firebase login`

## Bootstrap status

- Functions TypeScript scaffold: done
- Firestore config files: done
- `health` endpoint: done
- Callables implemented: `submitRun`, `getLeaderboard` (see `functions/src/`)

## Commands

From repo root:

```bash
cd functions
npm install
npm run build
npm run serve
```

From repo root (alternative emulator command):

```bash
firebase emulators:start --only functions,firestore
```

## Current endpoint surface

- HTTP `health` for smoke checks
- Callables: `submitRun` (auth), `getLeaderboard`
