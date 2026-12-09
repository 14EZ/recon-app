# Reconstruction — project management (single-owner MVP)

Mobile-first PWA for tracking reconstruction and remodeling jobs: dashboard, projects, construction phases,
daily logs and Quick Update, photos, tasks, My Stuff and a customer directory.

> **Test build storage:** all data (including original photos) is saved **in the browser on each device**
> (IndexedDB). It works offline and survives closing the app, but phone and computer do **not** sync yet.
> Use *Data & Backup → Export* to move data between devices. Supabase replaces this layer later.

## Run locally

Requires Node 20+.

```bash
npm install
npm run dev          # http://localhost:3000
```

To try it on your phone on the same Wi-Fi: `npm run dev -- -H 0.0.0.0`, then open `http://<your-mac-ip>:3000`.
(The camera and installing the app need HTTPS, so use a deployed URL for those.)

## Tests

```bash
npm test             # data-layer workflow tests (Vitest + fake IndexedDB)
npm run test:e2e     # builds, then clicks through the acceptance flow at phone and desktop sizes (Playwright)
```
First run of e2e: `npx playwright install chromium`.

## Deploy (static)

`npm run build` writes a fully static site to `out/`. Any static host works:

- **Vercel:** import the folder/repo, framework = Next.js, no env vars needed. Done.
- **Netlify / Cloudflare Pages:** build command `npm run build`, publish directory `out`.

Then on your phone: open the URL → Share → *Add to Home Screen* (iOS) or *Install app* (Android).

## What's built (Phase 1)

| Area | Included |
|---|---|
| Dashboard | Greeting, quick access, missing updates today, today's jobs, overdue tasks, upcoming inspections/deliveries, needs-attention, project filters (Active, Recent, Starred, Latest Activity, Completed), activity feed |
| Projects | Create / edit / archive / duplicate / star / delete, search, status + sort filters, all spec fields, templates, customizable statuses |
| Workspace | Header with address, status, progress, Update / Photo / Task / Full log / Directions / Call; tabs Overview, Daily Logs, Tasks, Photos; change history |
| Phases | From templates, add/remove/reorder, status, progress, weight, dates, contractor, notes, dependencies; progress manual or from phases/tasks |
| Daily logs | All spec fields (mostly optional), autosaving drafts, edit, chronological history, photos, dictation where the browser supports it |
| Quick Update | Job → note/dictation → photos → optional status/progress → save |
| Photos | Camera + multi-upload, originals + thumbnails, categories (editable), favorites, full-screen viewer, batch categorize/delete, download, share, cover photo, chronological history |
| Tasks / My Stuff | List, Kanban (drag-and-drop), calendar; checklist, recurrence, dependencies, overdue indicators; My Stuff grouped by project |
| Customers | Directory with call / text / email, linked jobs |
| Settings | Company name, statuses, phase library, templates, photo categories, reminder toggle, backup/restore, sample data |

Hidden until built: Schedule, Map, Contacts, Documents, Portfolio, Before & After, Notifications, AI assistant.
No login, per owner's decision.

Sample jobs are labeled **[Sample]** and are removed with *Data & Backup → Remove sample data*.

## Architecture

```
src/lib/types.ts          domain model
src/lib/data/store.ts     DataStore interface  ← the only thing the app talks to
src/lib/data/local.ts     IndexedDB implementation (current)
src/lib/data/index.ts     picks the implementation (one line to swap)
src/lib/actions.ts        domain operations (create job, save log, quick update…), backend-agnostic
src/lib/derive.ts         overdue, missing updates, progress, search
src/app/*                 pages;  src/components/*  shell, forms, overlays
```

## Switching to Supabase later

1. Create a Supabase project; copy `.env.example` → `.env.local` and fill in the URL and keys.
2. Run `supabase/migrations/0001_init.sql` (SQL editor or `supabase db push`).
3. Add `src/lib/data/supabase.ts` implementing `DataStore` (tables = collection names, files in the `files` bucket),
   and change the one line in `src/lib/data/index.ts`.
4. Import an exported backup to move existing test data into Supabase.
5. Static hosting keeps working; the anon key is designed to be public.

### Security decision (needed before Supabase)

Right now data never leaves each device. Once it's in Supabase with **no login**, anyone who finds the app URL
could read and change customer names, addresses and photos. The original spec asked for one private owner login
for this reason. Option A in the migration (a single owner login, sign-up disabled) is a small addition. Decide when connecting Supabase.

## Known limits of this build

- No sync between devices (by design until Supabase).
- Photo capture time comes from the file's timestamp (EXIF isn't parsed); no location metadata or annotations yet.
- Dictation uses the browser's speech recognition (Chrome, Safari on iOS 14.5+); the button hides where it's unavailable.
- Browsers can evict site data under storage pressure; installing the app to the home screen and exporting backups reduce the risk.
