# AC Runtime Tracker

A mobile-first Progressive Web App that records how many hours a home air conditioner has been running. It runs entirely in the browser. There is no backend, account or cloud database, and all records are stored in `localStorage` on the device.

The UI follows the **"Cool Breeze"** design system from the Google Stitch project *AC Runtime Tracker*. That covers its colours, typography (Wix Madefor Display, Instrument Sans, Source Code Pro), radii, and the light and night modes.

## Features

- **Live local clock**, using the browser's timezone.
- **Clock-style date and time picker.** Dates and times are chosen on scroll wheels (day, hour, minute, AM/PM) like a phone clock app. Tap a row to open its wheels; they also work with the arrow keys.
- **Start sessions.** A session starts now by default, and you can edit the start date and time. Only one session can be active at a time.
- **Accurate live timer.** Elapsed time is always computed from the saved start timestamp, so it stays correct after a refresh or a browser restart.
- **Scheduled stop.** Choose 30 min, 1, 2, 4, 6 or 8 hrs, or a custom hours and minutes value. The scheduled stop time is shown and saved.
  - While the app is open, the session auto-stops at the scheduled time.
  - If the app was closed when the time passed, the session is completed **at the scheduled time** the next time it opens, never at the reopen time. An info tooltip explains this browser limitation.
- **Manual stop.** The stop time defaults to now, can be corrected, and must be after the start.
- **Manual entries.** Enter start and end dates and times plus an optional note. The duration is calculated automatically, and sessions can cross midnight.
- **Totals** for today, this week (using the locale's first day of the week), this month and all time. A session that crosses a boundary is split between the periods. Durations are stored as integer milliseconds.
- **History**, newest first, filterable by period and type. Entries can be edited, or deleted after confirmation, and a deletion can be undone.
- **Overlap warning** when a new or edited session overlaps another one. You can go back or save anyway.
- **Data safety.** Export to JSON, import a validated backup with a confirmation step, and clear all data after typing "DELETE". If the saved data can't be read, it is backed up rather than overwritten.
- **Light, dark and system themes**, plus a 12- or 24-hour time format.
- **Installable and offline-capable** (PWA service worker and manifest).
- **Accessibility.** Semantic HTML, labelled controls, visible focus rings, ≥44 px touch targets, native modal dialogs with focus handling, `aria-live` toasts, timer announcements once per minute, and colour pairs checked against WCAG 2.1 AA.

## Requirements

- Node.js 20 or newer (developed on Node 26)
- npm 10 or newer

## Commands

```bash
npm install          # install dependencies
npm run dev          # start the dev server at http://localhost:5173
npm test             # run all Vitest + React Testing Library tests once
npm run test:watch   # tests in watch mode
npm run typecheck    # TypeScript compiler, no output files
npm run build        # type-check and build the production bundle into dist/
npm run preview      # serve the production build at http://localhost:4173
npm run generate-icons  # regenerate PWA PNG icons from public/icon.svg
```

To try it on a phone during development, run `npm run dev -- --host` and open the printed network URL on a device on the same Wi-Fi.

### Installing as an app

Serve the production build over HTTPS (any static host works; `localhost` also counts as secure). Then:

- **Android (Chrome):** menu → *Install app* / *Add to Home screen*.
- **iPhone (Safari):** Share → *Add to Home Screen*.

## Architecture

```
src/
  types/session.ts              Stored data types (ACSession, AppData v1, Preferences)
  utils/                        Pure logic, no React
    duration.ts                 Integer-ms arithmetic and duration formatting
    dateFormatting.ts           date-fns formatting/parsing in local time
    sessionCalculations.ts      Totals (range-clipped), filtering, overlaps,
                                scheduled-stop finalization, session factories
    validation.ts               Form and schedule validation
  services/
    storage.ts                  localStorage load/save, corrupt-data backup
    importExport.ts             Strict schema validation, JSON export/import
  state/appReducer.ts           Pure reducer; enforces a single active session
  hooks/
    useAppData.tsx              Context + reducer, persists every change,
                                finalizes overdue scheduled sessions on load,
                                syncs between browser tabs
    useCurrentTime.ts           Wall-clock tick aligned to the second
    useActiveSession.ts         Start/stop/edit active session, schedules auto-stop
    useSessions.ts              Totals, add/edit/delete, import/clear, preferences
    useTheme.ts                 Applies light/dark/system theme
  components/                   Presentational UI (status card, summary, history,
                                bottom-sheet forms, wheel date/time picker,
                                dialogs, settings, toasts)
  App.tsx                       Dashboard composition and sheet routing
```

Key decisions:

- **Timestamps are the source of truth.** The app stores ISO 8601 UTC strings and displays them in local time. The live timer is `now − startTime`, never a counter, so refreshes, sleeping tabs and restarts don't affect it.
- **Scheduled stops are finalized at `scheduledEndTime`.** This happens in three places: when the app loads, from a `setTimeout` while it's open, and on `visibilitychange` when a mobile browser resumes a suspended tab.
- **Totals contain no floating-point drift.** Durations are integer milliseconds, and minutes are floored only when displayed.
- **Only one active session can exist.** This is enforced in the reducer, in the UI (Start is replaced by Stop), in import validation, and across tabs through the `storage` event.

## Data and limitations

- All data lives in this browser's `localStorage` under the key `ac-runtime-tracker:data`. **Clearing browser data, site storage or using private browsing can delete it.** Use *Settings → Export Data* to keep backups.
- Browsers can't run timers while the app is closed. A scheduled stop that passes while the app is closed is recorded correctly the next time you open it. The app only tracks time; it does not control the air conditioner.
- Fonts load from Google Fonts and are cached for offline use after the first visit. Until then, system fonts are used.
