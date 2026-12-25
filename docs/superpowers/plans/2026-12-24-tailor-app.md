# Tailor Shop Desktop App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline Windows app for one tailoring shop: customers, measurements, orders, payments, production stages, printing and backups.

**Architecture:** Electron app. All rules live in plain Node modules under `src/core/`, tested without Electron. `src/main.js` exposes them over IPC; `src/renderer/` is framework-free HTML/CSS/JS.

**Tech Stack:** Electron ^45, `node:sqlite` (no native modules), `node:test`, electron-builder ^26 (NSIS).

**Spec:** `docs/superpowers/specs/2026-12-24-tailor-app-design.md`

## Global Constraints

- Windows, normal installer. Works fully offline; only the WhatsApp button needs internet.
- UI in Arabic (default, RTL) and English.
- One shop. No worker logins, accounting, inventory or tax.
- Own name and design; nothing copied from theTailor. Working name: "خياطتي / My Tailor" (shop name is a setting).
- Money is stored as integers in minor units. Default currency `SAR`.
- Dates are local `YYYY-MM-DD` strings. Functions that depend on today take `today` as a parameter.
- Stages, in order: `received, embroidery, stitching, handwork, finishing, ready, delivered`.
- Orders are never deleted, only cancelled.

## Review Focus

1. Arabic-Indic digits (`٠٥٠…`, `١٢٫٥`) typed in phone or amounts: accepted as the same number (Tasks 2, 3).
2. Same phone typed `050 123 4567` and `+966501234567`: one customer, not two (Task 2).
3. Payment that is zero, negative or above the balance: rejected with a clear message (Task 3).
4. Corrupt or foreign file chosen for restore: refused, current data untouched (Task 5).
5. Customer name or note containing `<script>` or quotes: shown and printed as plain text (Task 7).

## Files

```
src/core/{db,normalize,settings,customers,orders,auth,backup}.js
src/main.js  src/preload.js
src/renderer/{index.html,app.js,style.css,i18n.js}
src/renderer/screens/{dashboard,customers,order,production,settings}.js
src/renderer/print.js
test/*.test.js
```

## Tasks

### Task 1: Project, database and settings

**Files:** Create `package.json`, `.gitignore`, `src/core/db.js`, `src/core/settings.js`; Test `test/db.test.js`

**Produces:**
- `openDb(path: string): DatabaseSync`: creates tables `settings, garment_types, workers, customers, measurements, orders, items, payments`; sets `PRAGMA user_version = 1` and foreign keys on.
- `getSettings(db): {shopName, currency, lang, backupDir}`; `saveSettings(db, patch): void`
- `listGarmentTypes(db): {id,name,fields:string[]}[]`; `saveGarmentType(db,{id?,name,fields}): id`
- `listWorkers(db): {id,name,active}[]`; `saveWorker(db,{id?,name,active}): id`

Seed one garment type (men's shop, Saudi thobe only; editable):
- `ثوب سعودي`: الطول, الكتف, الصدر, الوسط, الأرداف, طول الكم, وسع الكم, الكبك, الرقبة, أسفل الثوب

- [ ] Write tests: `seeds the thobe garment type once` (open twice on same file, length stays 1); `default currency is SAR and lang is ar`; `saveSettings keeps unpatched keys`.
- [ ] Run `npm test`, expect FAIL (module missing). `"test": "node --test test/"`.
- [ ] Implement, run `npm test`, expect PASS.
- [ ] `git init`, commit `feat: database and settings`.

### Task 2: Customers and measurements

**Files:** Create `src/core/normalize.js`, `src/core/customers.js`; Test `test/customers.test.js`

**Consumes:** `openDb`
**Produces:**
- `toAsciiDigits(s: string): string`; `normalizePhone(s): string` (digits only; leading `05` becomes `9665…`; `00966`/`+966` become `966…`)
- `saveCustomer(db,{id?,name,phone,notes?}): id` (throws `Error('DUPLICATE_PHONE')`, `Error('NAME_REQUIRED')`)
- `searchCustomers(db, q): {id,name,phone}[]` (name substring or phone digits, max 50)
- `saveMeasurements(db, customerId, garmentTypeId, values: Record<string,string>): void`; `getMeasurements(db, customerId, garmentTypeId): Record<string,string>`

- [ ] Write tests: `normalizePhone('٠٥٠ ١٢٣ ٤٥٦٧') === '966501234567'`; `'+966501234567'` gives the same; second customer with `050 123 4567` throws `DUPLICATE_PHONE`; search `'0501234567'` finds the customer; measurements round-trip.
- [ ] Run, expect FAIL; implement; run, expect PASS; commit `feat: customers and measurements`.

### Task 3: Orders, payments, production

**Files:** Create `src/core/orders.js`; Test `test/orders.test.js`

**Consumes:** `getMeasurements`, `toAsciiDigits`
**Produces:**
- `parseMoney(s: string): number` (minor units; throws `BAD_AMOUNT`)
- `createOrder(db,{customerId,dueDate,items:[{garmentTypeId,fabric,notes,price,stages:string[]}],deposit},today): id`. `stages` is the chosen subset of the middle four; `received` and `ready` are added. Copies current measurements onto each item as JSON.
- `addPayment(db,orderId,amount,today): void` (throws `BAD_AMOUNT` when `<=0` or above balance)
- `advanceItem(db,itemId,stage): void`; `assignWorker(db,itemId,workerId|null): void`
- `cancelOrder(db,orderId): void`
- `getOrder(db,id): {id,customer,createdDate,dueDate,status,total,paid,balance,items,payments}`, `status` in `open|ready|delivered|cancelled`
- `listItems(db,{stage?,workerId?}): item rows with order and customer`
- `dashboard(db,today): {late,dueToday,dueTomorrow,ready: order[], outstanding: number}`

- [ ] Write tests:
  - `parseMoney('١٢٫٥') === 1250`, `parseMoney('100') === 10000`, `'abc'` throws.
  - two items 20000 + 15000, deposit 10000: `total 35000, balance 25000`.
  - `addPayment` with `0`, `-1`, `25001` each throws `BAD_AMOUNT`.
  - editing customer measurements after `createOrder` leaves item measurements unchanged.
  - status is `ready` only when every item is `ready`; `advanceItem` to a stage not on the item throws `BAD_STAGE`.
  - due `2026-12-23`, today `2026-12-24`, one item unfinished: in `late`; all ready: not in `late`.
  - cancelled order is absent from all dashboard lists and `outstanding`.
  - `createOrder` with no items throws `NO_ITEMS`.
- [ ] Run, expect FAIL; implement; run, expect PASS; commit `feat: orders and production`.

### Task 4: Manager password

**Files:** Create `src/core/auth.js`; Test `test/auth.test.js`

**Produces:** `hasPassword(db): boolean`; `setPassword(db,pw): void` (min 4 characters, `crypto.scryptSync` with random salt); `checkPassword(db,pw): boolean`

- [ ] Write tests: fresh db has none; correct password true, wrong false; `'123'` throws `TOO_SHORT`; stored value does not contain the password.
- [ ] Run, expect FAIL; implement; run, expect PASS; commit `feat: manager password`.

### Task 5: Backup and restore

**Files:** Create `src/core/backup.js`; Test `test/backup.test.js`

**Produces:**
- `backupNow(db, dir, today): string` (`VACUUM INTO` `tailor-YYYY-MM-DD.db`, replaces same day, keeps newest 30; throws `BACKUP_DIR_MISSING`)
- `validateBackup(file): boolean` (`integrity_check` ok, `user_version` 1, required tables present)
- `restoreBackup(file, dbPath): void` (throws `BAD_BACKUP`; first copies current db to `<dbPath>.before-restore`)

- [ ] Write tests: 31 dated backups leave 30 and drop the oldest; missing dir throws; a text file fails validation and `restoreBackup` leaves `dbPath` bytes unchanged; valid restore brings back a saved customer.
- [ ] Run, expect FAIL; implement; run, expect PASS; commit `feat: backup and restore`.

### Task 6: App shell and screens

**Files:** Create `src/main.js`, `src/preload.js`, `src/renderer/{index.html,app.js,style.css,i18n.js}`, `src/renderer/screens/*.js`; Test `test/i18n.test.js`, `test/app.e2e.js`

**Consumes:** every `src/core` function above
**Produces:** `window.api.call(name: string, ...args): Promise<any>` (whitelisted names only; errors arrive as their code); `t(key): string`

- `contextIsolation: true`, `nodeIntegration: false`, CSP `default-src 'self'`.
- Screens exactly as in the spec: dashboard, customers, new order, production, settings.
- Password gate on prices, totals and settings. Without unlock the main process strips `price,total,paid,balance,outstanding` from results, not just the UI.
- First run asks for shop name, password and backup folder. Daily backup runs at startup; failure shows a visible banner.
- WhatsApp: `shell.openExternal('https://wa.me/<phone>?text=…')`.

- [ ] Write tests: `ar and en have identical key sets`; Playwright `_electron` flow: first run, add customer, create order, move item to ready, order shows on dashboard as ready; locked session result has no `balance`.
- [ ] Run, expect FAIL; implement; run `npm test` and `xvfb-run node test/app.e2e.js`, expect PASS.
- [ ] Screenshot each screen in Arabic and check RTL layout; commit `feat: app screens`.

### Task 7: Receipt and worker ticket

**Files:** Create `src/renderer/print.js`; Test `test/print.test.js`

**Consumes:** `getOrder`
**Produces:** `receiptHtml(order, settings, t): string`; `workTicketHtml(item, order, settings, t): string`

- [ ] Write tests: receipt contains total, paid and balance; ticket contains measurements and no price; name `<script>x</script>` appears as `&lt;script&gt;`.
- [ ] Run, expect FAIL; implement (escape every value; print via `webContents.print`); run, expect PASS; commit `feat: printing`.

### Task 8: Windows installer and guide

**Files:** Modify `package.json`; Create `README.md` (Arabic user guide: install, first run, backup, restore), `.github/workflows/build.yml`

- [ ] Configure electron-builder `nsis` target, `npm run dist`.
- [ ] Build here; if Windows packaging is blocked in this environment, the workflow on `windows-latest` produces the `.exe`. Report which happened.
- [ ] Verify the output is a `.exe`; say plainly it has not been run on real Windows. Commit `build: windows installer`.
