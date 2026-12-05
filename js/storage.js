/* التخزين: LocalStorage للإعدادات، IndexedDB لبيانات القراءة — ملف مستقل لكل فرد */
(() => {
  const LS = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('bq.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('bq.' + k, JSON.stringify(v)); } catch {} }
  };
  const DEFAULTS = { theme: 'mushaf', font: Math.round(Math.min(48, Math.max(33, innerWidth * 0.104))), line: 2.15, word: 0, width: 100, zoom: 100, orn: 100, bright: 100,
    frame: false, mode: 'scroll', color: 'waqf', ink: '', hl: '#993300', speed: 30, autoMark: true,
    tafsir: 'muyassar', reciter: 'Alafasy_128kbps', volume: 1, goal: 0, remind: '' };
  const blank = () => ({ read: {}, marks: {}, notes: {}, log: {}, last: 1, khatmat: [] });

  let db = null;
  const open = () => new Promise(res => {
    try {
      const r = indexedDB.open('baqarah', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
  const idb = (mode, fn) => new Promise(res => {
    if (!db) return res(undefined);
    const t = db.transaction('kv', mode), q = fn(t.objectStore('kv'));
    t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => res(undefined);
  });

  const profiles = () => LS.get('profiles', [{ id: 'main', name: 'أنا' }]);
  const pid = () => { const id = LS.get('profile', 'main'); return profiles().some(p => p.id === id) ? id : profiles()[0].id; };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const S = {
    LS, DEFAULTS, profiles, pid, dayKey, data: blank(), settings: { ...DEFAULTS },
    async init() {
      db = await open();
      S.settings = { ...DEFAULTS, ...LS.get('set.' + pid(), {}) };
      const a = await idb('readonly', s => s.get('p:' + pid())), b = LS.get('data.' + pid(), null);
      S.data = { ...blank(), ...(((b?.at || 0) > (a?.at || 0) ? b : a || b) || {}) };
      const last = LS.get('last.' + pid()); if (last) S.data.last = last;
      /* نسخة فورية متزامنة عند المغادرة لأن IndexedDB قد لا تكتمل قبل إغلاق الصفحة */
      const leave = () => { if (S.frozen) return; LS.set('data.' + pid(), S.data); S.flush(); };
      addEventListener('pagehide', leave);
      document.addEventListener('visibilitychange', () => document.hidden && leave());
    },
    saveSettings() { LS.set('set.' + pid(), S.settings); },
    _t: 0, _dirty: false,
    save() { S.data.at = Date.now(); S._dirty = true; clearTimeout(S._t); S._t = setTimeout(() => S.flush(), 600); },
    async flush() {
      if (!S._dirty) return; S._dirty = false;
      if (db) await idb('readwrite', s => s.put(S.data, 'p:' + pid())); else LS.set('data.' + pid(), S.data);
    },
    setLast(n) { S.data.last = n; LS.set('last.' + pid(), n); S.save(); },
    markRead(n, on = true) {
      const d = S.data, k = dayKey(), today = new Set(d.log[k] || []);
      if (on) { d.read[n] = d.read[n] || k; today.add(n); } else { delete d.read[n]; today.delete(n); }
      if (today.size) d.log[k] = [...today]; else delete d.log[k];
      if (Object.keys(d.read).length === 286 && !d.cycleDone) { d.khatmat.push(k); d.cycleDone = true; }
      S.save();
    },
    newCycle() { S.data.read = {}; S.data.cycleDone = false; S.data.last = 1; LS.set('last.' + pid(), 1); S.save(); },
    streak() {
      const d = new Date(); let n = 0;
      if (!S.data.log[dayKey(d)]) d.setDate(d.getDate() - 1);
      while (S.data.log[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
      return n;
    },
    switchProfile(id) { LS.set('data.' + pid(), S.data); S.flush(); S.frozen = true; LS.set('profile', id); location.reload(); },
    addProfile(name) { const l = profiles(), id = 'p' + Date.now(); l.push({ id, name }); LS.set('profiles', l); return id; },
    async removeProfile(id) {
      const l = profiles(); if (l.length < 2) return;
      if (id === pid()) S.frozen = true;
      LS.set('profiles', l.filter(p => p.id !== id));
      await idb('readwrite', s => s.delete('p:' + id));
      ['set.', 'data.', 'last.'].forEach(k => { try { localStorage.removeItem('bq.' + k + id); } catch {} });
    },
    async exportAll() {
      await S.flush();
      const out = { app: 'baqarah', version: 1, date: new Date().toISOString(), profiles: [] };
      for (const p of profiles()) out.profiles.push({ ...p,
        settings: LS.get('set.' + p.id, {}),
        data: p.id === pid() ? S.data : (await idb('readonly', s => s.get('p:' + p.id))) || LS.get('data.' + p.id, blank()) });
      return out;
    },
    async importAll(o) {
      if (o?.app !== 'baqarah' || !Array.isArray(o.profiles) || !o.profiles.length) throw new Error('ملف غير صالح');
      const ayah = k => Number.isInteger(+k) && +k >= 1 && +k <= 286;
      const pick = (obj, f) => Object.fromEntries(Object.entries(obj || {}).filter(([k, v]) => ayah(k) && f(v)));
      const list = [];
      for (const p of o.profiles) {
        if (!/^[\w-]+$/.test(p.id)) throw new Error('ملف غير صالح');
        const d = p.data || {};
        const clean = { read: pick(d.read, v => typeof v === 'string'), marks: pick(d.marks, v => typeof v === 'number'),
          notes: pick(d.notes, v => typeof v?.text === 'string'), last: ayah(d.last) ? +d.last : 1, cycleDone: !!d.cycleDone,
          at: Date.now(), khatmat: (d.khatmat || []).filter(x => typeof x === 'string'), log: {} };
        for (const [k, v] of Object.entries(d.log || {}))
          if (/^\d{4}-\d\d-\d\d$/.test(k) && Array.isArray(v)) clean.log[k] = v.filter(ayah);
        const set = {};
        for (const k in DEFAULTS) if (typeof p.settings?.[k] === typeof DEFAULTS[k]) set[k] = p.settings[k];
        list.push({ id: p.id, name: String(p.name).slice(0, 30) });
        LS.set('set.' + p.id, set); LS.set('last.' + p.id, clean.last); LS.set('data.' + p.id, clean);
        if (db) await idb('readwrite', s => s.put(clean, 'p:' + p.id));
      }
      S._dirty = false; S.frozen = true;
      const merged = [...profiles().filter(p => !list.some(q => q.id === p.id)), ...list];
      LS.set('profiles', merged); LS.set('profile', list[0].id);
    }
  };
  window.Store = S;
})();
