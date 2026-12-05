/* القارئ: عرض المصحف، التنقل، التمرير، قائمة الآية، الإعدادات */
(async () => {
  const { $, AR, el, btn, sheet, closeSheet, toast, json, applyTheme } = App;
  await Store.init(); applyTheme(); App.watchReminder();
  const S = Store.settings, D = Store.data;
  const scroller = $('#scroller'), book = $('#book');
  let Q;
  try { Q = await json('data/baqarah.json'); }
  catch { book.textContent = 'تعذر تحميل ملف القرآن. شغّل التطبيق من خادم ويب (انظر README) لا بفتح الملف مباشرة.'; return; }
  const pageOf = n => Q.pages.find(p => n >= p.from && n <= p.to).page;
  const ayahEls = [];
  let curPage = 1, curAyah = D.last || 1;

  /* ───── العرض: النص كما هو في ملف البيانات، لا يُضاف إليه ولا يُحذف منه ───── */
  const bare = w => w.replace(/[^ء-يٱ]/g, '');
  const isAllah = w => /^[وفبتأ]{0,2}(ٱ?لله|لله)(م)?$/.test(bare(w));
  const WAQF = /[ۖ-ۜ]/;
  function renderAyah(a) {
    const span = el('span', { class: 'ayah', 'data-n': a.n });
    const cut = a.t.lastIndexOf(' '), body = a.t.slice(0, cut), num = a.t.slice(cut + 1);
    const tokens = body.split(/([  ])/);
    let wi = 0, afterWaqf = false, lastWord = null;
    for (const tk of tokens) {
      if (tk === ' ' || tk === ' ') { span.append(tk); continue; }
      if (tk === '۞') { span.append(el('span', { class: 'hizb' }, tk)); continue; }
      const w = el('span', { class: 'w', 'data-i': wi++ }, tk);
      if (isAllah(tk)) w.classList.add('c-allah');
      if (afterWaqf) w.classList.add('c-waqf');
      afterWaqf = WAQF.test(tk);
      span.append(w); lastWord = w;
    }
    lastWord.classList.add('c-waqf', 'c-end');
    const end = el('span', { class: 'end' });
    end.append(lastWord, ' ', el('span', { class: 'num', role: 'button', tabindex: 0, 'aria-label': 'خيارات الآية ' + a.n }, num));
    span.append(end);
    return span;
  }
  function banner() {
    return el('div', { class: 'banner' }, el('img', { src: 'images/banner.svg', alt: '' }),
      el('span', { class: 'b-r' }, 'ترتيبها', el('b', {}, '٢')), el('span', { class: 'b-c' }, 'البقرة'),
      el('span', { class: 'b-l' }, 'آياتها', el('b', {}, '٢٨٦')));
  }
  for (const p of Q.pages) {
    const sec = el('section', { class: 'page', id: 'page' + p.page, 'data-page': p.page });
    sec.append(el('div', { class: 'divider' }, el('span', {}, 'سورة البقرة'), el('span', { class: 'd-p' }, `صفحة ${AR(p.page)} من ١٠`),
      el('small', {}, `الآيات ${AR(p.from)} – ${AR(p.to)}`)));
    if (p.page === 1) sec.append(banner(), el('p', { class: 'basmala' }, Q.basmala));
    const text = el('div', { class: 'text' });
    for (let n = p.from; n <= p.to; n++) { const e = renderAyah(Q.ayahs[n - 1]); ayahEls[n] = e; text.append(e, ' '); }
    sec.append(text, el('div', { class: 'page-end' },
      el('div', { class: 'meter' }, el('i', {})), el('small', {}),
      btn('أتممت هذه الصفحة', () => finishPage(p), 'btn primary')));
    book.append(sec);
  }

  function decorate() {
    for (let n = 1; n <= 286; n++) {
      ayahEls[n].classList.toggle('marked', !!D.marks[n]);
      ayahEls[n].classList.toggle('noted', !!D.notes[n]);
      ayahEls[n].classList.toggle('read', !!D.read[n]);
    }
    for (const p of Q.pages) {
      let c = 0; for (let n = p.from; n <= p.to; n++) if (D.read[n]) c++;
      const f = $(`#page${p.page} .page-end`);
      f.querySelector('i').style.width = 100 * c / (p.to - p.from + 1) + '%';
      f.querySelector('small').textContent = `قرأت ${AR(c)} من ${AR(p.to - p.from + 1)} آية في هذه الصفحة`;
    }
    updateBars();
  }
  function updateBars() {
    const p = Q.pages[curPage - 1];
    $('#pageBtn').textContent = `${AR(curPage)} / ١٠`;
    $('#botPage').textContent = `صفحة ${AR(curPage)} من ١٠`;
    $('#botRange').textContent = `الآيات ${AR(p.from)}–${AR(p.to)} · أنجزت ${AR(Math.floor(Object.keys(D.read).length / 2.86))}٪`;
    $('#side').textContent = `الجزء ${AR(Q.ayahs[curAyah - 1].juz)} · الآية ${AR(curAyah)}`;
    $('#prev').disabled = curPage === 1; $('#next').disabled = curPage === 10;
  }
  function progressDot() {
    const max = scroller.scrollHeight - scroller.clientHeight;
    $('#dot').style.top = (max > 0 ? 100 * scroller.scrollTop / max : 0) + '%';
  }

  /* ───── التنقل ───── */
  function showPage(n, dir) {
    curPage = n;
    for (const s of book.children) s.classList.toggle('current', +s.dataset.page === n);
    if (dir && S.mode === 'pages') {
      const s = $('#page' + n); s.classList.remove('turn-next', 'turn-prev'); void s.offsetWidth; s.classList.add('turn-' + dir);
    }
  }
  function goAyah(n, flash = true) {
    n = Math.min(286, Math.max(1, n | 0)); curAyah = n;
    showPage(pageOf(n));
    const e = ayahEls[n], first = e.getClientRects()[0] || e.getBoundingClientRect();
    if (n === Q.pages[curPage - 1].from) scrollToPageTop(curPage);
    else scroller.scrollTop += first.top - scroller.getBoundingClientRect().top - 24;
    if (flash) { e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1800); }
    Store.setLast(n); updateBars(); progressDot();
  }
  function scrollToPageTop(p) { scroller.scrollTop = S.mode === 'pages' ? 0 : $('#page' + p).offsetTop; }
  function goPage(p) {
    if (p < 1 || p > 10) return;
    const dir = p > curPage ? 'next' : 'prev';
    showPage(p, dir); scrollToPageTop(p);
    curAyah = Q.pages[p - 1].from; Store.setLast(curAyah); updateBars(); progressDot();
  }
  function trackPosition() {
    const top = scroller.getBoundingClientRect().top + 30;
    const range = S.mode === 'pages' ? Q.pages[curPage - 1] : { from: 1, to: 286 };
    let lo = range.from, hi = range.to;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ayahEls[m].getBoundingClientRect().bottom > top) hi = m; else lo = m + 1; }
    curAyah = lo; curPage = pageOf(lo); Store.setLast(lo); updateBars();
  }
  let st = 0;
  scroller.addEventListener('scroll', () => { progressDot(); if (!st) st = setTimeout(() => { st = 0; trackPosition(); }, 250); }, { passive: true });

  /* تحديد المقروء تلقائياً: بقاء الآية ظاهرة مدة تتناسب مع طولها */
  const seen = new Map();
  setInterval(() => {
    if (!S.autoMark || document.hidden || document.querySelector('dialog[open]')) return;
    const box = scroller.getBoundingClientRect(); let changed = false;
    const p = Q.pages[curPage - 1];
    for (let n = Math.max(1, curAyah - 1); n <= Math.min(286, curAyah + 12); n++) {
      if (D.read[n] && D.log[Store.dayKey()]?.includes(n)) continue;
      if (S.mode === 'pages' && (n < p.from || n > p.to)) continue;
      const r = ayahEls[n].getBoundingClientRect();
      if (r.bottom > box.bottom + 2 || r.bottom < box.top) continue;
      const t = (seen.get(n) || 0) + 0.5; seen.set(n, t);
      if (t >= Math.max(2, ayahEls[n].querySelectorAll('.w').length * 0.35)) { Store.markRead(n); changed = true; }
    }
    if (changed) decorate();
  }, 500);

  function finishPage(p) {
    for (let n = p.from; n <= p.to; n++) Store.markRead(n);
    decorate(); stopAuto();
    const all = Object.keys(D.read).length === 286;
    sheet(all ? 'أتممت سورة البقرة' : 'استراحة هادئة',
      el('p', { class: 'calm' }, all ? 'الحمد لله الذي تتم بنعمته الصالحات. تقبّل الله منك.' :
        `أتممت الصفحة ${AR(p.page)} من ١٠، تقبّل الله منك. واصل إن وجدت نشاطاً، أو خذ استراحة وموضعك محفوظ.`),
      el('div', { class: 'row' },
        p.page < 10 && btn('أواصل القراءة', () => { closeSheet(); goPage(p.page + 1); }, 'btn primary'),
        btn('آخذ استراحة', () => { closeSheet(); location.href = 'home.html'; })));
  }

  /* السحب بين الصفحات (كالمصحف العربي: السحب نحو اليمين = التالي) */
  let tx = 0, ty = 0;
  scroller.addEventListener('touchstart', e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  scroller.addEventListener('touchend', e => {
    if (S.mode !== 'pages' || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) goPage(curPage + (dx > 0 ? 1 : -1));
  }, { passive: true });
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') goPage(curPage + 1);
    if (e.key === 'ArrowRight') goPage(curPage - 1);
    if (e.key === 'Escape') setFocus(false);
    if (e.key === 'Enter' && e.target.classList.contains('num')) ayahMenu(+e.target.closest('.ayah').dataset.n);
  });

  /* ───── التمرير التلقائي والقراءة القصيرة ───── */
  const auto = { on: false, paused: false, raf: 0, acc: 0, prev: 0, until: 0, rate: 0, wake: null };
  function tick(t) {
    if (!auto.on) return;
    const dt = auto.prev ? Math.min(0.1, (t - auto.prev) / 1000) : 0; auto.prev = t;
    if (!auto.paused && !document.querySelector('dialog[open]')) {
      auto.acc += dt * (auto.rate || S.speed);
      if (auto.acc >= 1) { const s = Math.floor(auto.acc); scroller.scrollTop += s; auto.acc -= s; }
      if (auto.until) {
        auto.until -= dt;
        const left = Math.max(0, Math.ceil(auto.until));
        $('#timer').textContent = `${AR(Math.floor(left / 60))}:${AR(String(left % 60).padStart(2, '0'))}`;
        if (auto.until <= 0) { stopAuto(); return sheet('انتهى وقت قراءتك', el('p', { class: 'calm' }, 'بارك الله لك في وقتك. موضعك محفوظ.')); }
      }
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
        if (S.mode === 'pages' && curPage < 10) goPage(curPage + 1); else return stopAuto();
      }
    }
    auto.raf = requestAnimationFrame(tick);
  }
  async function startAuto(minutes) {
    stopAuto();
    Object.assign(auto, { on: true, paused: false, prev: 0, acc: 0, until: (minutes || 0) * 60, rate: 0 });
    if (minutes) auto.rate = naturalRate();
    $('#autoBar').hidden = false; $('#timer').textContent = ''; syncAuto();
    auto.raf = requestAnimationFrame(tick);
    try { auto.wake = await navigator.wakeLock?.request('screen'); } catch {}
  }
  /* سرعة مناسبة: نحو ٧٠ كلمة في الدقيقة محسوبة على ارتفاع الصفحة الفعلي */
  function naturalRate() {
    const sec = $('#page' + curPage), words = sec.querySelectorAll('.w').length;
    return Math.round(sec.querySelector('.text').offsetHeight / (words / 70 * 60));
  }
  function stopAuto() { auto.on = false; cancelAnimationFrame(auto.raf); auto.wake?.release?.().catch(() => {}); auto.wake = null; $('#autoBar').hidden = true; }
  function syncAuto() { $('#autoPause').textContent = auto.paused ? 'استئناف' : 'إيقاف مؤقت'; $('#speed').value = auto.rate || S.speed; }
  $('#autoPause').onclick = () => { auto.paused = !auto.paused; syncAuto(); };
  $('#autoStop').onclick = stopAuto;
  $('#speed').oninput = e => { const v = +e.target.value; if (auto.rate) auto.rate = v; else { S.speed = v; Store.saveSettings(); } };

  /* ───── التركيز وملء الشاشة ───── */
  function setFocus(on) { const n = curAyah; document.body.classList.toggle('focus', on); $('#exitFocus').hidden = !on; requestAnimationFrame(() => goAyah(n, false)); }
  $('#exitFocus').onclick = () => { setFocus(false); if (document.fullscreenElement) document.exitFullscreen(); };
  async function fullscreen() {
    setFocus(true);
    try { await document.documentElement.requestFullscreen(); }
    catch { toast('ملء الشاشة غير مدعوم هنا، فُعّل وضع التركيز'); }
  }

  /* ───── قائمة الآية ───── */
  const cite = n => `﴿${Q.ayahs[n - 1].t.slice(0, Q.ayahs[n - 1].t.lastIndexOf(' '))}﴾ [سورة البقرة: ${AR(n)}]`;
  async function copy(n) {
    try { await navigator.clipboard.writeText(cite(n)); toast('نُسخت الآية'); }
    catch { sheet('انسخ الآية', el('textarea', { rows: 6, readonly: true }, cite(n))); }
  }
  async function share(n) {
    if (navigator.share) { try { await navigator.share({ text: cite(n) }); } catch {} } else copy(n);
  }
  async function tafsir(n, key = S.tafsir) {
    const names = { muyassar: 'التفسير الميسر — مجمع الملك فهد', saadi: 'تيسير الكريم الرحمن — السعدي' };
    const out = el('div', { class: 'tafsir' }, 'جارٍ التحميل…');
    sheet(`تفسير الآية ${AR(n)}`,
      el('div', { class: 'row' }, ...Object.keys(names).map(k => btn(k === 'saadi' ? 'السعدي' : 'الميسر', () => { S.tafsir = k; Store.saveSettings(); tafsir(n, k); }, 'btn' + (k === key ? ' primary' : '')))),
      el('p', { class: 'quote' }, Q.ayahs[n - 1].t), out, el('p', { class: 'src' }, 'المصدر: ' + names[key] + ' (نسخة Quranic Universal Library عبر tafsir_api)'));
    try {
      const t = await json(`data/tafsir-${key}.json`);
      out.textContent = t[n] || 'لا يوجد في هذه النسخة نص مستقل لهذه الآية (قد يكون مدرجاً مع آية مجاورة). راجع التفسير الميسر.';
    } catch { out.textContent = 'تعذر تحميل التفسير.'; }
  }
  const ext = (href, label) => el('a', { class: 'btn primary', href, target: '_blank', rel: 'noopener' }, label);
  function meanings(n) {
    sheet(`معاني كلمات الآية ${AR(n)}`,
      el('p', {}, 'معاني الكلمات من كتاب «السراج في بيان غريب القرآن» للخضيري، وتُفتح من الموسوعة القرآنية (تحتاج إلى إنترنت).'),
      ext(`https://quranpedia.net/ayahs/2/${n}/1/2013`, 'فتح معاني هذه الآية'));
  }
  function asbab(n) {
    sheet(`سبب نزول الآية ${AR(n)}`,
      el('p', {}, 'لا يعرض التطبيق أسباب نزول من عنده. ارجع إلى «المحرر في أسباب نزول القرآن من خلال الكتب التسعة» لخالد المزيني (يحتاج إلى إنترنت). وليس لكل آية سبب نزول.'),
      ext('https://quranpedia.net/surah/3/2/book/460', 'فتح الكتاب على سورة البقرة'));
  }
  function note(n, title = 'ملاحظتي') {
    const ta = el('textarea', { rows: 6, 'aria-label': title, placeholder: 'اكتب ما تدبرته أو ما تريد تذكره…' }, D.notes[n]?.text || '');
    sheet(`${title} — الآية ${AR(n)}`, el('p', { class: 'quote' }, Q.ayahs[n - 1].t), ta,
      el('div', { class: 'row' }, btn('حفظ', () => {
        const v = ta.value.trim(); if (v) D.notes[n] = { text: v, at: Date.now() }; else delete D.notes[n];
        Store.save(); decorate(); closeSheet(); toast('حُفظت');
      }, 'btn primary')));
  }
  function tadabbur(n) {
    sheet(`تدبر الآية ${AR(n)}`, el('p', { class: 'quote' }, Q.ayahs[n - 1].t),
      el('p', {}, 'اقرأ كلام أهل العلم أولاً، ثم دوّن تأملك الخاص.'),
      el('div', { class: 'row' }, btn('فوائد السعدي', () => tafsir(n, 'saadi'), 'btn primary'), btn('كتابة تأملي', () => note(n, 'تأملي'))));
  }
  function ayahMenu(n) {
    const item = (t, f) => btn(t, () => { closeSheet(); f(); }, 'item');
    sheet(`الآية ${AR(n)}`, el('div', { class: 'grid' },
      item('تفسير الآية', () => tafsir(n)), item('معاني الكلمات', () => meanings(n)),
      item('التدبر', () => tadabbur(n)), item('سبب النزول', () => asbab(n)),
      item('نسخ الآية', () => copy(n)), item('مشاركة الآية', () => share(n)),
      item(D.marks[n] ? 'إزالة الإشارة' : 'إشارة مرجعية', () => { if (D.marks[n]) delete D.marks[n]; else D.marks[n] = Date.now(); Store.save(); decorate(); toast('تم'); }),
      item('ملاحظة', () => note(n)),
      item(D.read[n] ? 'إلغاء «مقروءة»' : 'تحديد كمقروءة', () => { Store.markRead(n, !D.read[n]); seen.delete(n); decorate(); }),
      item('تشغيل الآية', () => Player.play(n, { single: true })),
      item('تشغيل من هنا', () => Player.play(n)),
      item('تكرار الآية', () => Player.play(n, { single: true, loop: true }))));
  }
  let press = 0, px = 0, py = 0;
  const cancelPress = () => { clearTimeout(press); press = 0; };
  book.addEventListener('pointerdown', e => {
    const a = e.target.closest('.ayah'); if (!a) return;
    px = e.clientX; py = e.clientY; cancelPress();
    press = setTimeout(() => { navigator.vibrate?.(20); ayahMenu(+a.dataset.n); }, 500);
  });
  book.addEventListener('pointermove', e => Math.hypot(e.clientX - px, e.clientY - py) > 10 && cancelPress());
  ['pointerup', 'pointercancel'].forEach(t => book.addEventListener(t, cancelPress));
  scroller.addEventListener('scroll', cancelPress, { passive: true });
  book.addEventListener('contextmenu', e => { const a = e.target.closest('.ayah'); if (a) { e.preventDefault(); cancelPress(); ayahMenu(+a.dataset.n); } });
  book.addEventListener('click', e => { if (e.target.classList.contains('num')) ayahMenu(+e.target.closest('.ayah').dataset.n); });

  /* ───── الفهرس والبحث ───── */
  const norm = s => s.replace(/[ً-ٰٟۖ-ۭـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  const latin = s => s.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  function index() {
    const num = el('input', { type: 'text', inputmode: 'numeric', placeholder: 'رقم الآية ١ – ٢٨٦', 'aria-label': 'رقم الآية' });
    const go = () => { const v = +latin(num.value); if (v >= 1 && v <= 286) { closeSheet(); goAyah(v); } else toast('أدخل رقماً من ١ إلى ٢٨٦'); };
    num.onkeydown = e => e.key === 'Enter' && go();
    sheet('الفهرس', el('div', { class: 'row' }, num, btn('انتقال', go, 'btn primary')),
      el('div', { class: 'row' }, btn('بداية السورة', () => { closeSheet(); goAyah(1); }), btn('نهاية السورة', () => { closeSheet(); goAyah(286); }),
        btn('آخر موضع', () => { closeSheet(); goAyah(lastSaved); }), btn('بحث بكلمة', search)),
      el('ol', { class: 'pages' }, ...Q.pages.map(p => el('li', {}, btn(`صفحة ${AR(p.page)} — الآيات ${AR(p.from)} إلى ${AR(p.to)}`,
        () => { closeSheet(); goPage(p.page); }, 'item' + (p.page === curPage ? ' sel' : ''))))));
  }
  function search() {
    const out = el('div', { class: 'results' }), count = el('p', { class: 'src' });
    const q = el('input', { type: 'search', placeholder: 'اكتب كلمة أو رقم آية', 'aria-label': 'بحث' });
    q.oninput = () => {
      out.textContent = ''; count.textContent = '';
      const v = norm(latin(q.value)); if (!v) return;
      const hits = /^\d+$/.test(v) ? Q.ayahs.filter(a => a.n === +v) : v.length < 2 ? [] : Q.ayahs.filter(a => norm(a.s).includes(v));
      count.textContent = `${AR(hits.length)} آية`;
      out.append(...hits.map(a => btn('', () => { closeSheet(); goAyah(a.n); }, 'item hit')));
      [...out.children].forEach((b, i) => b.append(el('b', {}, AR(hits[i].n)), el('span', {}, hits[i].t.slice(0, hits[i].t.lastIndexOf(' ')))));
    };
    sheet('البحث في السورة', q, count, out); q.focus();
  }

  /* ───── الإعدادات ───── */
  function applyAll(keep = true) {
    const n = curAyah; applyTheme(); book.dataset.color = S.color;
    document.body.classList.toggle('paged', S.mode === 'pages');
    document.body.classList.toggle('framed', S.frame);
    if (keep) requestAnimationFrame(() => goAyah(n, false));
  }
  function set(k, v) { S[k] = v; Store.saveSettings(); applyAll(); }
  function slider(label, k, min, max, step, unit = '') {
    const out = el('output', {}, AR(S[k]) + unit);
    return el('label', { class: 'field' }, el('span', {}, label, out),
      el('input', { type: 'range', min, max, step, value: S[k], oninput: e => { out.textContent = AR(e.target.value) + unit; set(k, +e.target.value); } }));
  }
  function select(label, k, opts) {
    const s = el('select', { onchange: e => set(k, e.target.value) }, ...opts.map(([v, t]) => el('option', { value: v, selected: S[k] === v }, t)));
    return el('label', { class: 'field' }, el('span', {}, label), s);
  }
  const check = (label, k) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: S[k], onchange: e => set(k, e.target.checked) }), label);
  const THEMES = [['mushaf', 'المصحف', '#fdf3e1'], ['ivory', 'عاجي', '#fffcf0'], ['beige', 'بيج', '#f1e3c8'], ['green', 'أخضر فاتح', '#e8f3e4'], ['blue', 'أزرق هادئ', '#e6eff5'], ['gray', 'رمادي', '#e9e9e7'], ['night', 'ليلي', '#16181b']];
  function settings() {
    const sw = el('div', { class: 'swatches' }, ...THEMES.map(([v, t, c]) => {
      const b = btn(t, () => { set('theme', v); sw.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); }, 'sw' + (S.theme === v ? ' sel' : ''));
      b.style.background = c; b.style.color = v === 'night' ? '#eee' : '#222'; return b;
    }));
    const col = (label, k, fallback) => el('label', { class: 'check' }, el('input', { type: 'color', value: S[k] || fallback, oninput: e => set(k, e.target.value) }), label);
    sheet('الإعدادات',
      select('طريقة القراءة', 'mode', [['scroll', 'تمرير رأسي متصل'], ['pages', 'صفحات (سحب يميناً ويساراً)']]),
      slider('حجم الخط', 'font', 22, 60, 1), slider('تباعد الأسطر', 'line', 1.8, 3, 0.05), slider('تباعد الكلمات', 'word', 0, 0.5, 0.02),
      slider('عرض النص', 'width', 80, 100, 1, '٪'), slider('تكبير الصفحة', 'zoom', 70, 160, 5, '٪'),
      slider('حجم زخرفة رقم الآية', 'orn', 70, 150, 5, '٪'), slider('سطوع منطقة القراءة', 'bright', 40, 100, 5, '٪'),
      el('h3', {}, 'الخلفية'), sw,
      select('تلوين الكلمات (تلوين بصري لا يدل على حكم)', 'color', [['waqf', 'ما بعد علامة الوقف وخاتمة الآية'], ['end', 'خاتمة الآية فقط'], ['allah', 'لفظ الجلالة'], ['none', 'دون تلوين']]),
      el('div', { class: 'row' }, col('لون التلوين', 'hl', '#993300'), col('لون النص', 'ink', '#111111'),
        btn('استعادة الألوان', () => { S.ink = ''; S.hl = Store.DEFAULTS.hl; Store.saveSettings(); applyAll(); settings(); })),
      check('إطار زخرفي حول القراءة', 'frame'), check('تحديد الآيات المقروءة تلقائياً', 'autoMark'),
      el('div', { class: 'row' }, btn('استعادة الإعدادات الأصلية', () => { Object.assign(S, Store.DEFAULTS, { goal: S.goal, remind: S.remind }); Store.saveSettings(); applyAll(); settings(); })));
  }
  function menu() {
    const item = (t, f) => btn(t, () => { closeSheet(); f(); }, 'item');
    sheet('القائمة', el('div', { class: 'grid' },
      item('الإعدادات', settings), item('الفهرس', index), item('البحث', search),
      item('العودة إلى آخر آية', () => goAyah(lastSaved)),
      item('التلاوة', () => Player.open()), item('الاستماع والمتابعة', () => { setFocus(false); Player.play(curAyah); }),
      item('تمرير تلقائي', () => startAuto()),
      item('قراءة قصيرة', () => sheet('قراءة قصيرة', el('div', { class: 'row' }, ...[5, 10, 15].map(m => btn(`${AR(m)} دقائق`.replace('١٥ دقائق', '١٥ دقيقة'), () => { closeSheet(); startAuto(m); }, 'btn primary'))))),
      item('وضع التركيز', () => setFocus(true)), item('ملء الشاشة', fullscreen),
      item(S.theme === 'night' ? 'الوضع النهاري' : 'الوضع الليلي', () => set('theme', S.theme === 'night' ? 'mushaf' : 'night')),
      item('الرئيسية وإنجازي', () => location.href = 'home.html')));
  }
  $('#menuBtn').onclick = menu; $('#indexBtn').onclick = index; $('#pageBtn').onclick = index;
  $('#audioBtn').onclick = () => Player.open();
  $('#prev').onclick = () => goPage(curPage - 1); $('#next').onclick = () => goPage(curPage + 1);

  Player.init({ ayahEls, onAyah(n) {
    const r = ayahEls[n].getBoundingClientRect(), box = scroller.getBoundingClientRect();
    if (pageOf(n) !== curPage || r.top < box.top || r.bottom > box.bottom) goAyah(n, false);
  }, current: () => curAyah, pageRange: () => Q.pages[curPage - 1], stopAuto });

  /* البدء */
  const params = new URLSearchParams(location.search);
  const lastSaved = D.last || 1;
  applyAll(false); decorate();
  await document.fonts.load('30px Hafs').catch(() => {});
  if (params.get('page')) goPage(Math.min(10, Math.max(1, +params.get('page') || 1)));
  else goAyah(+params.get('a') || lastSaved, !!params.get('a'));
  decorate(); document.body.classList.add('ready');
})();
