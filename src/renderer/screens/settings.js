screens.settings = async root => {
  const s = await call('getSettings');
  const shop = field(t('shopName'), { value: s.shopName });
  const shopPhone = field(t('shopPhone'), { value: s.shopPhone, dir: 'ltr' });
  const taxNumber = field(t('taxNumber'), { value: s.taxNumber, dir: 'ltr' });
  const vatRate = field(t('vatRate'), { value: s.vatRate, inputMode: 'decimal' });
  const currency = field(t('currency'), { value: s.currency, maxLength: 5 });
  const lang = select([['ar', 'العربية'], ['en', 'English']], s.lang);
  const dir = field(t('backupDir'), { value: s.backupDir, readOnly: true });
  root.append(h('h1', {}, t('settings')), h('div', { class: 'card' },
    h('div', { class: 'grid' }, shop.el, shopPhone.el, taxNumber.el, vatRate.el, currency.el, h('label', {}, h('span', {}, t('language')), lang), dir.el),
    h('div', { class: 'row' },
      button(t('choose'), async () => { dir.input.value = (await appCall('chooseDir')) || dir.input.value; }),
      button(t('save'), async () => {
        await call('saveSettings', { shopName: shop.input.value, shopPhone: shopPhone.input.value, taxNumber: taxNumber.input.value, vatRate: vatRate.input.value.trim(), currency: currency.input.value, lang: lang.value, backupDir: dir.input.value });
        await load(); toast(t('done'));
      }, 'primary'),
      button(t('backupNow'), async () => { await call('backupNow'); document.getElementById('banner').hidden = true; toast(t('done')); }),
      button(t('restore'), async () => {
        if (!confirm(t('restoreConfirm'))) return;
        if (await appCall('restore')) { state.screen = 'dashboard'; state.params = {}; await load(); toast(t('done')); }
      }, 'danger'))));

  const workerRow = w => {
    const name = h('input', { value: w.name || '', placeholder: t('name') });
    const active = h('input', { type: 'checkbox', checked: w.active ?? true });
    return h('div', { class: 'row' }, name, h('label', { class: 'check' }, active, t('active')),
      button(w.id ? t('save') : t('add'), async () => { await call('saveWorker', { id: w.id, name: name.value, active: active.checked }); await refresh(); }));
  };
  root.append(h('div', { class: 'card' }, h('h2', {}, t('workers')), (await call('listWorkers')).map(workerRow), workerRow({})));

  const typeRow = g => {
    const name = h('input', { value: g.name || '', placeholder: t('garment') });
    const fields = h('input', { value: (g.fields || []).join('، '), placeholder: t('fieldsHint'), class: 'wide' });
    return h('div', { class: 'row' }, name, fields, button(g.id ? t('save') : t('add'), async () => {
      await call('saveGarmentType', { id: g.id, name: name.value, fields: fields.value.split(/[,،]/) });
      await refresh();
    }));
  };
  root.append(h('div', { class: 'card' }, h('h2', {}, t('garmentTypes')), h('p', { class: 'muted' }, t('fieldsHint')),
    (await call('listGarmentTypes')).map(typeRow), typeRow({})));

  const track = await appCall('tracking');
  const keyIn = h('input', { dir: 'ltr', placeholder: t('shopKeyPaste'), class: 'wide' });
  const trackRows = !track.on ? [h('p', { class: 'muted' }, t('trackingHelp')), button(t('trackingStart'), async () => { await appCall('trackingEnable'); await refresh(); }, 'primary')] : [
    h('p', {}, track.error ? t(track.error) : track.syncedAt ? `${t('syncedAt')} ${new Date(track.syncedAt).toLocaleTimeString('en-GB')}` : t('notSynced')),
    button(t('syncNow'), async () => { try { await appCall('syncNow'); } finally { await refresh(); } }),
    ...track.workers.map(w => h('div', { class: 'row' }, h('strong', {}, w.name),
      h('span', { class: 'code', dir: 'ltr' }, w.code || '—'),
      button(t(w.code ? 'codeStop' : 'codeMake'), async () => { await appCall('workerCode', w.id, !w.code); await refresh(); }))),
    h('label', {}, h('span', {}, t('shopKey')), h('input', { readOnly: true, value: track.key, dir: 'ltr', type: 'password', onfocus: e => { e.target.type = 'text'; e.target.select(); } })),
  ];
  root.append(h('div', { class: 'card', id: 'tracking' }, h('h2', {}, t('trackingOnline')), trackRows,
    h('div', { class: 'row' }, keyIn, button(t('shopKeyUse'), async () => { await appCall('trackingUseKey', keyIn.value); await load(); }))));

  const pw = field(t('newPassword'), { type: 'password' });
  root.append(h('div', { class: 'card' }, pw.el, button(t('save'), async () => {
    await call('setPassword', pw.input.value); pw.input.value = ''; toast(t('done'));
  })));
};
