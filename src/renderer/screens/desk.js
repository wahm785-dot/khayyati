// The invoice screen, laid out like the one the shop already works on.
const CHOICES = { cut: ['سعودي', 'كويتي', 'قطري'], cuffType: ['بدون كبك', 'كبك'], collarType: ['قلاب', 'فرنسي', 'كويتي'] };
const STITCH = ['حباكة', 'دعسة', 'جينز'];
const PAY = ['شبكة', 'كاش', 'تحويل'];

function hijri(date) {
  if (!date) return '';
  return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${date}T00:00:00Z`));
}
const newRequest = (garmentTypeId, style = {}) => ({ garmentTypeId, style: { ...style }, price: '', count: '1', fabric: '', notes: '', workerId: '' });

// Saved pieces that are identical show as one request with a count.
function requestsOf(order) {
  const map = new Map();
  for (const i of order.items) {
    const key = JSON.stringify([i.garmentTypeId, i.style, i.fabric, i.price, i.notes, i.workerId]);
    if (!map.has(key)) map.set(key, { ...newRequest(i.garmentTypeId, i.style), price: (i.price / 100).toFixed(2), count: 0, fabric: i.fabric, notes: i.notes, workerId: i.workerId ?? '', ids: [] });
    const r = map.get(key);
    r.ids.push(i.id); r.count = String(Number(r.count) + 1);
  }
  return [...map.values()];
}

screens.newOrder = async (root, { orderId, customerId, copy }) => {
  const [types, workers] = [await call('listGarmentTypes'), await call('listWorkers')];
  const order = orderId ? await call('getOrder', orderId) : null;
  const saved = !!order;
  let customer = order ? order.customer : customerId ? await call('getCustomer', customerId) : null;
  const type = types[0];

  const inp = (value = '', attrs = {}) => h('input', { value: value ?? '', ...attrs });
  const cell = (label, el, cls = '') => h('label', { class: cls }, h('span', {}, label), el);
  const num = (value, attrs = {}) => inp(value, { inputMode: 'decimal', ...attrs });
  const amount = n => (n / 100).toFixed(2);

  // ---- customer
  const cNo = inp(customer?.id, { readOnly: true, name: 'customerNo' });
  const name = inp(customer?.name, { name: 'customerName' });
  const phone = inp(customer?.phone, { name: 'phone', dir: 'ltr', readOnly: saved });
  const phone2 = inp(customer?.phone2, { dir: 'ltr' });
  const refNo = inp(customer?.refNo);
  const taxNo = inp(customer?.taxNo);
  const cNotes = inp(customer?.notes);

  // ---- measurements
  const sizes = Object.fromEntries(type.fields.map(f => [f, num('', { 'ariaLabel': f })]));
  const fillSizes = values => { for (const f of type.fields) sizes[f].value = values[f] ?? ''; };
  const readSizes = () => Object.fromEntries(type.fields.map(f => [f, sizes[f].value.trim()]));

  // ---- requests
  let requests, current = 0;
  if (saved) {
    requests = requestsOf(order);
    fillSizes(order.items[0].measurements);
  } else {
    const style = customer ? await call('lastStyle', customer.id, type.id) : {};
    requests = [newRequest(type.id, style)];
    if (customer) fillSizes(await call('getMeasurements', customer.id, type.id));
    if (copy && customer) {
      const last = (await call('listOrders', { customerId: customer.id })).find(x => x.status !== 'cancelled');
      if (last) { requests = requestsOf(last).map(({ ids, ...r }) => r); fillSizes(last.items[0].measurements); }
    }
  }

  // A phone already on file brings up that customer, with sizes and last details.
  phone.addEventListener('change', () => attempt(async () => {
    const found = phone.value.trim() ? await call('findByPhone', phone.value) : null;
    if (!found) { if (customer) { customer = null; cNo.value = ''; name.value = ''; fillSizes({}); } return; }
    customer = found;
    cNo.value = found.id; name.value = found.name; phone2.value = found.phone2; refNo.value = found.refNo; taxNo.value = found.taxNo; cNotes.value = found.notes;
    fillSizes(await call('getMeasurements', found.id, type.id));
    const style = await call('lastStyle', found.id, type.id);
    requests[current].style = { ...style, ...requests[current].style };
    drawRequest();
  }));

  // ---- money
  const value = inp('', { readOnly: true }), total = inp('', { readOnly: true }), balance = inp('', { readOnly: true, name: 'balance' });
  const vat = inp('', { readOnly: true }), net = inp('', { readOnly: true });
  const discount = num(saved ? amount(order.discount) : '', { name: 'discount', readOnly: saved });
  const paid = num(saved ? amount(order.paid) : '', { name: 'deposit', readOnly: saved });
  const payMethod = select(PAY.map(x => [x, x]), order?.payMethod || PAY[0]);
  payMethod.disabled = saved;
  const count = inp('', { readOnly: true }), pieces = inp('', { readOnly: true });
  const lineTotal = inp('', { readOnly: true });
  const toMinor = v => {
    const n = Number(String(v).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660).replace('٫', '.').replace(/,/g, ''));
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  };
  function totals() {
    const sum = requests.reduce((a, r) => a + toMinor(r.price) * (Number(r.count) || 0), 0);
    const after = sum - toMinor(discount.value);
    const rate = Number(state.settings.vatRate) || 0;
    value.value = amount(sum); total.value = amount(after);
    const tax = Math.round(after * rate / (100 + rate));
    vat.value = amount(tax); net.value = amount(after - tax);
    balance.value = amount(saved ? order.balance : after - toMinor(paid.value));
    pieces.value = requests.reduce((a, r) => a + (Number(r.count) || 0), 0);
    count.value = requests.length;
    lineTotal.value = amount(toMinor(requests[current].price) * (Number(requests[current].count) || 0));
  }
  discount.addEventListener('input', totals);
  paid.addEventListener('input', totals);

  // ---- the selected request (right column) and its drawings
  const side = h('div', { class: 'desk-side card' }), drawings = h('div', { class: 'desk-parts' }), stitchBox = h('div', { class: 'card desk-stitch' });
  const notes = inp('', { name: 'notes' });
  notes.addEventListener('input', () => { requests[current].notes = notes.value; });

  function drawRequest() {
    const r = requests[current];
    const bind = (el, obj, key) => { el.addEventListener('input', () => { obj[key] = el.value; totals(); }); return el; };
    const choose = (key, options, label) => {
      const list = [['', '—'], ...options.map(o => [o, o])];
      if (r.style[key] && !options.includes(r.style[key])) list.push([r.style[key], r.style[key]]);
      const el = select(list, r.style[key] ?? '');
      el.name = key; el.ariaLabel = label;
      return bind(el, r.style, key);
    };
    const text = (key, attrs = {}) => bind(inp(r.style[key], { name: key, ...attrs }), r.style, key);

    const which = select(requests.map((_, i) => [i, String(i + 1)]), current, v => { current = Number(v); drawRequest(); });
    const tailor = select([['', '—'], ...workers.filter(w => w.active || w.id === r.workerId).map(w => [w.id, w.name])], r.workerId ?? '');
    tailor.addEventListener('change', () => { r.workerId = tailor.value ? Number(tailor.value) : ''; });
    tailor.disabled = saved;
    const price = bind(num(r.price, { name: 'price', readOnly: saved }), r, 'price');
    const qty = bind(inp(r.count, { name: 'qty', type: 'number', min: 1, max: 50, readOnly: saved }), r, 'count');
    const fabric = bind(inp(r.fabric, { name: 'fabric', readOnly: saved }), r, 'fabric');
    side.replaceChildren(...[
      cell(t('request'), which), cell(t('cut'), choose('cut', CHOICES.cut, t('cut'))),
      cell(t('cutterName'), text('cutter')), cell(t('tailorName'), tailor),
      cell(t('fabricCode'), text('fabricCode')), cell(t('fabricName'), fabric),
      cell(t('fabricType'), text('fabricType')), cell(t('fabricQty'), text('fabricQty', { inputMode: 'decimal' })),
      cell(t('price'), price), cell(t('count'), qty), cell(t('lineTotal'), lineTotal),
      !saved && requests.length > 1 && button(t('remove'), () => { requests.splice(current, 1); current = 0; drawRequest(); }, 'danger')].filter(Boolean));

    drawings.replaceChildren(...parts.PART_KEYS.map(key => {
      const pic = h('div', { class: 'pic' });
      const show = () => { pic.innerHTML = parts.partSvg(key, r.style[`${key}Pic`]); }; // fixed drawings only, never user text
      const step = d => h('button', { type: 'button', class: 'arrow', ariaLabel: `${t(key)} ${t(d > 0 ? 'next' : 'prev')}`,
        onclick: () => { r.style[`${key}Pic`] = parts.variant(key, (Number(r.style[`${key}Pic`]) || 0) + d); show(); } }, d > 0 ? '»' : '«');
      show();
      return h('div', { class: `part card part-${key}` }, h('strong', {}, t(key)), h('div', { class: 'picker' }, step(-1), pic, step(1)),
        ...(CHOICES[`${key}Type`] ? [choose(`${key}Type`, CHOICES[`${key}Type`], t(`${key}Type`))] : []), text(key, { ariaLabel: t(key) }));
    }));

    stitchBox.replaceChildren(h('strong', {}, t('stitchType')), ...STITCH.map(s => {
      const radio = h('input', { type: 'radio', name: 'stitch', value: s, checked: r.style.stitch === s, onchange: () => { r.style.stitch = s; } });
      return h('label', { class: 'check' }, radio, s);
    }));
    notes.value = r.notes;
    totals();
  }

  // ---- dates
  const due = inp(order?.dueDate, { type: 'date', name: 'dueDate', readOnly: saved });
  const hijriBox = inp(hijri(order?.dueDate), { readOnly: true });
  due.addEventListener('input', () => { hijriBox.value = hijri(due.value); });

  // ---- actions
  const customerData = () => ({ id: customer?.id, name: name.value, phone: phone.value, phone2: phone2.value, refNo: refNo.value, taxNo: taxNo.value, notes: cNotes.value });
  let busy = false;
  async function save() {
    if (saved || busy) return;
    busy = true;
    try {
      const items = [];
      for (const r of requests) {
        const item = { garmentTypeId: r.garmentTypeId, fabric: r.fabric, notes: r.notes, style: r.style, workerId: r.workerId,
          price: await call('parseMoney', r.price), stages: ['stitching', 'finishing'] };
        for (let i = 0; i < Math.min(50, Math.max(1, Math.floor(Number(r.count) || 1))); i++) items.push(item);
      }
      const money = async el => (el.value.trim() ? call('parseMoney', el.value) : 0);
      const [deposit, off] = [await money(paid), await money(discount)];
      if (!due.value) throw new Error('BAD_DATE');
      const id = await call('saveCustomer', customerData());
      customer = { id }; cNo.value = id;
      await call('saveMeasurements', id, type.id, readSizes());
      const newId = await call('createOrder', { customerId: id, dueDate: due.value, items, deposit, discount: off, payMethod: payMethod.value });
      await go('newOrder', { orderId: newId });
      toast(t('saved'));
    } finally { busy = false; }
  }
  async function updateSizes() {
    const values = readSizes();
    if (saved) {
      await call('saveCustomer', customerData());
      await call('updateItems', order.id, requests.flatMap(r => r.ids.map(id => ({ id, measurements: values, style: r.style }))));
    } else if (!customer) throw new Error('NO_CUSTOMER');
    await call('saveMeasurements', customer.id, type.id, values);
    toast(t('done'));
  }
  const browse = async step => {
    const id = await call('adjacentOrder', order?.id ?? null, step);
    if (id) await go('newOrder', { orderId: id });
  };
  const find = () => {
    const q = field(t('search'), { name: 'find' });
    modal(t('find'), [q.el], async () => {
      const text = q.input.value.trim();
      // A short number is an invoice number; anything else is a customer name or phone.
      if (/^\d{1,7}$/.test(text)) return go('newOrder', { orderId: Number(text) });
      const [first] = await call('searchCustomers', text);
      if (!first) throw new Error('NOT_FOUND');
      const [last] = await call('listOrders', { customerId: first.id });
      return go('newOrder', last ? { orderId: last.id } : { customerId: first.id });
    }, t('find'));
  };
  const needSaved = fn => () => { if (!saved) throw new Error('SAVE_FIRST'); return fn(); };
  const act = (key, fn, cls = '') => { const b = button(t(key), fn, cls); b.id = `desk-${key}`; return b; };
  const toolbar = h('div', { class: 'row desk-bar' },
    act('deskNew', () => go('newOrder')),
    act('copyFrom', () => { if (!customer) throw new Error('NO_CUSTOMER'); return go('newOrder', { customerId: customer.id, copy: true }); }),
    act('editSizes', updateSizes),
    act('saveInvoice', save, 'primary'),
    act('find', find), act('reload', refresh),
    act('next', () => browse(1)), act('prev', () => browse(-1)),
    act('customerInvoice', needSaved(() => appCall('invoice', order.id))),
    act('printSizes', needSaved(() => appCall('print', order.id))),
    act('payments', needSaved(() => go('order', { id: order.id }))),
    act('exit', () => window.close()));
  toolbar.querySelector('#desk-saveInvoice').disabled = saved;

  const add = button(t('addRequest'), () => {
    requests.push(newRequest(type.id, requests[current].style));
    current = requests.length - 1;
    drawRequest();
  });
  add.disabled = saved;

  root.append(toolbar,
    h('div', { class: 'card desk-customer' }, cell(t('customerNo'), cNo), cell(t('phone1'), phone), cell(t('refNo'), refNo), cell(t('taxNo'), taxNo),
      cell(t('customerName'), name), cell(t('phone2'), phone2), cell(t('notes'), cNotes)),
    h('div', { class: 'desk-middle' },
      h('div', { class: 'card desk-money' }, cell(t('invoiceNo'), inp(order?.id, { readOnly: true, name: 'invoiceNo' })), cell(t('invoiceValue'), value),
        cell(t('total'), total), cell(t('paid'), paid), add, cell(t('discount'), discount), cell(t('vat'), vat), cell(t('balance'), balance),
        cell(t('requests'), count), cell('%', inp(state.settings.vatRate, { readOnly: true })), cell(t('net'), net), cell(t('payMethod'), payMethod)),
      h('div', { class: 'card' }, h('div', { class: 'desk-sizes', id: 'desk-sizes' }, type.fields.map(f => cell(f, sizes[f]))),
        h('div', { class: 'row' }, cell(t('pieces'), pieces), cell(t('dueDate'), due), cell(t('hijri'), hijriBox),
          cell(t('cutDate'), inp(order?.createdDate ?? state.today, { readOnly: true }))))),
    h('div', { class: 'desk-bottom' }, side, h('div', {}, drawings, h('div', { class: 'card' }, cell(t('notes'), notes))), stitchBox));
  drawRequest();
};
