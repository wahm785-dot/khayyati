// The tailor's and ironer's page. The publishable key reaches only the tracking functions.
const URL_ = 'https://zaogpmpzakazwvyfyxuq.supabase.co', KEY = 'sb_publishable_0x2_PZlT5fucILrQZiGV4w_xNxWZxg2';
const STAGES = ['received', 'stitching', 'ironing', 'ready'];
const NAMES = ['المحل', 'الخياط', 'الكوي', 'جاهز'];
const ACTIONS = { received: 'استلمت للخياطة', stitching: 'خلّصت الخياطة', ironing: 'خلّصت الكوي' };
const q = new URLSearchParams(location.search), shop = q.get('s'), order = Number(q.get('o'));
const root = document.getElementById('root'), msg = document.getElementById('msg');
let code = '';
try { code = localStorage.getItem('code') || ''; } catch { /* private browsing: ask every time */ }
const keep = v => { code = v; try { v ? localStorage.setItem('code', v) : localStorage.removeItem('code'); } catch { /* not kept */ } };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

async function rpc(name, body) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error();
  return r.json();
}
function askCode(wrong) {
  msg.textContent = wrong ? 'الرمز غير صحيح' : '';
  const input = el('input', { inputMode: 'numeric', autocomplete: 'off', ariaLabel: 'رمزك' });
  root.replaceChildren(el('form', { className: 'card', onsubmit: e => {
    e.preventDefault();
    keep(input.value.trim().replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660));
    show();
  } }, el('p', { textContent: 'اكتب رمزك (من صاحب المحل). يحفظه جوالك.' }), input, el('button', { textContent: 'دخول' })));
}
async function show() {
  if (!shop || !order) { root.replaceChildren(el('p', { className: 'card', textContent: 'صوّر الرمز المربع اللي على ورقة المقاسات.' })); return; }
  if (!code) return askCode();
  msg.textContent = '';
  try {
    const v = await rpc('worker_view', { p_shop: shop, p_code: code, p_order: order });
    if (v.error) { keep(''); return askCode(true); }
    const cards = v.pieces.map(p => {
      const at = STAGES.indexOf(p.stage);
      return el('div', { className: 'card' }, el('strong', { textContent: `ثوب ${p.n} — التسليم ${p.due}` }),
        el('ol', {}, ...NAMES.map((n, i) => el('li', { className: i <= at ? 'done' : '', textContent: n }))),
        ACTIONS[p.stage] ? el('button', { textContent: ACTIONS[p.stage], onclick: async e => {
          e.target.disabled = true;
          try { await rpc('worker_move', { p_shop: shop, p_code: code, p_item: p.item, p_from: p.stage }); await show(); }
          catch { e.target.disabled = false; msg.textContent = 'ما فيه اتصال، جرّب مرة ثانية'; }
        } }) : '');
    });
    root.replaceChildren(el('p', { textContent: `${v.shop} · ${v.worker} · فاتورة ${v.order}` }),
      ...(cards.length ? cards : [el('p', { className: 'card', textContent: 'الفاتورة ما وصلت للخدمة، أو انسلّمت.' })]),
      el('button', { className: 'out', textContent: 'تغيير الرمز', onclick: () => { keep(''); askCode(); } }));
  } catch { msg.textContent = 'ما فيه اتصال، حدّث الصفحة'; }
}
show();
