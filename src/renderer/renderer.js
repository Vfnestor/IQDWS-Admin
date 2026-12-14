'use strict';

const bridge = window.iqdwsAdmin;
const root = document.querySelector('#app');
const account = document.querySelector('#account');
let currentUser = null;
let config = null;
let menuItems = [];

function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function button(label, handler, className = '') {
  const node = el('button', label, className);
  node.type = 'button';
  node.addEventListener('click', handler);
  return node;
}
function message(parent, text, error = false) {
  const node = el('p', text, error ? 'message error' : 'message');
  node.setAttribute('role', 'status');
  parent.append(node);
}
function errorText(code) {
  return ({
    INVALID_CREDENTIALS: 'ایمیل یا گذرواژه صحیح نیست.',
    FORBIDDEN: 'این حساب مجوز مدیر سیستم ندارد.',
    SYSTEM_ADMIN_REQUIRED: 'دسترسی فقط برای مدیر سیستم مجاز است.',
    SESSION_EXPIRED: 'نشست منقضی شده است؛ دوباره وارد شوید.',
    SETTING_VERSION_CONFLICT: 'تنظیم توسط کاربر دیگری تغییر کرده؛ صفحه را تازه‌سازی کنید.',
    SETTING_VALUE_INVALID: 'مقدار واردشده معتبر نیست.',
    THEME_VALUE_INVALID: 'نام یا رنگ تم معتبر نیست.',
    OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE: 'رمزنگاری امن سیستم‌عامل در دسترس نیست.'
  })[code] || 'عملیات ناموفق بود؛ اتصال سرور و ورودی‌ها را بررسی کنید.';
}
function renderLogin(error = '') {
  account.textContent = '';
  const panel = el('section', undefined, 'panel auth-panel');
  panel.append(el('p', 'SYSTEM ADMINISTRATION', 'eyebrow'), el('h1', 'ورود به کنسول مدیریت'));
  panel.append(el('p', 'این برنامه فقط برای حساب‌های دارای نقش System Administrator است.'));
  const form = el('form', undefined, 'form');
  const emailLabel = el('label', 'ایمیل');
  const email = el('input'); email.type = 'email'; email.required = true; email.autocomplete = 'username'; email.maxLength = 254;
  const passwordLabel = el('label', 'گذرواژه');
  const password = el('input'); password.type = 'password'; password.required = true; password.autocomplete = 'current-password'; password.maxLength = 128;
  emailLabel.append(email); passwordLabel.append(password);
  const submit = el('button', 'ورود'); submit.type = 'submit';
  form.append(emailLabel, passwordLabel, submit);
  if (error) message(form, error, true);
  form.addEventListener('submit', async event => {
    event.preventDefault(); submit.disabled = true;
    const result = await bridge.login({ email: email.value.trim(), password: password.value });
    if (!result.ok) return renderLogin(errorText(result.code));
    currentUser = result.user;
    if (currentUser.passwordChangeRequired) return renderPasswordChange();
    await loadConsole();
  });
  panel.append(form); root.replaceChildren(panel); email.focus();
}
function renderPasswordChange() {
  const panel = el('section', undefined, 'panel auth-panel');
  panel.append(el('p', 'SECURITY · REQUIRED', 'eyebrow'), el('h1', 'تغییر گذرواژه الزامی است'));
  const form = el('form', undefined, 'form');
  const current = el('input'); current.type = 'password'; current.required = true; current.autocomplete = 'current-password';
  const next = el('input'); next.type = 'password'; next.required = true; next.minLength = 12; next.maxLength = 128; next.autocomplete = 'new-password';
  const confirm = el('input'); confirm.type = 'password'; confirm.required = true; confirm.minLength = 12; confirm.maxLength = 128; confirm.autocomplete = 'new-password';
  for (const [label, input] of [['گذرواژه فعلی', current], ['گذرواژه جدید', next], ['تکرار گذرواژه جدید', confirm]]) {
    const wrapper = el('label', label); wrapper.append(input); form.append(wrapper);
  }
  const submit = el('button', 'ثبت گذرواژه'); submit.type = 'submit'; form.append(submit);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (next.value !== confirm.value) return message(form, 'تکرار گذرواژه یکسان نیست.', true);
    submit.disabled = true;
    const result = await bridge.changePassword({ currentPassword: current.value, newPassword: next.value });
    if (!result.ok) return renderPasswordChangeError(errorText(result.code));
    currentUser = result.user || { ...currentUser, passwordChangeRequired: false };
    await loadConsole();
  });
  panel.append(form); root.replaceChildren(panel);
}
function renderPasswordChangeError(text) {
  renderPasswordChange();
  message(root.querySelector('form'), text, true);
}
async function loadConsole() {
  const [configuration, menu] = await Promise.all([bridge.getConfiguration(), bridge.getMenu()]);
  if (!configuration.ok || !menu.ok) {
    if (configuration.code === 'SESSION_EXPIRED' || menu.code === 'SESSION_EXPIRED') return renderLogin(errorText('SESSION_EXPIRED'));
    return renderLogin(errorText(configuration.code || menu.code));
  }
  config = configuration.data;
  menuItems = menu.data.items || [];
  account.textContent = currentUser.email;
  renderShell('overview');
}
function renderShell(active) {
  const shell = el('div', undefined, 'shell');
  const nav = el('nav', undefined, 'sidebar');
  nav.append(el('h2', 'مدیریت سامانه'));
  for (const item of menuItems) nav.append(button(item.label, () => renderShell(item.route), active === item.route ? 'nav-item active' : 'nav-item'));
  nav.append(button('خروج', async () => { await bridge.logout(); currentUser = null; renderLogin(); }, 'nav-item logout'));
  const content = el('section', undefined, 'content');
  if (active === 'settings') renderSettings(content);
  else if (active === 'audit') renderAudit(content);
  else renderOverview(content);
  shell.append(nav, content); root.replaceChildren(shell);
}
function renderOverview(parent) {
  parent.append(el('p', 'SYSTEM ADMINISTRATION · PHASE 4', 'eyebrow'), el('h1', 'مرکز مدیریت IQDWS'));
  parent.append(el('p', 'مدیریت تنظیمات عمومی و مشاهده ردپای تغییرات مدیریتی.'));
  const cards = el('div', undefined, 'cards');
  cards.append(el('article', 'مدیریت تنظیمات سامانه', 'card'), el('article', 'پیکربندی هویت بصری', 'card'), el('article', 'گزارش تغییرات غیرقابل‌ویرایش', 'card'));
  parent.append(cards);
  parent.append(button('بازخوانی اطلاعات', loadConsole));
}
function renderSettings(parent) {
  parent.append(el('p', 'CONFIGURATION', 'eyebrow'), el('h1', 'تنظیمات سامانه'));
  const settingsForm = el('form', undefined, 'form wide');
  const values = Object.fromEntries(config.settings.map(item => [item.key, item]));
  const bannerLabel = el('label', 'پیام عمومی سامانه (حداکثر ۲۴۰ نویسه)');
  const banner = el('textarea'); banner.maxLength = 240; banner.value = values.maintenanceBanner.value || '';
  bannerLabel.append(banner);
  const emailLabel = el('label', 'ایمیل پشتیبانی');
  const email = el('input'); email.type = 'email'; email.maxLength = 254; email.value = values.supportEmail.value || '';
  emailLabel.append(email);
  const save = el('button', 'ذخیره تنظیمات'); save.type = 'submit';
  settingsForm.append(bannerLabel, emailLabel, save);
  settingsForm.addEventListener('submit', async event => {
    event.preventDefault(); save.disabled = true;
    const updates = [
      { key: 'maintenanceBanner', value: banner.value, expectedVersion: values.maintenanceBanner.version },
      { key: 'supportEmail', value: email.value, expectedVersion: values.supportEmail.version }
    ];
    for (const item of updates) {
      const result = await bridge.updateSetting(item);
      if (!result.ok) { save.disabled = false; return message(settingsForm, errorText(result.code), true); }
    }
    const refreshed = await bridge.getConfiguration();
    if (refreshed.ok) config = refreshed.data;
    save.disabled = false;
    message(settingsForm, 'تنظیمات ذخیره شد.');
  });
  parent.append(settingsForm);
  const themeForm = el('form', undefined, 'form wide theme-form');
  themeForm.append(el('h2', 'هویت بصری'));
  const brand = el('input'); brand.maxLength = 80; brand.required = true; brand.value = config.theme.brandName;
  const primary = el('input'); primary.type = 'color'; primary.value = config.theme.primaryColor;
  const accent = el('input'); accent.type = 'color'; accent.value = config.theme.accentColor;
  for (const [label, input] of [['نام برند', brand], ['رنگ اصلی', primary], ['رنگ تأکیدی', accent]]) {
    const wrapper = el('label', label); wrapper.append(input); themeForm.append(wrapper);
  }
  const themeSave = el('button', 'ذخیره هویت بصری'); themeSave.type = 'submit'; themeForm.append(themeSave);
  themeForm.addEventListener('submit', async event => {
    event.preventDefault(); themeSave.disabled = true;
    const result = await bridge.updateTheme({ brandName: brand.value, primaryColor: primary.value, accentColor: accent.value });
    themeSave.disabled = false;
    if (!result.ok) return message(themeForm, errorText(result.code), true);
    config.theme = result.data.theme;
    message(themeForm, 'هویت بصری ذخیره شد.');
  });
  parent.append(themeForm);
}
async function renderAudit(parent) {
  parent.append(el('p', 'AUDIT TRAIL', 'eyebrow'), el('h1', 'گزارش تغییرات مدیریتی'));
  const status = el('p', 'در حال دریافت رخدادها...');
  const list = el('div', undefined, 'audit-list');
  parent.append(status, list);
  const result = await bridge.getAudit({ limit: 50 });
  if (!result.ok) { status.textContent = errorText(result.code); return; }
  status.textContent = `${result.data.entries.length} رخداد اخیر`;
  for (const entry of result.data.entries) {
    const row = el('article', undefined, 'audit-row');
    row.append(el('strong', entry.action), el('span', `کاربر: ${entry.actor}`), el('span', `منبع: ${entry.resource}/${entry.resourceId || '-'}`), el('time', new Date(entry.createdAt).toLocaleString('fa-IR')));
    list.append(row);
  }
}
if (!bridge) renderLogin('پل امن کنسول در دسترس نیست.');
else bridge.restoreSession().then(async result => {
  if (!result.ok) return renderLogin(result.code === 'NO_SESSION' ? '' : errorText(result.code));
  currentUser = result.user;
  if (currentUser.passwordChangeRequired) renderPasswordChange();
  else await loadConsole();
}).catch(() => renderLogin('سرویس در دسترس نیست.'));
