/* مشغل التلاوة — الملفات آية آية من everyayah.com، وتوقيت الكلمات من quran-align (CC BY 4.0) */
(() => {
  const { $, AR, el, btn, sheet, closeSheet, toast, json } = App;
  const RECITERS = [
    ['Alafasy_128kbps', 'مشاري العفاسي', true], ['Husary_64kbps', 'محمود خليل الحصري', true],
    ['Minshawy_Murattal_128kbps', 'محمد صديق المنشاوي (مرتل)', true], ['Abdul_Basit_Murattal_64kbps', 'عبد الباسط عبد الصمد (مرتل)', true],
    ['Abdurrahmaan_As-Sudais_192kbps', 'عبد الرحمن السديس', false]];
  const url = (r, n, s = 2) => `https://everyayah.com/data/${r}/${String(s).padStart(3, '0')}${String(n).padStart(3, '0')}.mp3`;
  const audio = new Audio(); audio.preload = 'auto';
  let hooks, n = 1, opt = {}, timing = null, basmala = false, reps = 0, rounds = 0, lit = null;
  const range = { on: false, from: 1, to: 1, times: 3 };
  let ayahTimes = 1;

  function clearLit() { document.querySelectorAll('.ayah.playing, .w.said').forEach(e => e.classList.remove('playing', 'said')); lit = null; }
  async function loadTiming() {
    const r = Store.settings.reciter; timing = null;
    if (RECITERS.find(x => x[0] === r)?.[2]) try { const t = await json(`data/timing/${r}.json`); if (r === Store.settings.reciter) timing = t; } catch {}
  }
  function load(k) {
    n = k; clearLit(); hooks.ayahEls[n].classList.add('playing'); hooks.onAyah(n);
    audio.src = basmala ? url(Store.settings.reciter, 1, 1) : url(Store.settings.reciter, n);
    audio.volume = Store.settings.volume;
    audio.play().catch(e => e.name === 'NotAllowedError' && toast('اضغط زر التشغيل للبدء'));
    $('#plTitle').textContent = `الآية ${AR(n)} · ${RECITERS.find(x => x[0] === Store.settings.reciter)[1]}`;
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: `سورة البقرة — الآية ${n}`, artist: RECITERS.find(x => x[0] === Store.settings.reciter)[1] });
  }
  function play(k, o = {}) {
    hooks.stopAuto(); opt = o; reps = 0; rounds = 0;
    if (!o.range) range.on = false;
    basmala = k === 1 && !o.single;
    $('#player').hidden = false; loadTiming(); load(k);
  }
  function stop() { audio.pause(); audio.removeAttribute('src'); audio.load(); clearLit(); $('#player').hidden = true; }
  function step(d) { basmala = false; reps = 0; const k = n + d; if (k >= 1 && k <= 286) load(k); }
  audio.addEventListener('ended', () => {
    if (basmala) { basmala = false; return load(n); }
    if (opt.loop) return load(n);
    if (++reps < ayahTimes) return load(n);
    reps = 0;
    if (opt.single) return clearLit();
    if (range.on && n >= range.to) { if (++rounds < range.times) return load(range.from); return clearLit(); }
    if (n < 286) load(n + 1); else clearLit();
  });
  audio.addEventListener('error', () => { if (audio.getAttribute('src')) toast('تعذر تحميل التلاوة. تأكد من الاتصال أو نزّل الصوت مسبقاً'); });
  audio.addEventListener('play', () => $('#plPlay').textContent = '❚❚');
  audio.addEventListener('pause', () => $('#plPlay').textContent = '▶');
  audio.addEventListener('timeupdate', () => {
    if (audio.duration) $('#plSeek').value = 1000 * audio.currentTime / audio.duration;
    if (basmala || !timing?.[n]) return;
    const ms = audio.currentTime * 1000, seg = timing[n].find(s => ms >= s[2] && ms < s[3]);
    const key = seg ? n + ':' + seg[0] : null; if (key === lit) return; lit = key;
    document.querySelectorAll('.w.said').forEach(e => e.classList.remove('said'));
    if (seg) hooks.ayahEls[n].querySelectorAll('.w').forEach(w => { if (+w.dataset.i >= seg[0] && +w.dataset.i < seg[1]) w.classList.add('said'); });
  });

  async function save(from, to, status) {
    if (!('caches' in window)) return toast('التخزين للاستماع دون إنترنت يحتاج إلى https');
    const c = await caches.open('bq-audio'), r = Store.settings.reciter;
    const list = [url(r, 1, 1)]; for (let k = from; k <= to; k++) list.push(url(r, k));
    let done = 0;
    for (const u of list) {
      try {
        if (!await c.match(u)) { const res = await fetch(u, { mode: 'cors' }); if (res.status !== 200) throw 0; await c.put(u, res); }
        status.textContent = `نُزّل ${AR(++done)} من ${AR(list.length)}`;
      } catch { status.textContent = 'تعذر التنزيل (تحقق من الاتصال أو من سماح الخادم بالتنزيل).'; return; }
    }
    status.textContent = 'اكتمل التنزيل؛ يمكنك الاستماع دون إنترنت.';
  }
  function open() {
    const num = (v, label) => el('input', { type: 'number', min: 1, max: 286, value: v, 'aria-label': label });
    const here = hooks.current(), p = hooks.pageRange();
    const from = num(here, 'من آية'), to = num(Math.min(286, here + 4), 'إلى آية');
    const times = el('input', { type: 'number', min: 1, max: 50, value: range.times, 'aria-label': 'عدد مرات التكرار' });
    const status = el('p', { class: 'src', role: 'status' });
    const clamp = v => Math.min(286, Math.max(1, Math.round(+v) || 1));
    sheet('التلاوة',
      el('label', { class: 'field' }, el('span', {}, 'القارئ'), el('select', { onchange: e => { Store.settings.reciter = e.target.value; Store.saveSettings(); loadTiming(); if (!$('#player').hidden) load(n); } },
        ...RECITERS.map(([v, t, tm]) => el('option', { value: v, selected: v === Store.settings.reciter }, t + (tm ? '' : ' — دون تتبع الكلمات'))))),
      el('div', { class: 'row' }, btn('السورة كاملة', () => { closeSheet(); play(1); }, 'btn primary'), btn(`من الآية ${AR(here)}`, () => { closeSheet(); play(here); }), btn('هذه الآية فقط', () => { closeSheet(); play(here, { single: true }); })),
      el('label', { class: 'field' }, el('span', {}, 'تكرار كل آية (مرات)'), el('input', { type: 'number', min: 1, max: 50, value: ayahTimes, onchange: e => ayahTimes = Math.min(50, Math.max(1, +e.target.value || 1)) })),
      el('h3', {}, 'تكرار مجموعة آيات'),
      el('div', { class: 'row' }, 'من', from, 'إلى', to, 'مرات', times, btn('تشغيل', () => {
        const a = clamp(from.value), b = clamp(to.value);
        Object.assign(range, { on: true, from: Math.min(a, b), to: Math.max(a, b), times: Math.max(1, +times.value || 1) });
        closeSheet(); play(range.from, { range: true, single: false });
      }, 'btn primary')),
      el('label', { class: 'field' }, el('span', {}, 'مستوى الصوت (في آيفون استخدم أزرار الجهاز)'), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: Store.settings.volume, oninput: e => { audio.volume = Store.settings.volume = +e.target.value; Store.saveSettings(); } })),
      el('h3', {}, 'الاستماع دون إنترنت'),
      el('div', { class: 'row' }, btn(`تنزيل صفحة ${AR(p.page)}`, () => save(p.from, p.to, status)), btn('تنزيل السورة كاملة', () => save(1, 286, status))), status,
      el('p', { class: 'src' }, 'الصوت: everyayah.com · توقيت الكلمات: مشروع quran-align (رخصة CC BY 4.0)، وهو توقيت آلي قد يختلف قليلاً.'));
  }
  window.Player = {
    init(h) {
      hooks = h;
      $('#plPlay').onclick = () => audio.paused ? audio.play().catch(() => {}) : audio.pause();
      $('#plPrev').onclick = () => step(-1); $('#plNext').onclick = () => step(1);
      $('#plBack').onclick = () => audio.currentTime = Math.max(0, audio.currentTime - 5);
      $('#plFwd').onclick = () => audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 5);
      $('#plSeek').oninput = e => { if (audio.duration) audio.currentTime = e.target.value / 1000 * audio.duration; };
      $('#plMore').onclick = open; $('#plClose').onclick = stop;
    },
    play, open, stop
  };
})();
