# Пересменка → Next.js Migration Plan

## Status
- Branch: `nextjs` (pushed, never merged to main)
- Stage 1: DONE — scaffold + data layer + units page
- Stage 2: DONE — all API routes, tasks board, companies, schedule, admin, profile, nav, polling
- Stage 3: DONE — dark theme, i18n toggle, shift page, unit drawer, add unit, oil change, config, SSE, companies with unit drill-down
- Last commits: 1644591, eb7c8f6, fd69488
- Build: ✅ zero errors (2026-12-02)
- **NOT yet prod-switched — still running server.js on main**

---

## All API Routes (from server.js)

### Auth (PUBLIC)
- `POST /api/login` — login with login+password (cookie ps_session)
- `GET /api/setup` — check if owner has set password yet
- `POST /api/activate` — set password using invite code

### Auth required (AUTH)
- `POST /api/logout` — clear session cookie
- `POST /api/me/password` — change own password
- `POST /api/me/name` — change display name
- `POST /api/me/avatar` — set avatar URL
- `GET /api/state` — full app state (users, tasks, units, companies, schedule, etc.)
- `POST /api/push/subscribe` — register push subscription
- `POST /api/push/unsubscribe` — remove push subscription
- `POST /api/notifs/read` — mark notifications read
- `GET /api/tasks/:id/updates` — get update history for a task
- `POST /api/shift/start` — start manual shift ("Я на смене")
- `POST /api/shift/stop` — stop manual shift
- `POST /api/shift/handover` — submit shift handover with checklist
- `POST /api/games/:game/result` — submit game result (points/scores)

### Write (WRITE = auth + write flag)
- `POST /api/tasks` — create task
- `POST /api/upload` — upload image (data URL → /uploads/)
- `POST /api/tasks/:id/updates` — add update/comment to task
- `POST /api/tasks/:id/assign` — reassign task
- `POST /api/tasks/:id/close` — close task
- `POST /api/tasks/:id/urgent` — toggle urgent flag
- `POST /api/tasks/:id/monthly` — toggle monthly flag
- `POST /api/tasks/:id/pti` — toggle PTI flag
- `POST /api/tasks/:id/reopen` — reopen closed task
- `POST /api/tasks/:id/company` — change task company
- `DELETE /api/tasks/:id` — delete task
- `POST /api/units` — create unit
- `PATCH /api/units/:id` — update unit (status, driver, info, etc.)
- `POST /api/units/:id/docs` — add doc to unit
- `POST /api/companies` — create company (PERM: companies)
- `PATCH /api/companies/:id` — update company (PERM: companies)

### Owner only (OWNER)
- `DELETE /api/tasks/:id/updates/:uid` — delete update entry
- `POST /api/tasks/:id/updates/:uid/edit` — edit update text
- `POST /api/tasks/:id/score` — set score on task
- `DELETE /api/companies/:id` — delete company
- `DELETE /api/units/:id` — delete unit (PERM: unitDelete)
- `DELETE /api/units/:id/docs` — remove doc from unit
- `PUT /api/config/checklist` — update handover checklist (PERM: config)
- `PUT /api/config/task-form` — toggle extended task form (PERM: config)
- `PUT /api/config/schedule` — update shift schedule (PERM: schedule)
- `POST /api/admin/users` — create user
- `POST /api/admin/users/:id/password` — set user password
- `PATCH /api/admin/users/:id` — update user (name, label, color, perms, active)
- `POST /api/admin/users/:id/invite` — generate invite code for user

### SSE
- `GET /api/events` — Server-Sent Events stream, emits `change` event with db.rev

---

## db.json Schema

```
{
  version: 1,
  rev: number,
  taskSeq: number,
  users: { [id]: { id, login, aliases[], name, role, label, color, avatar, active, createdAt, pass, invite, perms } },
  sessions: { [token]: { userId, createdAt } },
  tasks: { [id]: { id, num, title, company, type, truck, trailer, driver, location, urgent, monthly, pti, status, createdBy, createdAt, assignee, lastUpdateAt, lastUpdateBy, lastUpdateText, closedBy, closedAt, checklist } },
  updates: { [id]: { id, taskId, by, kind, text, images[], at } },
  handovers: { [id]: { id, from, to, at, note, checklist } },
  shifts: { [userId]: { start, manual } },
  companies: { [id]: { id, name, address, usdot, mc, createdBy, createdAt } },
  units: { [id]: { id, number, kind, driver, ownership, status, companyId, info, docs[], createdAt, createdBy } },
  notifs: { [id]: { id, userId, taskId, kind, text, at, read } },
  pushSubs: { [userId]: WebPushSubscription[] },
  games: { ... },
  config: { checklist, schedule, extendedTaskForm }
}
```

---

## Auth Mechanics

- Password: `scrypt(secret, salt, 64)` — stored as `{ salt, hash }` (hex)
- Session cookie: `ps_session` — HttpOnly, Secure, SameSite=None; TTL 60 days
- Invite codes: 8-char alphanumeric (`XXXX-XXXX`), TTL 7 days, same scrypt hash
- Owner first login: code stored in `data/owner-code.txt`, deleted after first activation

---

## Next.js Implementation (next/)

### What's done (Stage 1 + 2)

**Data layer:**
- `next/lib/db.ts` — full types + readDb/writeDb + auth helpers
- `next/lib/session.ts` — getSessionUser()
- `next/lib/tasks.ts` — addUpdate/touchTask/rid/now/str helpers
- `next/lib/i18n.ts` — RU/EN dictionary
- `next/hooks/useAppState.ts` — polling hook (/api/state every 20s)
- `next/middleware.ts` — redirect to /login without session

**API routes — all implemented:**
- `/api/state` GET ✅
- `/api/login` POST ✅
- `/api/logout` POST ✅
- `/api/me/password` POST ✅
- `/api/me/name` POST ✅
- `/api/tasks` POST ✅
- `/api/tasks/[id]` DELETE ✅
- `/api/tasks/[id]/updates` GET + POST ✅
- `/api/tasks/[id]/assign` POST ✅
- `/api/tasks/[id]/close` POST ✅
- `/api/tasks/[id]/urgent` POST ✅
- `/api/tasks/[id]/monthly` POST ✅
- `/api/tasks/[id]/pti` POST ✅
- `/api/tasks/[id]/reopen` POST ✅
- `/api/tasks/[id]/company` POST ✅
- `/api/companies` POST ✅
- `/api/companies/[id]` PATCH + DELETE ✅
- `/api/units` POST ✅
- `/api/units/[id]` PATCH ✅
- `/api/units/[id]/docs` POST + DELETE ✅
- `/api/upload` POST ✅
- `/api/notifs/read` POST ✅
- `/api/shift/handover` POST ✅
- `/api/events` GET (polling, TODO: upgrade to SSE ReadableStream) ✅
- `/api/admin/users` POST ✅
- `/api/admin/users/[id]` PATCH ✅
- `/api/admin/users/[id]/password` POST ✅
- `/api/admin/users/[id]/invite` POST ✅

**Pages:**
- `/login` — login form ✅
- `/tasks` — tasks board (5 columns: urgent/in-progress/pti/monthly/done, filters, create task, task detail drawer, close with checklist) ✅
- `/units` — units list with filter by status/kind/search ✅
- `/companies` — companies list with units grouped by ownership/status ✅
- `/schedule` — weekly shift schedule (ET) ✅
- `/admin` — user management (create, edit, perms, passwords, invites) — owner only ✅
- `/profile` — change name and password ✅

**Components:**
- `next/components/Nav.tsx` — top navigation bar ✅

**Build:** ✅ zero TypeScript errors, zero build errors

### Data path
- Dev: reads `../data/db.json` relative to `next/` (i.e. `peresmenka/data/db.json`)
- Configurable via `DATA_DIR` env var

---

## Stage 3 Plan (remaining)

1. **Oil change table** (`/oil-change`) — per-unit oil change tracking table from info fields
2. **Games/scores** (`/games`) — leaderboard for us-states and state-abbr games
3. **Suggestions** (`/suggestions`) — employee improvement suggestions  
4. **Units full detail** — drawer with tabs (General/Oil Changes/Photos/Documents), create unit form
5. **Shift start/stop** (`/api/shift/start`, `/api/shift/stop`) — "Я на смене" button
6. **SSE upgrade** — replace polling /api/events with true ReadableStream SSE
7. **i18n context** — LanguageContext provider + toggle in nav
8. **Push notifications** — /api/push/subscribe + unsubscribe
9. **Config pages** — edit checklist, schedule, task-form toggle
10. **PWA** — manifest, service worker
11. **Prod switch** — update systemd unit to run Next.js instead of server.js

### Notes for Этап 3
- `/api/shift/start` and `/api/shift/stop` missing — simple to add
- Task score (owner) and task update edit/delete missing
- No handover flow UI (page to submit handover) — API exists
- Units create form not in UI (API exists)

---

## Parity Checklist (Stage 3 completion — 2026-12-02)

### ✅ 1:1 with original
- **Dark theme** — all CSS variables match (--bg, --panel, --fg, --sage, --amber, --red, etc.)
- **Fonts** — Rubik + Onest + JetBrains Mono imported from Google Fonts
- **Language toggle** RU/EN in nav bar (localStorage persisted)
- **Shift pill** in nav (green dot = on shift, grey = off shift)
- **Shift page** — start/stop manual shift, handover form with checklist + "кому" select, recent handovers list
- **Unit drawer** — right-side panel with 4 tabs: Общее / Замены масла / Фото / Документы
  - All 21 FIELDS (driver, VIN, make, year, fuelType, plate, inService, grossWeight, axles, unladenWeight, color, purchaseType, equipProvider, ifta, iftaSticker, hutSticker, tolls, notes, annInsp, curMileage, trailerAnn, pti)
  - 4 OIL_FIELDS (nextOil, nextDue, lastPmDate, lastPmMileage)
  - Inline edit per field (pencil → input → save/cancel)
  - Photo upload/delete, document upload/open/download/delete
  - Status toggle (active ↔ inactive) with confirm
  - ESC + overlay click to close
- **Add unit form** — right-panel drawer with all fields: type, company, number, VIN, plate, state, make, year, fuel, mass, axles, color, ownership, IFTA, purchase type, equipment, tolls, stickers, notes, pending photos
- **Oil change table** (/oil) — trucks only, columns: unit/company/driver/oilLast(editable)/oilCur(editable)/next/remaining, company filter chips, search, row highlighting (warn/overdue)
- **Config page** (/config) — checklist editor (add/remove/save), schedule editor (7 days × start/end hours), task form toggle (owner only)
- **Companies page** — now shows units grouped by kind → ownership → active/inactive, each row opens UnitDrawer, "+ Юнит" button per company
- **SSE** — /api/events now uses ReadableStream with 5s poll + ping, useAppState uses EventSource with polling fallback
- **API state** now returns shifts and handovers (last 30)
- **API shift/start + shift/stop** — implemented
- **Config API** — PUT /api/config/checklist, /api/config/schedule, /api/config/task-form

### ⚠️ Differs from original / Notes
- **Shift page** is a separate route (/shift), not embedded in main board view like original
- **Clocks/schedule view on shift page** — original shows ET clocks and shift timeline; Next.js version shows duration + start time, no ET clock widgets
- **Task score** (owner) not implemented — API missing for `POST /api/tasks/:id/score`
- **Task update edit/delete** (owner) — not implemented
- **Document navigation tree** in original `/companies` has crumbs (Company → Truck/Trailer → Own/O-O/Leased → Active/Inactive) rendered as a drill-down with choice cards; Next.js version shows same hierarchy but all expanded at once (no drill-down clicks)
- **Games/leaderboard** (/games) — NOT implemented (low priority, complex, skipped)
- **Suggestions** (/suggestions) — NOT implemented
- **PWA manifest/service worker** — NOT implemented
- **Push notifications** (/api/push/subscribe, /api/push/unsubscribe) — NOT implemented
- **Avatar upload** (/api/me/avatar) — API missing
- **setup + activate flows** (/api/setup, /api/activate) — NOT implemented in Next.js
- **Notifications bell** UI — not implemented (API /api/notifs/read exists)
- **Starfield background** / loader animation — not ported
- **Drag-and-drop** between board columns — not implemented

### TODO before prod switch
1. Test all pages on real data with actual users
2. Verify file upload (photos/docs) writes to correct /uploads/ path
3. Implement games + suggestions (if desired) 
4. Implement setup/activate flows for new installs
5. Notifications bell UI
6. Update systemd unit to `npm run start` in /next/
7. Confirm SSE works in production (may need nginx keepalive config)
