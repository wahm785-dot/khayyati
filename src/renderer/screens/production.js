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
  const stages = ['received', 'embroidery', 'stitching', 'handwork', 'finishing', 'ready'];
  root.append(h('h1', {}, t('production')), h('div', { class: 'row' },
    h('label', {}, h('span', {}, t('stage')), select([['', t('all')], ...stages.map(s => [s, t(s)])], filter.stage ?? '',
      v => go('production', { ...filter, stage: v || undefined }))),
    h('label', {}, h('span', {}, t('worker')), select([['', t('all')], ...workers.map(w => [w.id, w.name])], filter.workerId ?? '',
      v => go('production', { ...filter, workerId: v ? Number(v) : undefined })))),
  h('div', { class: 'card' }, table([t('order'), t('customer'), t('garment'), t('dueDate'), t('stage'), t('worker'), ''],
    items.map(i => h('tr', { class: i.dueDate < state.today && i.stage !== 'ready' ? 'is-late' : '' },
      h('td', {}, button(`#${i.orderId}`, () => go('order', { id: i.orderId }))), h('td', {}, i.customer), h('td', {}, i.garment),
      h('td', {}, i.dueDate), h('td', {}, stageSelect(i)), h('td', {}, workerSelect(i, workers)),
      h('td', {}, button(t('ticket'), () => appCall('print', i.orderId, i.id))))))));
};
