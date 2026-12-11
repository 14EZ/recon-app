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

## What's built

**Phase 1 — core**

| Area | Included |
|---|---|
| Dashboard | Greeting, quick access (My Stuff, Schedule, Map, Daily Logs), missing updates, today's jobs and events, overdue tasks, upcoming inspections/deliveries, needs-attention, filters (Active, Nearby, Recent, Starred, Latest Activity, Completed), activity feed |
| Projects | Create / edit / archive / duplicate / star / delete, search, status + sort filters, all spec fields, templates, customizable statuses |
| Workspace | Header with address, status, progress and Update / Photo / Task / Event / Full log / Google & Apple Maps / Call; tabs Overview, Daily Logs, Tasks, Photos, Schedule, Documents; linked subs & suppliers; change history |
| Phases | From templates, add/remove/reorder, status, progress, weight, dates, contractor, notes, dependencies; progress manual or from phases/tasks |
| Daily logs | All spec fields (mostly optional), autosaving drafts, edit, chronological history, photos, dictation where supported |
| Quick Update | Job → note/dictation → photos → optional status/progress → save |
| Photos | Camera + multi-upload, originals + thumbnails, capture time from EXIF, optional location tag (opt-in), categories, favorites, full-screen viewer, annotations, batch categorize/delete, download, share, cover photo |
| Tasks / My Stuff | List, Kanban (drag-and-drop), calendar; checklist, recurrence, dependencies, overdue indicators; My Stuff with tasks, events, inspections, deliveries and reminders |
| Customers | Directory with call / text / email, linked jobs and documents |

**Phase 2 — scheduling, contacts, documents, reminders**

| Area | Included |
|---|---|
| Schedule | Day, week, month and project timeline (Gantt) views; work, subcontractor visits, deliveries, inspections, meetings, site visits, walkthroughs, milestones, personal reminders; drag-and-drop rescheduling; overlap warnings; project/type color coding |
| Contacts | Personal directory of subs, suppliers, inspectors (name, company, trade, phone, email, notes); link to jobs and events |
| Documents | Upload any file type, categories, search, preview (images, PDF, text), open/download, link to project, phase, task or customer |
| Notifications | Device notifications (opt-in) or in-app reminders for events (configurable lead time), tasks due/overdue (7 AM), and missing daily updates (configurable time) |

**Phase 3 — marketing & map**

| Area | Included |
|---|---|
| Map | Project markers colored by status, filters, nearby jobs with distance (asks for location only when tapped), Google/Apple Maps directions, "Find on map" lookup or drop a pin |
| Portfolio | Mark photos for your portfolio from the viewer; grouped by job with suggestions |
| Before & After | Pick a job and two photos, drag-to-compare slider |

**Not built**

- **AI assistant.** It needs an AI provider API key kept on a server, and this build is a static site with no server. It can be added together with Supabase (an Edge Function holds the key).
- **Cross-device sync.** Arrives with Supabase.
- **Login.** Left out per the owner's decision.

Privacy notes: map tiles come from OpenStreetMap. "Find on map" sends that one address to OpenStreetMap's public lookup, and only after you confirm. Your location is never stored, except on photos where you tick "Tag with my location".

Sample jobs, customers, contacts and events are labeled **[Sample]** / **(sample)** and are removed with *Data & Backup → Remove sample data*.

## Architecture

```
src/lib/types.ts          domain model
src/lib/data/store.ts     DataStore interface  ← the only thing the app talks to
src/lib/data/local.ts     IndexedDB implementation (current)
src/lib/data/index.ts     picks the implementation (one line to swap)
src/lib/actions.ts        domain operations (create job, save log, quick update…), backend-agnostic
src/lib/derive.ts         overdue, missing updates, progress, search, schedule overlaps, distance
src/lib/reminders.ts      which reminders are due (pure, unit-tested)
src/lib/geo.ts            location, address lookup, directions links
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
- Reminders only fire while the app is open or backgrounded (no server push without Supabase).
- iPhone notifications require adding the app to the Home Screen (iOS 16.4+).
- Dictation uses the browser's speech recognition (Chrome, Safari on iOS 14.5+); the button hides where it's unavailable.
- Browsers can evict site data under storage pressure; installing the app to the home screen and exporting backups reduce the risk.
