// Shared helpers. All user text goes in through textContent, never innerHTML.
const screens = {};
const state = { lang: 'ar', unlocked: false, settings: {}, screen: 'dashboard', params: {} };
let t = i18n.translator('ar');

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (v !== false && v != null) el[k] = v;
  }
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}
const money = n => `${(n / 100).toFixed(2)} ${state.settings.currency}`;
const ltr = s => `\u2066${s}\u2069`; // keeps dates in order inside Arabic text
const call = (...a) => window.api.call(...a);
const appCall = (...a) => window.api.app(...a);

function toast(text, bad) {
  const el = document.getElementById('toast');
  el.textContent = text; el.className = bad ? 'bad' : ''; el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 3500);
}
// Run an action and show its error code in the user's language.
async function attempt(fn) {
  try { await fn(); return true; }
  catch (e) { toast(t(e.message), true); return false; }
}
const button = (label, onclick, cls = '') => h('button', { type: 'button', class: cls, onclick: () => attempt(onclick) }, label);
function field(label, attrs = {}) {
  const input = h('input', attrs);
  return { input, el: h('label', {}, h('span', {}, label), input) };
}
function select(options, value, onchange) {
  const el = h('select', {}, options.map(([v, text]) => h('option', { value: v }, text)));
  el.value = value ?? '';
  if (onchange) el.addEventListener('change', () => attempt(() => onchange(el.value)));
  return el;
}
const table = (heads, rows) => rows.length
  ? h('table', {}, h('thead', {}, h('tr', {}, heads.map(x => h('th', {}, x)))), h('tbody', {}, rows))
  : h('p', { class: 'muted' }, t('none'));

function modal(title, fields, onSubmit, submitLabel) {
  const close = () => box.remove();
  let busy = false;
  const box = h('div', { class: 'modal' }, h('form', {
    onsubmit: async e => {
      e.preventDefault();
      if (busy) return; // a double click must not record a payment twice
      busy = true;
      if (await attempt(onSubmit)) close(); else busy = false;
    },
  }, h('h2', {}, title), fields, h('div', { class: 'row' },
    h('button', { type: 'submit', class: 'primary' }, submitLabel || t('save')),
    h('button', { type: 'button', onclick: close }, t('cancel')))));
  document.body.append(box);
  box.querySelector('input')?.focus();
}

async function go(screen, params = {}) {
  state.screen = screen; state.params = params;
  document.body.classList.toggle('desk', screen === 'newOrder');
  const root = document.createElement('div');
  await attempt(() => screens[screen](root, params));
  if (state.screen === screen && state.params === params) document.getElementById('main').replaceChildren(root);
  await attempt(showUpdate);
  await attempt(async () => { document.getElementById('banner').hidden = !(await appCall('backupStatus')).failed; });
}
const refresh = () => go(state.screen, state.params);

async function showUpdate() {
  const bar = document.getElementById('update');
  const update = await appCall('updateStatus');
  bar.hidden = !update;
  if (!update) return;
  bar.replaceChildren(h('span', {}, `${t('updateAvailable')} ${ltr(update.version)}`),
    button(t(update.ready ? 'updateInstall' : 'updateDownload'), () => appCall('installUpdate')));
}
setInterval(() => attempt(showUpdate), 30 * 1000);

async function load() {
  const st = await call('state');
  state.unlocked = st.unlocked; state.today = st.today;
  state.settings = await call('getSettings');
  state.lang = state.settings.lang;
  t = i18n.translator(state.lang);
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'en' ? 'ltr' : 'rtl';
  drawNav();
  if (st.setup) return showSetup();
  const banner = document.getElementById('banner');
  banner.textContent = t('backupFailed');
  await refresh();
}

function drawNav() {
  const item = name => h('button', { type: 'button', 'id': `nav-${name}`, onclick: () => go(name) }, t(name));
  const lockButton = state.unlocked
    ? button(t('lock'), async () => { await call('lock'); state.screen = 'dashboard'; state.params = {}; await load(); })
    : button(t('unlock'), () => {
      const pw = field(t('password'), { type: 'password', name: 'password' });
      modal(t('unlock'), [pw.el], async () => { await call('unlock', pw.input.value); state.screen = 'newOrder'; state.params = {}; await load(); }, t('unlock'));
    });
  lockButton.id = 'nav-lock';
  document.getElementById('nav').replaceChildren(
    h('strong', {}, state.settings.shopName || t('appName')),
    item('dashboard'), item('customers'),
    ...(state.unlocked ? [h('button', { type: 'button', id: 'nav-newOrder', onclick: () => go('newOrder') }, t('desk'))] : []),
    item('production'),
    ...(state.unlocked ? [item('settings')] : []),
    h('span', { class: 'spacer' }), lockButton);
}

function showSetup() {
  const shop = field(t('shopName'), { name: 'shopName' });
  const pw = field(t('password'), { type: 'password', name: 'password' });
  const dir = field(t('backupDir'), { name: 'backupDir', readOnly: true });
  document.getElementById('nav').replaceChildren();
  document.getElementById('main').replaceChildren(h('form', {
    class: 'card narrow', id: 'setup',
    onsubmit: e => {
      e.preventDefault();
      attempt(async () => { await call('setup', { shopName: shop.input.value, password: pw.input.value, backupDir: dir.input.value }); state.screen = 'newOrder'; await load(); });
    },
  }, h('h1', {}, t('welcome')), shop.el, pw.el, dir.el,
  button(t('choose'), async () => { dir.input.value = (await appCall('chooseDir')) || dir.input.value; }),
  h('button', { type: 'submit', class: 'primary' }, t('start'))));
}

window.addEventListener('DOMContentLoaded', () => attempt(load));

window.api.onTracking?.(() => { if (['production', 'dashboard'].includes(state.screen) && !document.querySelector('.modal')) refresh(); });
