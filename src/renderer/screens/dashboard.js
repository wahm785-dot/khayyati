function orderTable(orders) {
  return table(['#', t('customer'), t('phone'), t('dueDate'), t('stage'), ...(state.unlocked ? [t('balance')] : [])],
    orders.map(o => h('tr', { class: 'click', onclick: () => go('order', { id: o.id }) },
      h('td', {}, o.id), h('td', {}, o.customer.name), h('td', { dir: 'ltr' }, o.customer.phone), h('td', {}, o.dueDate),
      h('td', {}, t(o.status)), state.unlocked && h('td', {}, money(o.balance)))));
}
screens.dashboard = async root => {
  const d = await call('dashboard');
  root.append(h('h1', {}, t('dashboard')));
  if (state.unlocked) root.append(h('div', { class: 'card stat' }, h('span', {}, t('outstanding')), h('strong', {}, money(d.outstanding))));
  for (const [key, label] of [['late', 'late'], ['dueToday', 'dueToday'], ['dueTomorrow', 'dueTomorrow'], ['ready', 'readyList']])
    root.append(h('section', { class: `card ${key}`, id: `dash-${key}` }, h('h2', {}, `${t(label)} (${d[key].length})`), orderTable(d[key])));
};
