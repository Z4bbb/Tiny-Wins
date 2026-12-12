# Tiny Wins

*Little things count.* A private journal for small victories and moments worth remembering. No accounts, no server, no streaks.

## Run it

Needs Node.js 22.12 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the build (service worker and offline support work here, not in `dev`) |
| `npm test` | Unit and integration tests (Vitest) |
| `npm run test:e2e` | End-to-end tests against a fresh build (Playwright). Port 4173 must be free |
| `npm run icons` | Regenerate app icons from `public/favicon.svg` |

Before the first end-to-end run: `npx playwright install chromium webkit`.

## Deploy to Vercel

`vercel.json` already sets the framework and cache headers. No environment variables.

- **From Git:** push this folder to its own repository, then in Vercel choose *Add New → Project* and import it. The detected settings (`npm run build`, output `dist`) are correct.
- **From your machine:** `npx vercel` for a preview, `npx vercel --prod` for production.

The app expects to be served from the root of a domain.

Entries are stored per web address. A journal written on `localhost` or on a preview URL does not appear on the production URL; move it with *Your data → Export backup*, then restore it there.

## Structure

```
src/
  data/        types, database, entry access, pure queries, backup
  lib/dates.ts local calendar dates
  hooks/       journal subscription, clock, hash router
  components/  app shell, entry form, dialogs, lists
  pages/       Home, Calendar, All wins, Recap, Your data
tests/unit/    Vitest
tests/e2e/     Playwright
```

UI code never touches IndexedDB directly; it goes through `src/data/`.

## Data

IndexedDB database `tiny-wins`, one table `entries`, keyed by `id` and indexed by `entryDate`.

| Field | Meaning |
| --- | --- |
| `id` | Random UUID |
| `content` | Up to 2000 characters |
| `emoji` | Optional |
| `entryDate` | Local calendar day, `YYYY-MM-DD` |
| `createdAt` | ISO timestamp, never changes |
| `updatedAt` | ISO timestamp of the last edit |

`entryDate` is a plain string and is never converted through UTC, so an entry cannot shift to a neighbouring day.

**Changing the schema:** add a new `this.version(n)` in `src/data/db.ts`; never edit a released one. If the backup format changes, raise `SCHEMA_VERSION` in `src/data/backup.ts` and keep reading older files.

**Backups** are JSON with `app`, `schemaVersion`, `exportedAt` and `entries`. Importing is all-or-nothing. *Add to my journal* never modifies existing entries (a clashing id is kept as a second copy); *Replace* needs confirmation.

Browser storage is not encrypted, and clearing site data erases the journal.
