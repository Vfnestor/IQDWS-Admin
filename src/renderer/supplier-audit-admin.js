(() => {
'use strict';
const api=window.iqdwsAdmin;
const el=(t,v,c)=>{const n=document.createElement(t);if(v!==undefined)n.textContent=v;if(c)n.className=c;return n;};
const button=(t,fn)=>{const b=el('button',t);b.type='button';b.onclick=fn;return b;};
function mount(){
 const nav=document.querySelector('.sidebar'),content=document.querySelector('.content');
 if(!nav||!content||nav.querySelector('[data-supplier-audit-admin]'))return;
 const b=button('ممیزی تأمین‌کنندگان',()=>render(content));b.className='nav-item';b.dataset.supplierAuditAdmin='1';nav.insertBefore(b,nav.querySelector('.logout')||null);
}
async function render(parent){
 parent.replaceChildren(el('p','SUPPLIER QUALITY · PHASE 7','eyebrow'),el('h1','پایش ممیزی تأمین‌کنندگان'));
 const form=el('form',undefined,'form wide');const org=el('input');org.placeholder='شناسه سازمان';const site=el('input');site.placeholder='شناسه سایت (اختیاری برای مدیر سیستم)';const supplier=el('input');supplier.placeholder='شناسه تأمین‌کننده (اختیاری)';
 const submit=el('button','بارگذاری ممیزی‌ها');submit.type='submit';form.append(el('label','سازمان'),org,el('label','سایت'),site,el('label','تأمین‌کننده'),supplier,submit);parent.append(form);
 const status=el('p','شناسه سازمان یا سایت را وارد کنید.');const list=el('section',undefined,'panel');parent.append(status,list);
 form.onsubmit=async e=>{e.preventDefault();status.textContent='در حال دریافت...';list.replaceChildren();const r=await api.listSupplierAudits({organizationId:org.value.trim()||undefined,siteId:site.value.trim()||undefined,supplierId:supplier.value.trim()||undefined,limit:100});if(!r.ok){status.textContent='خطا: '+r.code;return;}status.textContent=`${r.data.items?.length||0} ممیزی`;for(const a of r.data.items||[]){const row=el('article',undefined,'audit-row');row.append(el('strong',`${a.number} · ${a.supplierId?.name||a.supplierId} · ${a.status}`),el('span',`سازمان: ${a.organizationId} · سایت: ${a.siteId} · نسخه ${a.version}`),el('time',new Date(a.plannedAt).toLocaleDateString('fa-IR')));row.append(button('مشاهده تاریخچه',async()=>{const h=await api.getSupplierAuditHistory(a._id,{limit:200});if(!h.ok)return alert(h.code);alert((h.data.items||[]).map(x=>`${x.eventType} | ${x.actorId?.email||''} | ${new Date(x.occurredAt).toLocaleString()}`).join('\n')||'بدون رخداد');}));list.append(row);}}
}
const observer=new MutationObserver(mount);
observer.observe(document.documentElement,{childList:true,subtree:true});
mount();
})();
