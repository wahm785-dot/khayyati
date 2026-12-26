function stageSelect(item) {
  const stages = item.stage === 'ready' || item.stage === 'delivered' ? [...item.stages, 'delivered'] : item.stages;
  const el = select(stages.map(s => [s, t(s)]), item.stage, async v => { await call('advanceItem', item.id, v); await refresh(); });
  el.classList.add('stage');
  return el;
}
function workerSelect(item, workers) {
  const options = workers.filter(w => w.active || w.id === item.workerId).map(w => [w.id, w.name]);
  return select([['', '—'], ...options], item.workerId ?? '', v => call('assignWorker', item.id, v ? Number(v) : null));
}
screens.production = async (root, filter) => {
  const workers = await call('listWorkers');
  const items = await call('listItems', { stage: filter.stage, workerId: filter.workerId });
  const stages = ['received', 'stitching', 'ironing', 'ready'];
  // A barcode reader types the sheet's number and presses Enter. Arabic keyboard digits work too.
  const scan = h('input', { id: 'scan', inputMode: 'numeric', dir: 'ltr', placeholder: t('scanHint') });
  scan.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const code = scan.value.trim().replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x0660);
    scan.value = '';
    attempt(async () => {
      if (!/^\d{1,9}$/.test(code)) throw new Error('NOT_FOUND');
      await call('tracking', Number(code));
      await go('production', { ...filter, scan: Number(code) });
    });
  });
  const found = filter.scan ? await call('tracking', filter.scan) : null;
  const when = at => new Date(at).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const card = found && h('div', { class: 'card', id: 'tracked' },
    h('h2', {}, `${t('invoiceNo')} ${found.id} — ${found.customer}`),
    h('p', {}, `${t('dueDate')}: ${found.dueDate} · ${t(found.status)}`),
    found.items.map((i, n) => h('div', { class: 'piece' },
      h('strong', {}, `${n + 1}. ${i.garment} ${i.fabric}`),
      h('ol', { class: 'steps' }, stages.map((s, k) => h('li', { class: k <= (i.stage === 'delivered' ? 3 : stages.indexOf(i.stage)) ? 'done' : '' }, t(s)))),
      i.stage === 'delivered' && h('span', { class: 'badge' }, t('delivered')),
      i.next && button(`${t('moveTo')} ${t(i.next)}`, async () => { await call('advanceItem', i.id, i.next); await refresh(); }, 'primary'),
      h('small', {}, i.history.map(x => `${t(x.stage)} ${when(x.at)}${x.worker ? ` (${x.worker})` : ''}`).join(' ← ')))),
    ['ready', 'delivered'].includes(found.status) && state.unlocked && button(t('whatsapp'), () => appCall('whatsapp', found.id)));
  root.append(h('h1', {}, t('production')), h('div', { class: 'card' }, h('label', {}, h('span', {}, t('scanSheet')), scan)), card || '', h('div', { class: 'row' },
    h('label', {}, h('span', {}, t('stage')), select([['', t('all')], ...stages.map(s => [s, t(s)])], filter.stage ?? '',
      v => go('production', { ...filter, stage: v || undefined, scan: undefined }))),
    h('label', {}, h('span', {}, t('worker')), select([['', t('all')], ...workers.map(w => [w.id, w.name])], filter.workerId ?? '',
      v => go('production', { ...filter, workerId: v ? Number(v) : undefined })))),
  h('div', { class: 'card' }, table([t('order'), t('customer'), t('garment'), t('dueDate'), t('stage'), t('worker'), ''],
    items.map(i => h('tr', { class: i.dueDate < state.today && i.stage !== 'ready' ? 'is-late' : '' },
      h('td', {}, button(`#${i.orderId}`, () => go('order', { id: i.orderId }))), h('td', {}, i.customer), h('td', {}, i.garment),
      h('td', {}, i.dueDate), h('td', {}, stageSelect(i)), h('td', {}, workerSelect(i, workers)),
      h('td', {}, button(t('ticket'), () => appCall('print', i.orderId, i.id))))))));
  requestAnimationFrame(() => scan.focus());
};
