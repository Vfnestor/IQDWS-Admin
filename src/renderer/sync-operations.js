'use strict';
(() => {
  const api = window.iqdwsAdmin;
  const el = (t, v, c) => { const n = document.createElement(t); if (v !== undefined) n.textContent = v; if (c) n.className = c; return n; };
  const STATES = { processing: 'در حال پردازش', succeeded: 'موفق', failed: 'ناموفق', unknown: 'نیازمند بررسی' };
  window.iqdwsAdminSyncRender = async parent => {
    parent.append(el('p', 'OFFLINE SYNC', 'eyebrow'), el('h1', 'عملیات همگام‌سازی'),
      el('p', 'پیش از تعیین تکلیف، وجود رکورد را در ماژول مربوط بررسی کنید. «ثبت نشده» اجازه اجرای مجدد می‌دهد.'));
    const filter = el('select');
    for (const [value, label] of [['attention', 'نیازمند توجه'], ['', 'همه'], ['succeeded', 'موفق'], ['failed', 'ناموفق'], ['unknown', 'نیازمند بررسی']]) {
      const option = el('option', label); option.value = value; filter.append(option);
    }
    const status = el('p'), list = el('div', undefined, 'audit-list');
    parent.append(filter, status, list);
    async function load() {
      list.replaceChildren(); status.textContent = 'در حال دریافت...';
      const result = await api.listSyncOperations({ status: filter.value || undefined, limit: 100 });
      if (!result.ok) { status.textContent = `دریافت ناموفق: ${result.code}`; return; }
      status.textContent = `${result.data.items.length.toLocaleString('fa-IR')} عملیات (حداکثر ۱۰۰ مورد اخیر)`;
      for (const item of result.data.items) {
        const row = el('article', undefined, 'audit-row');
        row.append(el('strong', `${STATES[item.status] || item.status} · ${item.method} ${item.route}`), el('span', `کاربر: ${item.user}`),
          el('span', item.errorCode ? `خطا: ${item.errorCode}` : ''), el('time', new Date(item.createdAt).toLocaleString('fa-IR')));
        if (item.status === 'unknown') {
          const note = el('input'); note.placeholder = 'شرح بررسی (حداقل ۵ نویسه)'; note.maxLength = 500; row.append(note);
          for (const [decision, label] of [['applied', 'تأیید: ثبت شده است'], ['not_applied', 'تأیید: ثبت نشده است']]) {
            const b = el('button', label); b.type = 'button';
            b.onclick = async () => {
              if (note.value.trim().length < 5) { status.textContent = 'شرح بررسی را وارد کنید.'; return; }
              b.disabled = true;
              const done = await api.resolveSyncOperation(item.id, { decision, note: note.value.trim() });
              if (done.ok) await load(); else { b.disabled = false; status.textContent = `ناموفق: ${done.code}`; }
            };
            row.append(b);
          }
        }
        list.append(row);
      }
    }
    filter.onchange = load;
    await load();
  };
})();
