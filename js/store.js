/* Saving. Everything stays in this browser. IDs in here are permanent, so new content never wipes progress. */
(function (root) {
  'use strict';
  const C = root.Crux = root.Crux || {};
  const KEY = 'crux.v1', SPARE = 'crux.v1.spare';
  const blank = () => ({ app: 'crux', v: 1, dev: Math.random().toString(36).slice(2, 8), seq: 0, skills: {}, lessons: {}, topics: {}, exams: {}, days: {}, log: [], plan: null, settings: { at: 0, finish: '21:00', off: [], theme: 'auto', minutes: 0, mocks: [], size: 'normal' }, backupAt: 0 });
  const isState = s => !!s && s.app === 'crux' && typeof s.v === 'number' && Array.isArray(s.log) && !!s.skills && typeof s.skills === 'object';
  function fill(s) { const b = blank(); for (const k in b) if (s[k] === undefined || s[k] === null) s[k] = b[k]; s.settings = Object.assign(b.settings, s.settings); return s; }
  const S = {
    data: null, broken: false,
    load() {
      for (const k of [KEY, SPARE]) {
        try { const s = JSON.parse(localStorage.getItem(k)); if (isState(s)) { S.data = fill(s); return S.data; } if (localStorage.getItem(k)) localStorage.setItem(k + '.unreadable', localStorage.getItem(k)); } catch (e) { try { if (localStorage.getItem(k)) localStorage.setItem(k + '.unreadable', localStorage.getItem(k)); } catch (e2) { S.broken = true; } }
      }
      return (S.data = blank());
    },
    save() {
      try { const old = localStorage.getItem(KEY); if (old) localStorage.setItem(SPARE, old); localStorage.setItem(KEY, JSON.stringify(S.data)); S.broken = false; }
      catch (e) { try { localStorage.removeItem(SPARE); localStorage.setItem(KEY, JSON.stringify(S.data)); S.broken = false; } catch (e2) { S.broken = true; } }
      return !S.broken;
    },
    log(o) { const d = S.data; d.log.push(Object.assign({ i: d.dev + (d.seq++).toString(36), t: Date.now() }, o)); },
    exportText() { return JSON.stringify(S.data); },
    /* Joins two sets of progress. Nothing is lost from either side. */
    merge(a, b) {
      if (!isState(b)) throw new Error('not a Crux backup');
      a = fill(JSON.parse(JSON.stringify(a))); b = fill(JSON.parse(JSON.stringify(b)));
      const out = a, by = (k, pick) => { for (const id in b[k]) out[k][id] = out[k][id] ? pick(out[k][id], b[k][id]) : b[k][id]; };
      by('skills', (x, y) => { const newer = (y.last || '') > (x.last || '') || ((y.last || '') === (x.last || '') && (y.n || 0) > (x.n || 0)) ? y : x; return Object.assign({}, newer, { hard: (x.hardAt || 0) >= (y.hardAt || 0) ? x.hard : y.hard, hardAt: Math.max(x.hardAt || 0, y.hardAt || 0) }); });
      by('lessons', (x, y) => ({ step: Math.max(x.step || 0, y.step || 0), done: x.done && y.done ? (x.done < y.done ? x.done : y.done) : x.done || y.done || null }));
      by('topics', (x, y) => (y.at || 0) > (x.at || 0) ? Object.assign({}, x, y, { boss: Math.max(x.boss || 0, y.boss || 0) }) : Object.assign({}, y, x, { boss: Math.max(x.boss || 0, y.boss || 0) }));
      by('exams', (x, y) => (y.last || '') > (x.last || '') ? y : x);
      const seen = new Set(out.log.map(l => l.i)); out.log = out.log.concat(b.log.filter(l => !seen.has(l.i))).sort((x, y) => x.t - y.t);
      for (const d in b.days) {
        const x = out.days[d], y = b.days[d]; if (!x) { out.days[d] = y; continue; }
        const secs = {}; for (const o of [x.by || {}, y.by || {}]) for (const k in o) secs[k] = Math.max(secs[k] || 0, o[k]);
        const m = { by: secs, secs: Object.values(secs).reduce((p, q) => p + q, 0), goal: x.goal || y.goal, done: {} };
        for (const k of ['review', 'learn', 'exam']) m.done[k] = Math.max((x.done || {})[k] || 0, (y.done || {})[k] || 0);
        out.days[d] = m;
      }
      if (b.settings.at > a.settings.at) out.settings = b.settings;
      const pa = a.plan, pb = b.plan; out.plan = !pa ? pb : !pb ? pa : pb.since > pa.since ? pb : pa;
      out.seq = Math.max(a.seq, a.dev === b.dev ? b.seq : 0);
      return out;
    },
    importText(txt) { let b; try { b = JSON.parse(txt); } catch (e) { throw new Error('not a Crux backup'); } S.data = S.merge(S.data, b); S.save(); },
    blank, isState
  };
  C.store = S;
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
