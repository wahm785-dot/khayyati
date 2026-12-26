const { app, BrowserWindow, ipcMain, dialog, shell, Menu, net } = require('electron');
const fs = require('node:fs'), path = require('node:path');
const { openDb } = require('./core/db');
const settings = require('./core/settings');
const backup = require('./core/backup');
const orders = require('./core/orders');
const sync = require('./core/sync');
const { createApi } = require('./api');
const { checkLatest } = require('./update');
const { sheetHtml, invoiceHtml } = require('./print');
const { translator } = require('./renderer/i18n');

if (process.env.KHY_DATA) app.setPath('userData', process.env.KHY_DATA);
let db, win, dbPath, backupFailed = false;

const today = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const api = createApi(() => db, today);

// One automatic copy per day; never overwrites a copy already made today.
function dailyBackup() {
  const dir = settings.getSettings(db).backupDir;
  try {
    if (!dir || !fs.existsSync(path.join(dir, `tailor-${today()}.db`))) backup.backupNow(db, dir, today());
    backupFailed = false;
  } catch { backupFailed = true; } // no folder chosen also counts: the data has no copy
}

async function printHtml(html) {
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(resolve => w.webContents.print({ silent: false }, () => resolve()));
  w.destroy();
}

// Windows (installed with the setup file) downloads and installs by itself. macOS only allows
// that for apps signed with a paid Apple certificate, so there we open the download page.
let update = null, updater = null;
function startUpdateChecks() {
  if (!app.isPackaged) return;
  if (process.platform === 'win32') {
    updater = require('electron-updater').autoUpdater;
    updater.on('update-downloaded', info => { update = { version: info.version, ready: true }; });
    updater.on('error', e => console.error('update:', e.message));
  }
  const check = async () => {
    if (updater) return void updater.checkForUpdates().catch(() => {});
    update = (await checkLatest(net.fetch, app.getVersion())) ?? update;
  };
  check();
  setInterval(check, 4 * 60 * 60 * 1000);
}

// Online tracking: quietly retried while there is no internet.
let syncing = false, syncedAt = '', syncError = '';
async function syncNow() {
  if (syncing || !sync.enabled(db)) return;
  syncing = true;
  try {
    const changed = await sync.syncOnce(db, net.fetch);
    syncedAt = new Date().toISOString(); syncError = '';
    if (changed) win?.webContents.send('tracking-changed');
  } catch (e) { syncError = e.message === 'SYNC_DENIED' ? 'SYNC_DENIED' : 'SYNC_FAILED'; }
  finally { syncing = false; }
}
const manager = () => { if (!api.isUnlocked()) throw new Error('LOCKED'); };

const appActions = {
  tracking() {
    manager();
    return { on: sync.enabled(db), key: sync.shopKey(db), workers: sync.workerCodes(db), syncedAt, error: syncError };
  },
  async trackingEnable() { manager(); sync.enable(db); await syncNow(); },
  async trackingUseKey(key) { manager(); sync.useKey(db, key); await syncNow(); },
  async workerCode(id, on) { manager(); sync.setWorkerCode(db, id, on); await syncNow(); },
  async syncNow() { manager(); await syncNow(); if (syncError) throw new Error(syncError); },
  updateStatus: () => update && { version: update.version, ready: !!update.ready },
  async installUpdate() {
    if (!update) return;
    if (update.ready) return void setImmediate(() => updater.quitAndInstall());
    await shell.openExternal(update.url);
  },
  backupStatus: () => ({ failed: backupFailed }),
  async chooseDir() {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
    return r.canceled ? null : r.filePaths[0];
  },
  async restore() {
    if (!api.isUnlocked()) throw new Error('LOCKED');
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['db'] }] });
    if (r.canceled) return false;
    if (!backup.validateBackup(r.filePaths[0])) throw new Error('BAD_BACKUP');
    db.close();
    try { backup.restoreBackup(r.filePaths[0], dbPath); }
    finally { db = openDb(dbPath); }
    api.call('lock');
    return true;
  },
  // The shop sheet. Amounts are printed only while the manager is logged in.
  async print(orderId, itemId) {
    const order = orders.getOrder(db, orderId), st = settings.getSettings(db);
    await printHtml(sheetHtml(order, st, translator(st.lang), { money: api.isUnlocked(), itemId }));
  },
  async invoice(orderId) {
    if (!api.isUnlocked()) throw new Error('LOCKED');
    const st = settings.getSettings(db);
    await printHtml(invoiceHtml(orders.getOrder(db, orderId), st, translator(st.lang)));
  },
  async whatsapp(orderId) {
    const order = orders.getOrder(db, orderId), s = settings.getSettings(db);
    const text = translator(s.lang)('readyMsg').replace('{id}', order.id).replace('{shop}', s.shopName);
    await shell.openExternal(`https://wa.me/${order.customer.phone}?text=${encodeURIComponent(text)}`);
  },
};

async function respond(fn) {
  try { return { ok: true, value: await fn() }; }
  catch (e) {
    const code = /^[A-Z_]+$/.test(e.message) ? e.message : 'ERROR';
    if (code === 'ERROR') console.error(e);
    return { ok: false, error: code };
  }
}

function createWindow() {
  win = new BrowserWindow({ width: 1200, height: 800, minWidth: 900, minHeight: 600,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.maximize();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    // macOS needs these menu roles for Cmd+C / Cmd+V / Cmd+Q to work at all.
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    dbPath = path.join(app.getPath('userData'), 'tailor.db');
    try { db = openDb(dbPath); }
    catch (e) {
      dialog.showErrorBox('خياطتي', `ما قدرنا نفتح ملف البيانات. لا تحذفه، استرجع نسخة احتياطية.\nCould not open the data file:\n${dbPath}\n${e.message}`);
      return app.quit();
    }
    dailyBackup();
    setInterval(dailyBackup, 60 * 60 * 1000);
    ipcMain.handle('call', (_e, name, ...args) => respond(() => {
      const value = api.call(name, ...args);
      if (name === 'setup' || name === 'saveSettings' || name === 'backupNow') { backupFailed = false; dailyBackup(); }
      return value;
    }));
    ipcMain.handle('app', (_e, name, ...args) => respond(() => {
      if (!Object.hasOwn(appActions, name)) throw new Error('NOT_FOUND');
      return appActions[name](...args);
    }));
    createWindow();
    startUpdateChecks();
    syncNow();
    setInterval(syncNow, 20 * 1000);
  });
  // Refresh today's copy on exit so the day's work is included.
  app.on('will-quit', () => { try { backup.backupNow(db, settings.getSettings(db).backupDir, today()); } catch { /* shown as a banner next start */ } });
  app.on('window-all-closed', () => app.quit());
}
