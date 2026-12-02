# Пересменка → Next.js Migration Plan

## Status
- Branch: `nextjs` (pushed, never merged to main)
- Build: ✅ zero errors (2026-12-02, commit b366219 — 4 parity items implemented)
- **NOT yet prod-switched — still running server.js on main**

---

## Parity Checklist (Updated 2026-12-02 — Full Parity Pass)

### ✅ 1:1 with original

**API Routes (all implemented):**
- POST /api/login, GET /api/setup, POST /api/activate ✅
- POST /api/logout, POST /api/me/password, POST /api/me/name, POST /api/me/avatar ✅
- GET /api/state ✅ (now includes notifs, vapidKey, games)
- POST /api/push/subscribe, POST /api/push/unsubscribe ✅
- POST /api/notifs/read ✅
- GET/POST /api/tasks/:id/updates ✅
- POST /api/shift/start, POST /api/shift/stop, POST /api/shift/handover ✅
- POST /api/games/:game/result, GET /api/games/:game/leaders ✅
- POST /api/tasks (create), DELETE /api/tasks/:id ✅
- POST /api/tasks/:id/assign/close/urgent/monthly/pti/reopen/company ✅
- POST /api/tasks/:id/score (owner noScore toggle) ✅
- DELETE /api/tasks/:id/updates/:uid, POST /api/tasks/:id/updates/:uid/edit (owner) ✅
- POST /api/companies, PATCH/DELETE /api/companies/:id ✅
- POST /api/units, PATCH /api/units/:id, DELETE /api/units/:id ✅
- POST /api/units/:id/docs, DELETE /api/units/:id/docs ✅
- POST /api/upload ✅
- PUT /api/config/checklist, /api/config/schedule, /api/config/task-form ✅
- POST /api/admin/users, PATCH/POST /api/admin/users/:id ✅
- POST /api/suggestions ✅
- GET /api/events (SSE) ✅

**Pages:**
- /login (with setup/activate first-run flow) ✅
- /tasks (board with 5 columns, filters, task detail drawer, close, checklist) ✅
- /schedule (weekly ET timeline) ✅
- /score (points leaderboard, month/year period, game pts, company breakdown) ✅
- /games (us-states abbreviation quiz, state-abbr quiz, leaderboard) ✅
- /companies (units grouped by kind→ownership→status, drill-down) ✅
- /units (list with filter) ✅
- /oil (oil change table) ✅
- /config (checklist, schedule, task-form toggle) ✅
- /admin (user management) ✅
- /profile (name, password, avatar URL) ✅
- /shift (start/stop, handover, recent handovers) ✅

**UI/Features:**
- Dark theme, CSS variables ✅
- Fonts: Rubik + Onest + JetBrains Mono ✅
- Language toggle RU/EN ✅
- Shift pill in nav ✅
- Bell 🔔 with unread badge, notifs panel, push enable button ✅
- Suggestions button → panel → POST /api/suggestions ✅
- Nav tabs matching original: задания/график/очки/игры/документы/units/oil change ✅
- Starfield background ✅
- PWA manifest + icons in next/public/ ✅
- Unit drawer with 4 tabs + inline edit + photos + documents ✅
- Add unit form ✅
- Task update edit/delete (owner) ✅
- Task score toggle noScore (owner) ✅
- Avatar URL in profile ✅

### ⚠️ Remains different from original / Notes

- **Board "доска" view** — ET clocks now on /schedule page (top of schedule view). Original "board" tab = /tasks board in Next.js; ET clocks added to schedule which is the most logical place given the original puts clocks + schedule together.
- **ET clocks widget** ✅ **DONE 2026-12-02** — `components/ETClocks.tsx`, live 1s tick, 4 US timezones + DST info, displayed on /schedule.
- **Drag-and-drop tasks** ✅ **DONE 2026-12-02** — HTML5 DnD on task cards, all 5 columns are drop zones, moveTask calls correct APIs matching original logic.
- **Document drill-down** ✅ **DONE 2026-12-02** — Full 4-step drill-down: Company list → Company (Трак/Трейлер) → Ownership (Own/Rent/Company) → Status (Active/Inactive) → list. Matching original renderCompanyDetail exactly.
- **Service worker** ✅ **DONE 2026-12-02** — `next/public/sw.js` copied from original, registered via useEffect in Nav.tsx. Push flow complete.
- **Task detail — owner user tasks drawer** — clicking a user on /score doesn't open sidebar with their tasks (owner feature). Score view shows leaderboard but no drill-down.

### ❌ Lишнее (extra in Next.js but NOT in original)
- **/shift as nav tab** — original doesn't have /shift as a nav tab; shift is accessed via "Я на смене" pill. Nav tab "Смена" is extra. Functionality correct, presentation differs.
- **/config as nav tab** — original accesses config from owner menu/admin, not as a top-level nav tab.

### TODO before prod switch
1. Remove /shift and /config from nav tabs (or accept as UX difference)
2. Add /board (доска) tab with ET clocks + journal feed
3. Add service worker sw.js for push notification display
4. Add drag-and-drop to task columns
5. Document drill-down navigation
6. Test all pages on real data
7. Verify file upload path (/uploads/)
8. Update systemd unit to `npm run start` in /next/
9. Confirm SSE works in production (nginx keepalive)
