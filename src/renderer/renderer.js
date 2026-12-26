'use strict';
const bridge = window.iqdwsAdmin;
const root = document.querySelector('#app');
const account = document.querySelector('#account');
const brandNode = document.querySelector('#brand-name');
let currentUser = null; let config = null; let menuItems = [];
function el(tag, value, className) { const n = document.createElement(tag); if (value !== undefined) n.textContent = value; if (className) n.className = className; return n; }
function button(label, handler, className = '') { const n = el('button', label, className); n.type = 'button'; n.addEventListener('click', handler); return n; }
function message(parent, text, error = false) { const n = el('p', text, error ? 'message error' : 'message'); n.setAttribute('role', 'status'); parent.append(n); }
function errorText(code) { return ({ INVALID_CREDENTIALS: 'ایمیل یا گذرواژه صحیح نیست.', FORBIDDEN: 'این حساب مجوز مدیر سیستم ندارد.', SYSTEM_ADMIN_REQUIRED: 'دسترسی فقط برای مدیر سیستم مجاز است.', SESSION_EXPIRED: 'نشست منقضی شده است؛ دوباره وارد شوید.', SETTING_VERSION_CONFLICT: 'تنظیم توسط کاربر دیگری تغییر کرده؛ صفحه را تازه‌سازی کنید.', SETTING_VALUE_INVALID: 'مقدار واردشده معتبر نیست.', SETTINGS_PAYLOAD_INVALID: 'ساختار تنظیمات معتبر نیست.', THEME_VALUE_INVALID: 'نام یا رنگ تم معتبر نیست.', OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE: 'رمزنگاری امن سیستم‌عامل در دسترس نیست.' })[code] || 'عملیات ناموفق بود؛ اتصال سرور و ورودی‌ها را بررسی کنید.'; }
function applyTheme(theme) {
  if (!theme) return;
  const primary = /^#[0-9A-Fa-f]{6}$/.test(theme.primaryColor || '') ? theme.primaryColor : '#174A78';
  const accent = /^#[0-9A-Fa-f]{6}$/.test(theme.accentColor || '') ? theme.accentColor : '#0F766E';
  document.documentElement.style.setProperty('--brand-primary', primary);
  document.documentElement.style.setProperty('--brand-accent', accent);
  const name = typeof theme.brandName === 'string' && theme.brandName.trim() ? theme.brandName.trim().slice(0, 80) : 'IQDWS';
  if (brandNode) brandNode.textContent = `${name} Admin`;
  document.title = `${name} Admin`;
}
function renderLogin(error = '') {
  account.textContent = ''; const panel = el('section', undefined, 'panel auth-panel');
  panel.append(el('p', 'SYSTEM ADMINISTRATION', 'eyebrow'), el('h1', 'ورود به کنسول مدیریت'), el('p', 'این برنامه فقط برای حساب‌های دارای نقش System Administrator است.'));
  const form = el('form', undefined, 'form'); const emailLabel = el('label', 'ایمیل'); const email = el('input'); email.type = 'email'; email.required = true; email.autocomplete = 'username'; email.maxLength = 254;
  const passLabel = el('label', 'گذرواژه'); const pass = el('input'); pass.type = 'password'; pass.required = true; pass.autocomplete = 'current-password'; pass.maxLength = 128;
  emailLabel.append(email); passLabel.append(pass); const submit = el('button', 'ورود'); submit.type = 'submit'; form.append(emailLabel, passLabel, submit);
  if (error) message(form, error, true);
  form.addEventListener('submit', async e => { e.preventDefault(); submit.disabled = true; const result = await bridge.login({ email: email.value.trim(), password: pass.value }); if (!result.ok) return renderLogin(errorText(result.code)); currentUser = result.user; if (currentUser.passwordChangeRequired) return renderPasswordChange(); await loadConsole(); });
  panel.append(form); root.replaceChildren(panel); email.focus();
}
function renderPasswordChange() {
  const panel = el('section', undefined, 'panel auth-panel'); panel.append(el('p', 'SECURITY · REQUIRED', 'eyebrow'), el('h1', 'تغییر گذرواژه الزامی است'));
  const form = el('form', undefined, 'form'); const current = el('input'); current.type = 'password'; current.required = true; current.autocomplete = 'current-password';
  const next = el('input'); next.type = 'password'; next.required = true; next.minLength = 12; next.maxLength = 128; next.autocomplete = 'new-password';
  const confirm = el('input'); confirm.type = 'password'; confirm.required = true; confirm.minLength = 12; confirm.maxLength = 128; confirm.autocomplete = 'new-password';
  for (const [label, input] of [['گذرواژه فعلی', current], ['گذرواژه جدید', next], ['تکرار گذرواژه جدید', confirm]]) { const w = el('label', label); w.append(input); form.append(w); }
  const submit = el('button', 'ثبت گذرواژه'); submit.type = 'submit'; form.append(submit);
  form.addEventListener('submit', async e => { e.preventDefault(); if (next.value !== confirm.value) return message(form, 'تکرار گذرواژه یکسان نیست.', true); submit.disabled = true; const result = await bridge.changePassword({ currentPassword: current.value, newPassword: next.value }); if (!result.ok) { renderPasswordChange(); return message(root.querySelector('form'), errorText(result.code), true); } currentUser = result.user || { ...currentUser, passwordChangeRequired: false }; await loadConsole(); });
  panel.append(form); root.replaceChildren(panel);
}
async function loadConsole() {
  const [configuration, menu] = await Promise.all([bridge.getConfiguration(), bridge.getMenu()]);
  if (!configuration.ok || !menu.ok) { if (configuration.code === 'SESSION_EXPIRED' || menu.code === 'SESSION_EXPIRED') return renderLogin(errorText('SESSION_EXPIRED')); return renderLogin(errorText(configuration.code || menu.code)); }
  config = configuration.data; menuItems = menu.data.items || []; applyTheme(config.theme); account.textContent = currentUser.email; renderShell('overview');
}
function renderShell(active) {
  const shell = el('div', undefined, 'shell'); const nav = el('nav', undefined, 'sidebar'); nav.append(el('h2', 'مدیریت سامانه'));
  for (const item of menuItems) nav.append(button(item.label, () => renderShell(item.route), active === item.route ? 'nav-item active' : 'nav-item'));
  nav.append(button('مدیریت کاربران و دسترسی‌ها', () => renderShell('users'), active === 'users' ? 'nav-item active' : 'nav-item'));
  nav.append(button('عملیات همگام‌سازی', () => renderShell('sync'), active === 'sync' ? 'nav-item active' : 'nav-item'));
  nav.append(button('خروج', async () => { await bridge.logout(); currentUser = null; renderLogin(); }, 'nav-item logout'));
  const content = el('section', undefined, 'content'); if (active === 'settings') renderSettings(content); else if (active === 'audit') renderAudit(content); else if (active === 'sync') window.iqdwsAdminSyncRender?.(content); else if (active === 'users') window.iqdwsAdminUsersRender?.(content); else renderOverview(content);
  shell.append(nav, content); root.replaceChildren(shell);
}
async function renderOverview(parent) {
  parent.append(el('p', 'SYSTEM ADMINISTRATION · PHASE 5', 'eyebrow'), el('h1', 'داشبورد مدیریتی IQDWS'), el('p', 'شاخص‌های زنده سامانه، وضعیت داده و ردپای تغییرات مدیریتی.'));
  const toolbar = el('div', undefined, 'dashboard-toolbar'); const from = el('input'); from.type = 'date'; const to = el('input'); to.type = 'date';
  const refresh = button('به‌روزرسانی', () => loadDashboard(parent, from.value, to.value)); toolbar.append(el('label', 'از تاریخ'), from, el('label', 'تا تاریخ'), to, refresh); parent.append(toolbar);
  const status = el('p', 'در حال دریافت داده‌ها...', 'dashboard-status'); const cards = el('div', undefined, 'cards dashboard-cards'); const extra = el('section', undefined, 'dashboard-extra'); parent.append(status, cards, extra);
  await loadDashboard(parent, from.value, to.value, { status, cards, extra });
}
async function loadDashboard(parent, from, to, nodes) {
  const status = nodes?.status || parent.querySelector('.dashboard-status');
  const cards = nodes?.cards || parent.querySelector('.dashboard-cards'); const extra = nodes?.extra || parent.querySelector('.dashboard-extra');
  if (!cards || !extra) return;
  cards.replaceChildren(); extra.replaceChildren(); if (status) status.textContent = 'در حال دریافت داده‌ها...';
  const result = await bridge.getDashboard({ from: from || undefined, to: to || undefined });
  if (!result.ok) { if (status) status.textContent = errorText(result.code); return; }
  const data = result.data;
  for (const item of data.cards || []) { const card = el('article', undefined, 'card metric-card'); card.append(el('span', item.label, 'metric-label'), el('strong', Number(item.value).toLocaleString('fa-IR'), 'metric-value'), el('small', item.unit || '')); cards.append(card); }
  const kpis = el('section', undefined, 'panel dashboard-panel'); kpis.append(el('h2', 'KPIهای تعریف‌شده'));
  if (!data.kpis?.length) kpis.append(el('p', 'هنوز KPI نسخه‌دار و فعال در فرهنگ‌نامه ثبت نشده است.'));
  else for (const k of data.kpis) { const row = el('div', undefined, 'kpi-row'); row.append(el('strong', k.name), el('span', k.unavailable ? 'غیرقابل محاسبه' : `${Number(k.value).toLocaleString('fa-IR')} ${k.unit || ''}`), el('small', `نسخه ${k.definitionVersion || '-'}`)); kpis.append(row); }
  const observations = el('section', undefined, 'panel dashboard-panel'); observations.append(el('h2', 'مقادیر دوره‌ای ثبت‌شده'));
  if (!data.observations?.length) observations.append(el('p', 'در بازه انتخاب‌شده مشاهده KPI ثبت نشده است.'));
  else for (const o of data.observations) { const row = el('div', undefined, 'kpi-row'); row.append(el('strong', o.name), el('span', `${Number(o.value).toLocaleString('fa-IR')} ${o.unit}`), el('small', `${new Date(o.periodStart).toLocaleDateString('fa-IR')} تا ${new Date(o.periodEnd).toLocaleDateString('fa-IR')} · ${o.sourceRef}`)); observations.append(row); }
  const audit = el('section', undefined, 'panel dashboard-panel'); audit.append(el('h2', 'آخرین تغییرات مدیریتی'));
  if (!data.recentAudit?.length) audit.append(el('p', 'رخداد مدیریتی در این بازه ثبت نشده است.'));
  else for (const a of data.recentAudit) audit.append(el('p', `${a.action} · ${a.actor} · ${new Date(a.createdAt).toLocaleString('fa-IR')}`));
  extra.append(kpis, observations, audit);
  if (status) status.textContent = `آخرین بروزرسانی: ${new Date(data.freshness.generatedAt).toLocaleString('fa-IR')} · بازه ${new Date(data.period.from).toLocaleDateString('fa-IR')} تا ${new Date(data.period.to).toLocaleDateString('fa-IR')}`;
}
function renderSettings(parent) {
  parent.append(el('p', 'CONFIGURATION', 'eyebrow'), el('h1', 'تنظیمات سامانه'));
  const form = el('form', undefined, 'form wide'); const values = Object.fromEntries(config.settings.map(x => [x.key, x]));
  const bannerLabel = el('label', 'پیام عمومی سامانه (حداکثر ۲۴۰ نویسه)'); const banner = el('textarea'); banner.maxLength = 240; banner.value = values.maintenanceBanner.value || ''; bannerLabel.append(banner);
  const emailLabel = el('label', 'ایمیل پشتیبانی'); const email = el('input'); email.type = 'email'; email.maxLength = 254; email.value = values.supportEmail.value || ''; emailLabel.append(email);
  const save = el('button', 'ذخیره تنظیمات'); save.type = 'submit'; form.append(bannerLabel, emailLabel, save);
  form.addEventListener('submit', async e => { e.preventDefault(); save.disabled = true; const result = await bridge.updateSettings([
    { key: 'maintenanceBanner', value: banner.value, expectedVersion: values.maintenanceBanner.version },
    { key: 'supportEmail', value: email.value, expectedVersion: values.supportEmail.version }
  ]); save.disabled = false; if (!result.ok) return message(form, errorText(result.code), true); const refreshed = await bridge.getConfiguration(); if (refreshed.ok) { config = refreshed.data; for (const item of config.settings) values[item.key] = item; } message(form, 'هر دو تنظیم در یک تراکنش ذخیره شدند.'); });
  parent.append(form);
  const themeForm = el('form', undefined, 'form wide theme-form'); themeForm.append(el('h2', 'هویت بصری')); const brand = el('input'); brand.maxLength = 80; brand.required = true; brand.value = config.theme.brandName;
  const primary = el('input'); primary.type = 'color'; primary.value = config.theme.primaryColor; const accent = el('input'); accent.type = 'color'; accent.value = config.theme.accentColor;
  for (const [label, input] of [['نام برند', brand], ['رنگ اصلی', primary], ['رنگ تأکیدی', accent]]) { const w = el('label', label); w.append(input); themeForm.append(w); }
  const saveTheme = el('button', 'ذخیره هویت بصری'); saveTheme.type = 'submit'; themeForm.append(saveTheme);
  themeForm.addEventListener('submit', async e => { e.preventDefault(); saveTheme.disabled = true; const result = await bridge.updateTheme({ brandName: brand.value, primaryColor: primary.value, accentColor: accent.value }); saveTheme.disabled = false; if (!result.ok) return message(themeForm, errorText(result.code), true); config.theme = result.data.theme; applyTheme(config.theme); message(themeForm, 'هویت بصری ذخیره و در رابط کاربری اعمال شد.'); });
  parent.append(themeForm);
}
async function renderAudit(parent) { parent.append(el('p', 'AUDIT TRAIL', 'eyebrow'), el('h1', 'گزارش تغییرات مدیریتی')); const status = el('p', 'در حال دریافت رخدادها...'); const list = el('div', undefined, 'audit-list'); parent.append(status, list); const result = await bridge.getAudit({ limit: 50 }); if (!result.ok) { status.textContent = errorText(result.code); return; } status.textContent = `${result.data.entries.length} رخداد اخیر`; for (const item of result.data.entries) { const row = el('article', undefined, 'audit-row'); row.append(el('strong', item.action), el('span', `کاربر: ${item.actor}`), el('span', `منبع: ${item.resource}/${item.resourceId || '-'}`), el('time', new Date(item.createdAt).toLocaleString('fa-IR'))); list.append(row); } }
if (!bridge) renderLogin('پل امن کنسول در دسترس نیست.');
else bridge.restoreSession().then(async result => { if (!result.ok) return renderLogin(result.code === 'NO_SESSION' ? '' : errorText(result.code)); currentUser = result.user; if (currentUser.passwordChangeRequired) renderPasswordChange(); else await loadConsole(); }).catch(() => renderLogin('سرویس در دسترس نیست.'));
