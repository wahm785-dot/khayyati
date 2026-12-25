screens.order = async (root, { id }) => {
  const o = await call('getOrder', id);
  const workers = (await call('listWorkers'));
  const live = o.status !== 'cancelled';
  root.append(h('h1', {}, `${t('order')} #${o.id} — ${o.customer.name}`),
    h('p', {}, `${t('createdDate')}: ${ltr(o.createdDate)} · ${t('dueDate')}: ${ltr(o.dueDate)} · ${t(o.status)}`),
    h('div', { class: 'card' }, table([t('garment'), t('fabric'), t('notes'), t('stage'), t('worker'), ...(state.unlocked ? [t('price')] : []), ''],
      o.items.map(i => h('tr', {}, h('td', {}, i.garment), h('td', {}, i.fabric), h('td', {}, i.notes),
        h('td', {}, live ? stageSelect(i) : t(i.stage)), h('td', {}, live ? workerSelect(i, workers) : i.worker),
        state.unlocked && h('td', {}, money(i.price)),
        h('td', {}, button(t('ticket'), () => appCall('print', o.id, i.id))))))));

  const actions = h('div', { class: 'row' });
  if (state.unlocked) {
    root.append(h('div', { class: 'card' }, h('p', { id: 'money' }, `${t('total')}: ${money(o.total)} · ${t('paid')}: ${money(o.paid)} · ${t('balance')}: ${money(o.balance)}`),
      table([t('createdDate'), t('amount')], o.payments.map(p => h('tr', {}, h('td', {}, p.date), h('td', {}, money(p.amount)))))));
    if (live && o.balance > 0) actions.append(button(t('addPayment'), () => {
      const amount = field(t('amount'), { inputMode: 'decimal' });
      modal(t('addPayment'), [amount.el], async () => { await call('addPayment', o.id, amount.input.value); await refresh(); });
    }, 'primary'));
    actions.append(button(t('receipt'), () => appCall('print', o.id)));
  }
  if (live) actions.append(button(t('whatsapp'), () => appCall('whatsapp', o.id)));
  if (o.status === 'ready') actions.append(button(t('deliver'), async () => {
    if (o.balance > 0 && !confirm(t('deliverConfirm'))) return;
    for (const i of o.items) await call('advanceItem', i.id, 'delivered');
    await refresh();
  }, 'primary'));
  if (state.unlocked && live && o.status !== 'delivered') actions.append(button(t('cancelOrder'), async () => {
    if (!confirm(t('cancelConfirm'))) return;
    await call('cancelOrder', o.id);
    await refresh();
  }, 'danger'));
  root.append(actions);
};
