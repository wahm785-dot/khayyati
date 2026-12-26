// The printed sheet, laid out like the shop's paper form.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const money = n => (n / 100).toFixed(2);

// Code 39: five bars and four spaces per character, w = wide.
const CODE39 = { 0: 'nnnwwnwnn', 1: 'wnnwnnnnw', 2: 'nnwwnnnnw', 3: 'wnwwnnnnn', 4: 'nnnwwnnnw', 5: 'wnnwwnnnn',
  6: 'nnwwwnnnn', 7: 'nnnwnnwnw', 8: 'wnnwnnwnn', 9: 'nnwwnnwnn', '*': 'nwnnwnwnn' };
function barcodeSvg(digits) {
  let x = 10, bars = '';
  for (const ch of `*${digits}*`) {
    [...CODE39[ch]].forEach((e, i) => {
      const w = e === 'w' ? 5 : 2;
      if (i % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="40"/>`;
      x += w;
    });
    x += 2;
  }
  return `<svg width="${Math.min(x + 8, 260)}" height="40" viewBox="0 0 ${x + 8} 40" preserveAspectRatio="none">${bars}</svg>`;
}

const qrcode = require('qrcode-generator');
qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
const { PART_KEYS, partSvg } = require('./renderer/parts');

const CSS = `@page{size:A4;margin:10mm}*{box-sizing:border-box}body{font-family:'Segoe UI',Tahoma,sans-serif;font-size:12px;margin:0;color:#000}
.page{page-break-after:always}.page:last-child{page-break-after:auto}
table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:4px}td{border:1px solid #000;padding:4px 6px;text-align:center;vertical-align:middle;overflow-wrap:anywhere}
.head{display:flex;justify-content:space-between;align-items:center;border:2px solid #000;padding:6px 10px}.head h2{margin:0;font-size:17px}
.head .mid{text-align:center}bdi{unicode-bidi:isolate}b{font-size:14px}
.body{display:flex;gap:6px;margin-top:4px}.sizes{width:36%}.parts{width:64%}
.sizes div{display:flex;justify-content:space-between;border:1px solid #000;padding:5px 10px;margin-bottom:9px}
.parts div{display:flex;align-items:center;gap:12px;border:1px solid #000;border-bottom:0;height:19mm;padding:0 10px}
.parts div:last-child{border-bottom:1px solid #000}.parts span{flex:1;text-align:center;font-size:14px}
.stub{border:2px solid #000;border-top-style:dashed;margin-top:8px;padding:12px 10px;display:flex;justify-content:space-between}`;

// Pieces that share measurements and details go on one sheet, their fabrics counted together.
function groups(items) {
  const map = new Map();
  for (const i of items) {
    const key = JSON.stringify([i.garmentTypeId, i.measurements, i.style, i.notes]);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  }
  return [...map.values()];
}
function fabrics(items) {
  const count = new Map();
  for (const i of items) count.set(i.fabric || i.garment, (count.get(i.fabric || i.garment) || 0) + 1);
  return [...count].map(([name, n]) => `${name} ${n}`).join('، ');
}

const TRACK_PAGE = 'https://wahm785-dot.github.io/khayyati/t.html';
function sheetHtml(order, settings, t, { money: showMoney = false, itemId } = {}) {
  const list = groups(order.items).filter(g => !itemId || g.some(i => i.id === itemId));
  const en = settings.lang === 'en';
  const label = k => esc(t(k));
  const amount = n => (showMoney ? money(n) : '—');
  const num = v => `<bdi dir="ltr">${esc(v)}</bdi>`;
  const pages = list.map((items, index) => {
    const { measurements, style, notes, garment } = items[0];
    const sizes = Object.entries(measurements).map(([k, v]) => `<div><span>${esc(k)}</span><b>${num(v)}</b></div>`).join('');
    const parts = PART_KEYS.map(k => `<div title="${label(k)}">${partSvg(k, style[`${k}Pic`])}<span>${esc([style[`${k}Type`], style[k]].filter(Boolean).join(' · '))}</span><small>${label(k)}</small></div>`).join('');
    const stub = who => `<div class="stub"><b>${label(who)}</b><span>${num(order.createdDate)}</span>
<span>${label('customer')} ${num(order.customer.id)} / ${esc(order.customer.name)}</span><b>${num(order.id)}</b><span>${label('garmentCount')}: ${items.length}</span></div>`;
    return `<section class="page">
<div class="head"><div><h2>${esc(settings.shopName)}</h2><div>${num(settings.shopPhone)}</div><div>${label('customerNo')}: ${num(order.customer.id)} / ${esc(order.customer.name)}</div></div>
${settings.trackingShop ? `<div class="mid">${qrSvg(`${TRACK_PAGE}?s=${settings.trackingShop}&o=${order.id}`)}</div>` : ''}
<div class="mid">${barcodeSvg(String(order.id))}<div>${num(order.id)}</div><div dir="ltr">Page ${index + 1} of ${list.length}</div></div>
<div><div>${label('taxNumber')}: ${num(settings.taxNumber)}</div><div>${label('cutDate')}: ${num(order.createdDate)}</div><div>${label('dueDate')}: <b>${num(order.dueDate)}</b></div></div></div>
<table><tr><td>${label('invoiceNo')}<br><b>${num(order.id)}</b></td><td>${label('garmentCount')}<br><b>${order.items.length}</b></td>
<td>${label('total')}<br><b>${amount(order.total)}</b></td><td>${label('paid')}<br><b>${amount(order.paid)}</b></td><td>${label('balance')}<br><b>${amount(order.balance)}</b></td></tr></table>
<table><tr><td style="width:14%">${label('count')} <b>${items.length}</b></td><td style="width:50%">${label('itemName')}: <b>${esc(fabrics(items))}</b></td><td>${esc(garment)}</td></tr></table>
<table><tr><td style="width:64%">${label('notes')}: ${esc(notes)} ${esc(order.customer.notes)}</td><td>${esc(style.cut)}</td><td>${esc(style.stitch)}</td></tr></table>
<div class="body"><div class="sizes">${sizes}</div><div class="parts">${parts}</div></div>
${stub('tailor')}${stub('cutter')}</section>`;
  }).join('');
  return `<!doctype html><html lang="${en ? 'en' : 'ar'}" dir="${en ? 'ltr' : 'rtl'}"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>${CSS}</style><body>${pages}</body></html>`;
}
// The five fields of the authority's QR code, as tag, length, value.
function qrPayload({ seller, vatNumber, time, total, vat }) {
  const parts = [seller, vatNumber, time, money(total), money(vat)].map((value, i) => {
    const bytes = Buffer.from(String(value), 'utf8').subarray(0, 255);
    return Buffer.concat([Buffer.from([i + 1, bytes.length]), bytes]);
  });
  return Buffer.concat(parts).toString('base64');
}
function qrSvg(text) {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  return code.createSvgTag({ cellSize: 3, margin: 12 }).replace('<svg ', '<svg class="qr" ');
}

// The customer's copy: money only, no measurements. Prices include VAT.
// A cancelled order prints the invoice and then the credit note against it.
function invoiceHtml(order, settings, t) {
  const seller = order.sellerName ?? settings.shopName;
  const vatNumber = order.vatNumber ?? settings.taxNumber;
  const rate = Number(order.vatRate ?? settings.vatRate) || 0;
  const taxed = Boolean(vatNumber) && rate > 0;
  const vat = taxed ? Math.round(order.total * rate / (100 + rate)) : 0;
  const num = v => `<bdi dir="ltr">${esc(v)}</bdi>`;
  const label = k => esc(t(k));
  const when = (at, date) => at ? `${date} ${new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : date;
  const row = (k, v) => `<tr><td>${k}</td><td><b>${num(money(v))} ${esc(settings.currency)}</b></td></tr>`;
  const lines = new Map();
  for (const i of order.items) {
    const key = JSON.stringify([i.garment, i.fabric, i.price]);
    lines.set(key, { ...i, count: (lines.get(key)?.count || 0) + 1 });
  }
  const body = `<table><tr><td>${label('item')}</td><td>${label('fabric')}</td><td>${label('count')}</td><td>${label('price')}</td><td>${label('lineTotal')}</td></tr>
${[...lines.values()].map(l => `<tr><td>${esc(l.garment)}</td><td>${esc(l.fabric)}</td><td>${l.count}</td><td>${num(money(l.price))}</td><td>${num(money(l.price * l.count))}</td></tr>`).join('')}</table>
<table>${row(label('discount'), order.discount)}${taxed ? row(label('beforeVat'), order.total - vat) + row(`${label('vat')} ${num(`${rate}%`)}`, vat) : ''}${row(label(taxed ? 'totalWithVat' : 'total'), order.total)}</table>`;
  const page = (title, number, time, date, extra, money_) => `<section class="page">
<div class="head"><div><h2>${esc(seller)}</h2><div>${num(settings.shopPhone)}</div>${taxed ? `<div>${label('taxNumber')}: ${num(vatNumber)}</div>` : ''}</div>
<div class="mid"><h2>${title}</h2><div>${num(number)}</div></div>
<div><div>${label('issuedAt')}: ${num(when(time, date))}</div><div>${label('dueDate')}: ${num(order.dueDate)}</div></div></div>
<p>${label('customer')}: ${esc(order.customer.name)} ${num(order.customer.phone)} ${esc(order.customer.taxNo)}</p>${extra}${body}${money_}
${taxed ? `<div class="mid">${qrSvg(qrPayload({ seller, vatNumber, time: time ?? `${date}T00:00:00Z`, total: order.total, vat }))}</div>` : ''}</section>`;
  const invoice = page(label(taxed ? 'taxInvoice' : 'plainInvoice'), order.id, order.createdAt, order.createdDate, '',
    `<table>${row(label('paid'), order.paid)}${row(label('balance'), order.balance)}</table>`);
  const cancelledOn = order.cancelledAt ? order.cancelledAt.slice(0, 10) : order.createdDate;
  const note = order.status !== 'cancelled' ? '' : page(label(taxed ? 'creditNote' : 'cancelNote'), order.creditNo ?? order.id, order.cancelledAt, cancelledOn,
    `<p>${label('forInvoice')}: ${num(order.id)} — ${label('reason')}: ${label('cancelReason')}</p>`, '');
  const en = settings.lang === 'en';
  return `<!doctype html><html lang="${en ? 'en' : 'ar'}" dir="${en ? 'ltr' : 'rtl'}"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>${CSS}.mid{text-align:center}</style><body>${invoice}${note}`;
}
module.exports = { sheetHtml, invoiceHtml, barcodeSvg, qrPayload };
