'use strict';

const bridge = window.iqdwsAdmin;
const root = document.querySelector('main');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function showMessage(container, message, isError = false) {
  const node = element('p', message, isError ? 'auth-message error' : 'auth-message');
  node.setAttribute('role', 'status'); container.append(node);
}
function errorText(code) {
  return ({ INVALID_CREDENTIALS: 'ایمیل یا گذرواژه صحیح نیست.', ACCOUNT_TEMPORARILY_LOCKED: 'ورود این حساب موقتاً مسدود شده است.', RATE_LIMITED: 'تعداد تلاش‌ها بیش از حد مجاز است؛ بعداً دوباره تلاش کنید.', FORBIDDEN: 'این حساب نقش مدیر سیستم ندارد.', OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE: 'رمزنگاری امن سیستم‌عامل در دسترس نیست.', AUTH_UNAVAILABLE: 'سرویس احراز هویت در دسترس نیست.', SESSION_EXPIRED: 'نشست منقضی شده است؛ دوباره وارد شوید.' })[code] || 'ورود ناموفق بود. اطلاعات را بررسی کنید.';
}
function renderLogin(message) {
  const panel = element('section', undefined, 'panel auth-panel');
  panel.append(element('p', 'SYSTEM ADMINISTRATION · PHASE 2', 'eyebrow'));
  panel.append(element('h1', 'ورود به کنسول مدیریت'));
  panel.append(element('p', 'این کنسول فقط برای حساب‌های دارای نقش مدیر سیستم قابل استفاده است.'));
  const form = element('form', undefined, 'auth-form');
  const emailLabel = element('label', 'ایمیل مدیر سیستم');
  const email = element('input'); email.type = 'email'; email.name = 'email'; email.autocomplete = 'username'; email.required = true; email.maxLength = 254;
  const passwordLabel = element('label', 'گذرواژه');
  const password = element('input'); password.type = 'password'; password.name = 'password'; password.autocomplete = 'current-password'; password.required = true; password.maxLength = 128;
  const submit = element('button', 'ورود'); submit.type = 'submit';
  emailLabel.append(email); passwordLabel.append(password); form.append(emailLabel, passwordLabel, submit);
  if (message) showMessage(form, message, true);
  form.addEventListener('submit', async event => {
    event.preventDefault(); submit.disabled = true;
    try {
      const result = await bridge.login({ email: email.value.trim(), password: password.value });
      if (!result.ok) { renderLogin(errorText(result.code)); return; }
      renderDashboard(result.user);
    } catch { renderLogin('خطا در برقراری ارتباط با سرویس احراز هویت.'); }
  });
  panel.append(form); root.replaceChildren(panel); email.focus();
}
function renderDashboard(user) {
  if (user.role !== 'system_admin') { renderLogin(errorText('FORBIDDEN')); return; }
  const panel = element('section', undefined, 'panel auth-panel');
  panel.append(element('p', 'SYSTEM ADMINISTRATION · PHASE 2', 'eyebrow'));
  panel.append(element('h1', 'ورود مدیر سیستم موفق بود'));
  panel.append(element('p', `حساب: ${user.email}`));
  panel.append(element('p', 'احراز هویت و کنترل نقش در Backend انجام شده است. ابزارهای مدیریتی در فازهای بعدی اضافه می‌شوند.'));
  const logout = element('button', 'خروج از حساب');
  logout.addEventListener('click', async () => { logout.disabled = true; await bridge.logout(); renderLogin(); });
  panel.append(logout); root.replaceChildren(panel);
}
async function initialize() {
  try {
    const result = await bridge.restoreSession();
    if (result.ok) renderDashboard(result.user); else renderLogin(result.code === 'NO_SESSION' ? '' : errorText(result.code));
  } catch { renderLogin(''); }
}
if (!bridge) renderLogin('پل امن کنسول مدیریت در دسترس نیست.'); else initialize();
