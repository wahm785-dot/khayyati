// Every call the renderer may make, with the manager-password rules. Free of Electron so it can be tested.
const s = require('./core/settings'), c = require('./core/customers'), o = require('./core/orders');
const auth = require('./core/auth'), backup = require('./core/backup');
const MONEY = new Set(['price', 'total', 'paid', 'balance', 'outstanding', 'payments', 'subtotal', 'discount']);

const strip = v => Array.isArray(v) ? v.map(strip)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !MONEY.has(k)).map(([k, x]) => [k, strip(x)]))
  : v;

function createApi(getDb, today) {
  let unlocked = false;
  const open = {
    getSettings: db => s.getSettings(db), listGarmentTypes: db => s.listGarmentTypes(db), listWorkers: db => s.listWorkers(db),
    searchCustomers: c.searchCustomers, getCustomer: c.getCustomer, saveCustomer: c.saveCustomer,
    getMeasurements: c.getMeasurements, saveMeasurements: c.saveMeasurements,
    getOrder: o.getOrder, lastStyle: o.lastStyle, adjacentOrder: o.adjacentOrder, findByPhone: c.findByPhone, listOrders: o.listOrders, listItems: o.listItems, advanceItem: (db, id, stage) => o.advanceItem(db, id, stage), tracking: o.tracking, assignWorker: o.assignWorker,
    dashboard: db => o.dashboard(db, today()),
    state: db => ({ unlocked, setup: !auth.hasPassword(db), today: today() }),
    unlock: (db, pw) => { if (!auth.checkPassword(db, pw)) throw new Error('WRONG_PASSWORD'); unlocked = true; },
    lock: () => { unlocked = false; },
  };
  const manager = {
    saveSettings: s.saveSettings, saveGarmentType: s.saveGarmentType, saveWorker: s.saveWorker,
    createOrder: (db, order) => o.createOrder(db, order, today()),
    addPayment: (db, id, amount) => o.addPayment(db, id, o.parseMoney(amount), today()),
    cancelOrder: (db, id) => o.cancelOrder(db, id), updateItems: o.updateItems, setPassword: auth.setPassword, backupNow: db => backup.backupNow(db, s.getSettings(db).backupDir, today()),
  };
  return {
    isUnlocked: () => unlocked,
    call(name, ...args) {
      const db = getDb();
      if (name === 'setup') {
        if (auth.hasPassword(db)) throw new Error('LOCKED');
        const [{ shopName, password, backupDir }] = args;
        auth.setPassword(db, password);
        s.saveSettings(db, { shopName, backupDir });
        unlocked = true;
        return;
      }
      if (name === 'parseMoney') return o.parseMoney(args[0]);
      if (Object.hasOwn(manager, name)) {
        if (!unlocked) throw new Error('LOCKED');
        return manager[name](db, ...args);
      }
      if (!Object.hasOwn(open, name)) throw new Error('NOT_FOUND');
      const result = open[name](db, ...args);
      return unlocked ? result : strip(result);
    },
  };
}
module.exports = { createApi };
