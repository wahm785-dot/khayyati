function customerForm(customer, onSaved) {
  const name = field(t('name'), { name: 'name', value: customer.name || '' });
  const phone = field(t('phone'), { name: 'phone', value: customer.phone || '', dir: 'ltr' });
  const notes = field(t('notes'), { name: 'notes', value: customer.notes || '' });
  return {
    els: [name.el, phone.el, notes.el],
    save: async () => onSaved(await call('saveCustomer', { id: customer.id, name: name.input.value, phone: phone.input.value, notes: notes.input.value })),
  };
}
screens.customers = async root => {
  const list = h('div');
  const search = h('input', { placeholder: t('search'), id: 'search' });
  let latest = 0;
  const run = async () => {
    const mine = ++latest;
    const rows = await call('searchCustomers', search.value);
    if (mine !== latest) return;
    list.replaceChildren(table([t('name'), t('phone')], rows.map(c =>
      h('tr', { class: 'click', onclick: () => go('customer', { id: c.id }) }, h('td', {}, c.name), h('td', { dir: 'ltr' }, c.phone)))));
  };
  search.addEventListener('input', () => attempt(run));
  const add = button(t('newCustomer'), () => {
    const f = customerForm({}, id => go('customer', { id }));
    modal(t('newCustomer'), f.els, f.save);
  }, 'primary');
  add.id = 'new-customer';
  root.append(h('h1', {}, t('customers')), h('div', { class: 'row' }, search, add), h('div', { class: 'card' }, list));
  await run();
};
screens.customer = async (root, { id }) => {
  const customer = await call('getCustomer', id);
  const form = customerForm(customer, () => toast(t('done')));
  root.append(h('h1', {}, customer.name), h('div', { class: 'card grid' }, form.els, button(t('save'), form.save, 'primary')));

  for (const type of await call('listGarmentTypes')) {
    const values = await call('getMeasurements', id, type.id);
    const inputs = type.fields.map(f => ({ f, ...field(f, { value: values[f] ?? '', inputMode: 'decimal' }) }));
    root.append(h('div', { class: 'card' }, h('h2', {}, `${t('measurements')}: ${type.name}`),
      h('div', { class: 'grid' }, inputs.map(i => i.el)),
      button(t('save'), async () => {
        await call('saveMeasurements', id, type.id, Object.fromEntries(inputs.map(i => [i.f, i.input.value.trim()])));
        toast(t('done'));
      }, 'primary')));
  }
  const orders = await call('listOrders', { customerId: id });
  root.append(h('div', { class: 'card' }, h('h2', {}, t('orders')), orderTable(orders),
    state.unlocked && button(t('newOrder'), () => go('newOrder', { customerId: id }), 'primary')));
};
