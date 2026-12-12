# Reconstruction — project management (single-owner MVP)

Mobile-first PWA for tracking reconstruction and remodeling jobs: dashboard, projects, construction phases,
daily logs and Quick Update, photos, tasks, My Stuff and a customer directory.

> **Storage:** every device keeps a full copy (works offline). With Supabase configured, a private login protects
> the data and it syncs between your phone and computer — see *Cloud sync with Supabase* below.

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
| Dashboard | Greeting, quick access (My Stuff, Schedule, Map, Daily Logs), missing updates, today's jobs and events, overdue tasks, upcoming inspections/deliveries, needs-attention, filters (Active, Recent, Starred, Latest Activity, Completed), activity feed |
| Projects | Minimal "New job" form (address, optional nickname, customer or name + phone, salesman, notes); the job is named by its address unless it has a nickname; full details under "More details" when editing; archive / duplicate / star / delete, search, filters, customizable statuses |
| Workspace | Header with address, status, progress and Update / Photo / Task / Event / Full log / Google & Apple Maps / Call; tabs Overview, Daily Logs, Tasks, Photos, Schedule, Documents; linked subs & suppliers; change history |
| Phases | From templates, add/remove/reorder, status, progress, weight, dates, contractor, notes, dependencies; progress manual or from phases/tasks |
| Daily logs | All spec fields (mostly optional), autosaving drafts, edit, chronological history, photos, dictation where supported |
| Quick Update | Job → note/dictation → photos → optional status/progress → save |
| Photos | Camera + multi-upload, originals + thumbnails, capture time from EXIF, categories, favorites, full-screen viewer, annotations, batch categorize/delete, download, share, cover photo |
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
| Map | Google Maps view of job pins (colored by status, numbered on the route), pins placed automatically from addresses and draggable; route builder: pick up to 10 jobs, reorder or "Shortest order", open the whole route in Google Maps. The app never reads your location. |
| Portfolio | Mark photos for your portfolio from the viewer; grouped by job with suggestions |
| Before & After | Pick a job and two photos, drag-to-compare slider |

**Not built**

- **AI assistant.** It needs an AI provider API key kept on a server, and this build is a static site with no server. It can be added together with Supabase (an Edge Function holds the key).

Location & privacy: the app never asks for or stores your location. The map only shows job pins; job addresses are sent to Google to place them, and routes open in Google Maps (which uses your position itself).

**Google Maps setup:** in Google Cloud Console create a project with billing, enable *Maps JavaScript API* and *Geocoding API*, create an API key restricted to your site addresses (HTTP referrers) and to those two APIs, and set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` in `.env.local` and on your host. Without a key the map falls back to OpenStreetMap.

Sample jobs, customers, contacts and events are labeled **[Sample]** / **(sample)** and are removed with *Data & Backup → Remove sample data*.

## Design

The interface follows the recon design system (`recon-redes.html`): warm ground `#F2F0EB`, white surfaces without borders,
ink `#0B0B0C` for every primary action, and one Signal accent `#FF5A1F` per view (the missing-update block, the camera).
Headings and numbers use Space Grotesk, text uses Inter (self-hosted via `next/font`). Controls are pills; cards use
22 px (phone) / 28 px (desktop) radii. Shared pieces live in `src/components/ui.tsx`; the loading screen is the wordmark
with the raised half-o dropping in (logo only).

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

## Cloud sync with Supabase (login + phone ↔ computer)

The app is **local-first**: every device keeps a full copy (instant, works offline) and a sync engine
(`src/lib/data/synced.ts`) pushes changes to Supabase and pulls changes from other devices
(every minute, on reconnect, and live via Realtime). Photos and documents go to a private Storage bucket
and download on demand. Last write wins per record.

One-time setup:

1. **Create the tables**: Supabase dashboard → *SQL Editor* → paste `supabase/migrations/0001_init.sql` → *Run*.
2. **Turn off public sign-ups**: *Authentication → Sign In / Providers* → turn off **Allow new users to sign up**.
3. **Create your login**: *Authentication → Users → Add user → Create new user* (email + password, tick *Auto Confirm User*).
4. **Password-reset links**: *Authentication → URL Configuration* → Site URL = your deployed URL; add `http://localhost:3000` to Redirect URLs.
5. **Configure the app**: copy `.env.example` to `.env.local` and fill in the Project URL and anon public key
   (*Project Settings → API*). On Vercel/Netlify add the same two variables in the project's environment settings and redeploy.

On first sign-in, a device uploads anything it had locally (sample jobs are not duplicated) and downloads the cloud copy.
Signing out removes the device's local copy. With the two variables empty, the app runs the local-only build (no login).

## Known limits of this build

- Sync conflicts are last-write-wins per record (fine for one owner).
- Reminders only fire while the app is open or backgrounded (no server push).
- iPhone notifications require adding the app to the Home Screen (iOS 16.4+).
- Dictation uses the browser's speech recognition (Chrome, Safari on iOS 14.5+); the button hides where it's unavailable.
- Browsers can evict site data under storage pressure; installing the app to the home screen and exporting backups reduce the risk.
