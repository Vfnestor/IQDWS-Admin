'use strict';
(() => {
  const bridge = window.iqdwsAdmin;
  const el = (tag, value, cls) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (cls) node.className = cls;
    return node;
  };
  const button = (label, type = 'button') => {
    const node = el('button', label);
    node.type = type;
    return node;
  };
  function message(parent, text, bad = false) {
    parent.append(el('p', text, bad ? 'message error' : 'message'));
  }
  function scopeLabel(value) {
    return value === 'site' ? 'سایت' : value === 'organization' ? 'سازمان' : 'سراسری';
  }
  function roleOptions(select, roles, scopeType, selectedId) {
    select.replaceChildren();
    for (const role of roles.filter(item => (item.scopeTypes || []).includes(scopeType) && scopeType !== 'global')) {
      const option = el('option', role.name);
      option.value = role.id;
      option.selected = role.id === selectedId;
      select.append(option);
    }
    if (!select.options.length) {
      const option = el('option', 'نقشی برای این دامنه موجود نیست');
      option.value = '';
      select.append(option);
      select.disabled = true;
    } else select.disabled = false;
  }
  async function reload(parent) {
    await window.iqdwsAdminUsersRender(parent);
  }

  window.iqdwsAdminUsersRender = async function(parent) {
    parent.replaceChildren(
      el('p', 'IDENTITY & ACCESS CONTROL', 'eyebrow'),
      el('h1', 'مدیریت کاربران، نقش‌ها و دسترسی ماژول‌ها')
    );
    let u, r, m;
    try {
      [u, r, m] = await Promise.all([bridge.listUsers(), bridge.listRoles(), bridge.listModules()]);
    } catch {
      message(parent, 'ارتباط با سرویس مدیریت برقرار نشد.', true);
      return;
    }
    if (!u?.ok || !r?.ok || !m?.ok) {
      message(parent, 'دریافت اطلاعات ناموفق بود: ' + (u?.code || r?.code || m?.code || 'ADMIN_API_FAILED'), true);
      return;
    }
    const users = u.data.users || [];
    const roles = r.data.roles || [];
    const modules = m.data.modules || [];
    if (!users.length) {
      message(parent, 'کاربر عادی ثبت‌شده‌ای وجود ندارد.');
      return;
    }

    for (const user of users) {
      const card = el('section', undefined, 'panel user-access-card');
      card.append(
        el('h2', user.email),
        el('p', `وضعیت: ${user.status} · سازمان: ${user.organizationId || '—'} · سایت‌ها: ${(user.siteIds || []).join(', ') || '—'}`)
      );

      const assignments = user.roleAssignments || [];
      const activeAssignments = assignments.filter(item => item.status === 'active');
      const history = el('section', undefined, 'role-assignment-list');
      history.append(el('h3', `نقش‌های فعال (${activeAssignments.length})`));
      if (!activeAssignments.length) message(history, 'این کاربر انتساب نقش فعال ندارد.');
      for (const assignment of activeAssignments) {
        const row = el('article', undefined, 'panel role-assignment-card');
        const scopeType = assignment.scopeType;
        const scopeDescription = scopeType === 'site'
          ? `سایت ${assignment.siteId || '—'}`
          : `سازمان ${assignment.organizationId || user.organizationId || '—'}`;
        row.append(el('p', `${assignment.roleName || assignment.roleCode || assignment.roleId} · دامنه ${scopeLabel(scopeType)} · ${scopeDescription}`));

        const form = el('form', undefined, 'form wide');
        const select = el('select');
        roleOptions(select, roles, scopeType, assignment.roleId);
        const save = button('به‌روزرسانی نقش در همین دامنه', 'submit');
        form.append(el('label', 'نقش جدید'), select, save);
        form.addEventListener('submit', async event => {
          event.preventDefault();
          if (!select.value) return message(form, 'برای این دامنه نقش معتبری تعریف نشده است.', true);
          save.disabled = true;
          const result = await bridge.updateUserRole(user.id, {
            roleId: select.value,
            scopeType,
            siteId: scopeType === 'site' ? assignment.siteId : undefined
          });
          save.disabled = false;
          if (!result?.ok) return message(form, 'به‌روزرسانی نقش ناموفق: ' + (result?.code || 'ADMIN_API_FAILED'), true);
          await reload(parent);
        });
        row.append(form);
        history.append(row);
      }
      if (assignments.some(item => item.status === 'revoked')) {
        const old = el('details');
        old.append(el('summary', `تاریخچه انتساب‌های لغوشده (${assignments.filter(item => item.status === 'revoked').length})`));
        for (const item of assignments.filter(x => x.status === 'revoked')) {
          old.append(el('p', `${item.roleName || item.roleCode || item.roleId} · ${scopeLabel(item.scopeType)} · ${item.siteId || item.organizationId || '—'} · لغوشده`));
        }
        history.append(old);
      }
      card.append(history);

      const addForm = el('form', undefined, 'form wide');
      addForm.append(el('h3', 'افزودن یا جایگزینی نقش در یک دامنه'));
      const scope = el('select');
      for (const value of ['organization', 'site']) {
        const option = el('option', scopeLabel(value));
        option.value = value;
        scope.append(option);
      }
      const role = el('select');
      const site = el('input');
      site.placeholder = 'شناسه سایت (فقط برای دامنه سایت)';
      site.disabled = scope.value !== 'site';
      const refreshRoles = () => {
        roleOptions(role, roles, scope.value);
        site.disabled = scope.value !== 'site';
        site.required = scope.value === 'site';
      };
      scope.addEventListener('change', refreshRoles);
      refreshRoles();
      addForm.append(el('label', 'دامنه نقش'), scope, el('label', 'نقش'), role, el('label', 'شناسه سایت'), site);
      const add = button('ثبت نقش', 'submit');
      addForm.append(add);
      addForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!role.value) return message(addForm, 'نقش معتبر انتخاب نشده است.', true);
        if (scope.value === 'site' && !site.value.trim()) return message(addForm, 'شناسه سایت الزامی است.', true);
        add.disabled = true;
        const result = await bridge.updateUserRole(user.id, {
          roleId: role.value,
          scopeType: scope.value,
          siteId: scope.value === 'site' ? site.value.trim() : undefined
        });
        add.disabled = false;
        if (!result?.ok) return message(addForm, 'ثبت نقش ناموفق: ' + (result?.code || 'ADMIN_API_FAILED'), true);
        await reload(parent);
      });
      card.append(addForm);

      const access = el('form', undefined, 'form wide');
      access.append(el('h3', 'دسترسی مستقل به ماژول‌های نسخه دسکتاپ'));
      if (user.moduleAccess === null) {
        message(access, 'دسترسی فعلی از نقش‌های فعال محاسبه می‌شود. با ذخیره، دسترسی مستقل جایگزین آن خواهد شد.');
      } else {
        message(access, 'در حالت دسترسی مستقل، فقط ماژول‌های انتخاب‌شده مجاز هستند.');
      }
      const checks = [];
      for (const module of modules) {
        const label = el('label', module.label);
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = Array.isArray(user.moduleAccess) && user.moduleAccess.includes(module.code);
        label.prepend(check);
        access.append(label);
        checks.push([module.code, check]);
      }
      const saveAccess = button('ذخیره دسترسی ماژول‌ها', 'submit');
      access.append(saveAccess);
      access.addEventListener('submit', async event => {
        event.preventDefault();
        saveAccess.disabled = true;
        const moduleAccess = checks.filter(([, check]) => check.checked).map(([code]) => code);
        const result = await bridge.updateUserModules(user.id, { moduleAccess });
        saveAccess.disabled = false;
        if (!result?.ok) return message(access, 'ذخیره دسترسی ناموفق: ' + (result?.code || 'ADMIN_API_FAILED'), true);
        await reload(parent);
      });
      card.append(access);
      parent.append(card);
    }
  };
})();
