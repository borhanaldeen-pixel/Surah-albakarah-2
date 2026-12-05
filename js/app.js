/* أدوات مشتركة بين الصفحتين */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'class') e.className = v;
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kids.flat().filter(x => x != null && x !== false));
    return e;
  }
  const btn = (label, onclick, cls = 'btn') => el('button', { type: 'button', class: cls, onclick }, label);
  function sheet(title, ...body) {
    closeSheet();
    const d = el('dialog', { class: 'sheet', 'aria-label': title },
      el('header', {}, el('h2', {}, title), btn('✕', () => closeSheet(), 'x')), el('div', { class: 'body' }, ...body));
    d.addEventListener('click', e => e.target === d && closeSheet());
    d.addEventListener('close', () => d.remove());
    document.body.append(d); d.showModal();
    return d;
  }
  const closeSheet = () => document.querySelectorAll('dialog.sheet').forEach(d => { d.close(); d.remove(); });
  let tt;
  function toast(msg) {
    let t = $('#toast'); if (!t) document.body.append(t = el('div', { id: 'toast', role: 'status' }));
    (document.querySelector('dialog[open]') || document.body).append(t);
    t.textContent = msg; t.className = 'on'; clearTimeout(tt); tt = setTimeout(() => t.className = '', 2600);
  }
  let cache = {};
  const json = url => cache[url] ||= fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete cache[url]; throw e; });

  function applyTheme() {
    const s = Store.settings, r = document.documentElement.style;
    document.documentElement.dataset.theme = s.theme;
    r.setProperty('--fs', (s.font * s.zoom / 100) + 'px');
    r.setProperty('--lh', s.line); r.setProperty('--ws', s.word + 'em');
    r.setProperty('--tw', s.width + '%'); r.setProperty('--orn', s.orn / 100);
    r.setProperty('--dim', (100 - s.bright) / 100);
    r.setProperty('--hl', s.hl);
    if (s.ink) r.setProperty('--ink-user', s.ink); else r.removeProperty('--ink-user');
  }

  /* التذكير: إشعار ما دام التطبيق مفتوحاً (المتصفح لا يضمن الإشعار والتطبيق مغلق دون خادم) */
  function watchReminder() {
    setInterval(() => {
      const t = Store.settings.remind; if (!t) return;
      const now = new Date(), key = Store.dayKey();
      if (now.toTimeString().slice(0, 5) !== t || Store.LS.get('reminded') === key || Store.data.log[key]) return;
      Store.LS.set('reminded', key);
      const body = 'حان وقت وِردك من سورة البقرة';
      if (window.Notification?.permission === 'granted')
        navigator.serviceWorker?.ready.then(r => r.showNotification('سورة البقرة', { body, icon: 'images/icon-192.png' }));
      toast(body);
    }, 20000);
  }
  function download(name, text, type) {
    const a = el('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('service-worker.js').catch(() => {});
  let installEvt = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
  async function install() {
    if (installEvt) { installEvt.prompt(); installEvt = null; }
    else toast('من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية» (في آيفون: زر المشاركة)');
  }
  window.App = { $, AR, el, btn, sheet, closeSheet, toast, json, applyTheme, watchReminder, download, install };
})();
