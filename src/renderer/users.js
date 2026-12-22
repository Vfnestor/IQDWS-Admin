'use strict';
(() => {
  const bridge=window.iqdwsAdmin;
  const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;if(cls)n.className=cls;return n;};
  const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.addEventListener('click',fn);return b;};
  function msg(parent,text,bad=false){parent.append(el('p',text,bad?'message error':'message'));}
  window.iqdwsAdminUsersRender=async function(parent){
    parent.append(el('p','IDENTITY & ACCESS CONTROL','eyebrow'),el('h1','مدیریت کاربران، نقش‌ها و دسترسی ماژول‌ها'));
    const [u,r,m]=await Promise.all([bridge.listUsers(),bridge.listRoles(),bridge.listModules()]);
    if(!u.ok||!r.ok||!m.ok){msg(parent,'دریافت اطلاعات ناموفق بود: '+(u.code||r.code||m.code),true);return;}
    const users=u.data.users||[],roles=r.data.roles||[],modules=m.data.modules||[];
    if(!users.length){msg(parent,'کاربر عادی ثبت‌شده‌ای وجود ندارد.');return;}
    for(const user of users){
      const card=el('section',undefined,'panel user-access-card');
      card.append(el('h2',user.email),el('p',`وضعیت: ${user.status} · سازمان: ${user.organizationId||'—'} · سایت‌ها: ${(user.siteIds||[]).join(', ')||'—'}`));
      const roleForm=el('form',undefined,'form wide');roleForm.append(el('h3','تعیین نقش'));
      const roleSelect=el('select');roleSelect.required=true;
      for(const role of roles){const o=el('option',role.name);o.value=role.id;roleSelect.append(o);}
      const scope=el('select');
      const fillScopes=()=>{const selected=roles.find(x=>x.id===roleSelect.value);scope.replaceChildren();for(const v of (selected?.scopeTypes||[]).filter(x=>x!=='global')){const o=el('option',v==='organization'?'سطح سازمان':'سطح سایت');o.value=v;scope.append(o);}site.disabled=scope.value!=='site';site.required=scope.value==='site';};
      const site=el('input');site.placeholder='شناسه سایت (برای نقش سطح سایت)';
      roleSelect.addEventListener('change',fillScopes);scope.addEventListener('change',()=>{site.disabled=scope.value!=='site';site.required=scope.value==='site';site.required=scope.value==='site';});
      const current=user.roleAssignments?.find(x=>x.status==='active');
      if(current){roleSelect.value=current.roleId;site.value=current.siteId||'';}fillScopes();if(current)scope.value=current.scopeType;site.disabled=scope.value!=='site';site.required=scope.value==='site';
      roleForm.append(el('label','نقش'),roleSelect,el('label','دامنه نقش'),scope,el('label','شناسه سایت'),site);
      const saveRole=el('button','ذخیره نقش');saveRole.type='submit';roleForm.append(saveRole);
      roleForm.addEventListener('submit',async e=>{e.preventDefault();saveRole.disabled=true;const x=await bridge.updateUserRole(user.id,{roleId:roleSelect.value,scopeType:scope.value,siteId:scope.value==='site'?site.value.trim():undefined});saveRole.disabled=false;if(!x.ok)return msg(roleForm,'ثبت نقش ناموفق: '+x.code,true);msg(roleForm,'نقش کاربر جایگزین و ثبت شد.');});
      card.append(roleForm);
      const access=el('form',undefined,'form wide');access.append(el('h3','دسترسی مستقل به ماژول‌های نسخه دسکتاپ'));
      if(user.moduleAccess===null)msg(access,'وضعیت فعلی: دسترسی ماژول‌ها از نقش‌های فعال محاسبه می‌شود؛ با ذخیره انتخاب زیر، فهرست مستقل جایگزین آن می‌شود.');
      else msg(access,'دسترسی مستقل فعال است؛ فقط ماژول‌های انتخاب‌شده مجاز هستند.');
      const checks=[];
      for(const mod of modules){const label=el('label',mod.label);const check=el('input');check.type='checkbox';check.checked=Array.isArray(user.moduleAccess)&&user.moduleAccess.includes(mod.code);label.prepend(check);access.append(label);checks.push([mod.code,check]);}
      const saveAccess=el('button','ذخیره دسترسی ماژول‌ها');saveAccess.type='submit';access.append(saveAccess);
      access.addEventListener('submit',async e=>{e.preventDefault();saveAccess.disabled=true;const moduleAccess=checks.filter(([,c])=>c.checked).map(([code])=>code);const x=await bridge.updateUserModules(user.id,{moduleAccess});saveAccess.disabled=false;if(!x.ok)return msg(access,'ذخیره دسترسی ناموفق: '+x.code,true);msg(access,'دسترسی ماژول‌ها ذخیره شد؛ در نشست بعدی یا پس از ورود مجدد اعمال می‌شود.');});
      card.append(access);parent.append(card);
    }
  };
})();
