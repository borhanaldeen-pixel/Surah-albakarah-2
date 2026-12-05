/* الرئيسية: الإنجاز، التقويم، الأهداف، العلامات، الملاحظات، العائلة، النسخ الاحتياطي */
(async () => {
  const { $, AR, el, btn, sheet, closeSheet, toast, json, applyTheme } = App;
  await Store.init(); applyTheme(); App.watchReminder();
  const D = Store.data, S = Store.settings, main = $('#main');
  let Q;
  try { Q = await json('data/baqarah.json'); } catch { main.textContent = 'شغّل التطبيق من خادم ويب (انظر README).'; return; }
  let month = new Date(); month.setDate(1);
  const link = (href, t, cls = 'btn') => el('a', { href, class: cls }, t);
  const card = (t, ...k) => el('section', { class: 'block' }, el('h2', {}, t), ...k);
  const stat = (v, t) => el('div', { class: 'stat' }, el('b', {}, v), el('span', {}, t));
  const aText = n => Q.ayahs[n - 1].t;

  function today() {
    const read = Object.keys(D.read).length, done = Q.pages.filter(p => { for (let n = p.from; n <= p.to; n++) if (!D.read[n]) return false; return true; });
    const td = (D.log[Store.dayKey()] || []).length, streak = Store.streak();
    const msg = read === 286 ? 'أتممت السورة، تقبّل الله منك.' : S.goal && td >= S.goal ? 'بلغت وِرد اليوم. أحسن الله إليك.' : td ? 'بداية طيبة اليوم، وقليلٌ دائم خير.' : 'آيات قليلة بتأنٍّ بداية حسنة.';
    return [
      card('إنجازي',
        el('p', { class: 'calm' }, msg),
        el('div', { class: 'meter big' }, el('i', { style: `width:${read / 2.86}%` })),
        el('div', { class: 'stats' }, stat(AR(Math.floor(read / 2.86)) + '٪', 'من السورة'), stat(AR(read), 'آية مقروءة'), stat(AR(done.length), 'صفحات مكتملة'), stat(AR(streak), 'أيام متتالية'), stat(AR(td) + (S.goal ? ' / ' + AR(S.goal) : ''), 'آيات اليوم'), stat(AR(D.khatmat.length), 'ختمات للسورة')),
        el('div', { class: 'row' }, link(`reader.html?a=${D.last}`, `العودة إلى الآية ${AR(D.last)}`, 'btn primary'), link('reader.html?a=1', 'من البداية'),
          read === 286 && btn('بدء ختمة جديدة', () => { Store.newCycle(); render(); })),
        D.khatmat.length ? el('p', { class: 'src' }, 'تواريخ الإتمام: ' + D.khatmat.join('، ')) : null),
      card('عشر خطوات', el('div', { class: 'steps' }, ...Q.pages.map(p => {
        let c = 0; for (let n = p.from; n <= p.to; n++) if (D.read[n]) c++;
        const pc = c / (p.to - p.from + 1);
        return el('a', { href: `reader.html?page=${p.page}`, class: 'step' + (pc === 1 ? ' done' : '') },
          el('b', {}, AR(p.page)), el('small', {}, `${AR(p.from)}–${AR(p.to)}`), el('div', { class: 'meter' }, el('i', { style: `width:${pc * 100}%` })));
      })))];
  }
  function calendar() {
    const y = month.getFullYear(), m = month.getMonth(), days = new Date(y, m + 1, 0).getDate();
    const cells = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'].map(d => el('small', {}, d));
    for (let i = 0; i < new Date(y, m, 1).getDay(); i++) cells.push(el('span', {}));
    for (let d = 1; d <= days; d++) {
      const c = (D.log[Store.dayKey(new Date(y, m, d))] || []).length;
      cells.push(el('span', { class: 'day' + (c ? ' on' : '') + (S.goal && c >= S.goal ? ' goal' : ''), title: `${c} آية` }, AR(d)));
    }
    const mv = k => { month.setMonth(m + k); render(); };
    return card('تقويم الإنجاز', el('div', { class: 'row between' }, btn('‹ السابق', () => mv(-1)), el('b', {}, month.toLocaleDateString('ar', { month: 'long', year: 'numeric', calendar: 'gregory' })), btn('التالي ›', () => mv(1))),
      el('div', { class: 'cal' }, ...cells));
  }
  function history() {
    const rows = Object.keys(D.log).sort().reverse().slice(0, 60);
    return card('سجل القراءة اليومي', rows.length ? el('ul', { class: 'log' }, ...rows.map(k => el('li', {}, el('span', {}, k), el('b', {}, `${AR(D.log[k].length)} آية`)))) : el('p', {}, 'لم يُسجَّل شيء بعد.'));
  }
  function goals() {
    const ics = () => {
      if (!S.remind) return toast('اختر وقت التذكير أولاً');
      const d = Store.dayKey().replace(/-/g, ''), t = S.remind.replace(':', '') + '00';
      App.download('baqarah-reminder.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//baqarah//AR', 'BEGIN:VEVENT', 'UID:baqarah-daily@local', `DTSTAMP:${d}T000000Z`, `DTSTART:${d}T${t}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY', 'SUMMARY:وِرد سورة البقرة', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:وِرد سورة البقرة', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'), 'text/calendar');
    };
    return card('الهدف والتذكير (اختياريان)',
      el('label', { class: 'field' }, el('span', {}, 'هدف يومي (عدد الآيات، ٠ = دون هدف)'), el('input', { type: 'number', min: 0, max: 286, value: S.goal, onchange: e => { S.goal = Math.min(286, Math.max(0, +e.target.value || 0)); Store.saveSettings(); render(); } })),
      el('label', { class: 'field' }, el('span', {}, 'وقت التذكير'), el('input', { type: 'time', value: S.remind, onchange: async e => { S.remind = e.target.value; Store.saveSettings(); if (S.remind) await window.Notification?.requestPermission?.(); } })),
      el('div', { class: 'row' }, btn('إضافة تذكير يومي إلى تقويم الهاتف', ics, 'btn primary')),
      el('p', { class: 'src' }, 'تنبيه التطبيق يعمل وهو مفتوح فقط. للتذكير والتطبيق مغلق أضفه إلى تقويم الهاتف.'));
  }
  function ayahList(title, ids, extra, remove, empty) {
    return card(title, ids.length ? el('ul', { class: 'entries' }, ...ids.map(n => el('li', {},
      el('a', { href: `reader.html?a=${n}` }, el('b', {}, `الآية ${AR(n)}`), el('span', { class: 'quote' }, aText(n))),
      extra?.(n), btn('حذف', () => { if (confirm('حذف؟')) { remove(n); Store.save(); render(); } }, 'btn small')))) : el('p', {}, empty));
  }
  function family() {
    const name = el('input', { type: 'text', maxlength: 30, placeholder: 'اسم فرد من الأسرة', 'aria-label': 'اسم' });
    return card('الوضع العائلي', el('p', {}, 'لكل فرد تقدمه وعلاماته وملاحظاته على هذا الجهاز، دون حساب.'),
      el('ul', { class: 'log' }, ...Store.profiles().map(p => el('li', {}, el('span', {}, p.name + (p.id === Store.pid() ? ' ✓' : '')),
        el('span', { class: 'row' }, btn('اختيار', () => Store.switchProfile(p.id), 'btn small'),
          Store.profiles().length > 1 && btn('حذف', async () => { if (confirm(`حذف ملف «${p.name}» وكل بياناته؟`)) { await Store.removeProfile(p.id); location.reload(); } }, 'btn small'))))),
      el('div', { class: 'row' }, name, btn('إضافة', () => { const v = name.value.trim(); if (v) Store.switchProfile(Store.addProfile(v)); }, 'btn primary')));
  }
  function backup() {
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => {
      try { await Store.importAll(JSON.parse(await e.target.files[0].text())); toast('تم الاستيراد'); setTimeout(() => location.reload(), 700); }
      catch { toast('الملف غير صالح'); }
    } });
    return card('النسخ الاحتياطي', el('p', {}, 'يشمل التقدم والإشارات والملاحظات لكل أفراد الأسرة. الاستيراد يستبدل بيانات الملفات المتطابقة.'),
      el('div', { class: 'row' }, btn('تصدير', async () => App.download(`baqarah-${Store.dayKey()}.json`, JSON.stringify(await Store.exportAll()), 'application/json'), 'btn primary'), btn('استيراد', () => file.click()), file));
  }
  const TABS = {
    home: ['الرئيسية', () => today()],
    stats: ['إحصائياتي', () => [calendar(), goals(), history()]],
    marks: ['العلامات', () => [ayahList('سجل العلامات', Object.keys(D.marks).map(Number).sort((a, b) => a - b), null, n => delete D.marks[n], 'اضغط مطولاً على أي آية لإضافة إشارة مرجعية.')]],
    notes: ['الملاحظات', () => [ayahList('سجل الملاحظات', Object.keys(D.notes).map(Number).sort((a, b) => a - b), n => el('p', { class: 'note' }, D.notes[n].text), n => delete D.notes[n], 'لا توجد ملاحظات بعد.')]],
    more: ['المزيد', () => [family(), backup(), card('التطبيق', el('div', { class: 'row' }, btn('تثبيت على الهاتف', App.install, 'btn primary')),
      el('p', { class: 'src' }, 'النص والخط: مجمع الملك فهد لطباعة المصحف الشريف (الإصدار ١٨) برواية حفص عن عاصم.'))]]
  };
  function render() {
    const t = TABS[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
    main.textContent = ''; main.append(...TABS[t][1]());
    $('#tabs').textContent = '';
    $('#tabs').append(...Object.entries(TABS).map(([k, v]) => el('a', { href: '#' + k, class: k === t ? 'sel' : '' }, v[0])));
    $('#who').textContent = Store.profiles().find(p => p.id === Store.pid()).name;
  }
  addEventListener('hashchange', () => { render(); main.scrollTop = 0; });
  render();
})();
