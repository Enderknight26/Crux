/* Planning rules. Pure functions: no screen, no saving. Dates are 'YYYY-MM-DD' in local time. */
(function (root) {
  'use strict';
  const C = root.Crux = root.Crux || {};
  const GAPS = [1, 3, 7, 14, 30];
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const add = (s, n) => new Date(utc(s) + n * 864e5).toISOString().slice(0, 10);
  const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5); // days from a to b
  const weekend = s => [0, 6].includes(new Date(utc(s)).getUTCDay());

  /* Update one skill after an answer. conf: 3 sure, 2 think so, 1 guess. */
  function answer(sk, ok, conf, today, lastExam) {
    const s = Object.assign({ st: 0, n: 0, right: 0, wrong: 0 }, sk);
    s.n++; s.last = today;
    if (ok) {
      s.right++;
      const early = s.due && s.due > today && s.st > 0; // extra practice before it is due doesn't stretch the gap
      const g = GAPS[Math.min(s.st, GAPS.length - 1)];
      if (!early) { s.st = conf === 1 ? Math.max(1, Math.min(s.st, 1)) : Math.min(s.st + 1, GAPS.length); s.due = add(today, shrink(conf === 1 ? 1 : g, today, lastExam)); }
      s.sw = false; s.run = (s.run || 0) + 1;
    } else {
      s.wrong++; s.st = 0; s.due = add(today, 1); s.sw = conf === 3; s.run = 0;
    }
    if (lastExam && s.due > lastExam) s.due = null; // nothing after the last exam
    return s;
  }
  /* As the exam gets close, no gap is longer than a quarter of the time left. */
  function shrink(gap, today, lastExam) {
    if (!lastExam) return gap;
    return Math.max(1, Math.min(gap, Math.floor(diff(today, lastExam) / 4)));
  }
  /* Highest first: sure but wrong, then marked hard, then weakest and most overdue. Being very late stops adding after a week. */
  function priority(s, today) {
    const late = Math.min(7, Math.max(0, diff(s.due, today)));
    return (s.sw ? 1000 : 0) + (s.hard ? 100 : 0) + (GAPS.length - s.st) * 10 + late;
  }
  /* The most important due skills, up to a limit, with subjects mixed. The rest simply wait. */
  function pickDue(skills, today, max) {
    const due = Object.keys(skills).filter(id => skills[id].due && skills[id].due <= today)
      .sort((a, b) => priority(skills[b], today) - priority(skills[a], today) || (a < b ? -1 : 1)).slice(0, Math.max(0, max));
    const out = [], rest = due.slice(), subj = id => id.split('-')[0];
    while (rest.length) { let i = rest.findIndex(id => !out.length || subj(id) !== subj(out[out.length - 1])); out.push(rest.splice(i < 0 ? 0 : i, 1)[0]); }
    return out;
  }
  /* How the day is split changes as exams get closer. */
  function shares(today) {
    if (today < '2027-03-01') return { warm: .10, review: .45, learn: .35, exam: .10 };
    if (today < '2027-04-01') return { warm: .10, review: .45, learn: .20, exam: .25 };
    return { warm: .05, review: .45, learn: .10, exam: .40 };
  }
  /* No new content in the last week before a paper, or once the exams are over. */
  function newAllowed(papers, today) {
    const left = papers.map(p => p.date).filter(d => d >= today);
    return left.length > 0 && !left.some(d => diff(today, d) <= 7);
  }
  const median = a => { const b = a.slice().sort((x, y) => x - y), h = b.length >> 1; return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2; };
  /* Daily minutes that follow what he really does. days: {date: {secs}}, sessions: [{d, full}] */
  function adapt(plan, days, sessions, today) {
    const p = Object.assign({ wd: 10, we: 10, since: today, drop: 0 }, plan);
    const note = [], recent = sessions.slice(-3);
    const lower = k => { const v = Math.max(5, p[k] - 5); if (v !== p[k]) { p[k] = v; note.push(k); } };
    if (recent.length === 3 && recent.every(s => !s.full) && sessions.length - p.drop >= 3) {
      p.drop = sessions.length; p.since = today;
      [...new Set(recent.map(s => weekend(s.d) ? 'we' : 'wd'))].forEach(lower);
      return { plan: p, changed: note.length ? 'down' : null };
    }
    if (diff(p.since, today) < 7) return { plan: p, changed: null };
    const from = add(today, -7), wk = sessions.filter(s => s.d >= from && s.d < today);
    let dir = null;
    for (const k of ['wd', 'we']) {
      const used = Object.keys(days).filter(d => d >= from && d < today && (weekend(d) ? 'we' : 'wd') === k && days[d].secs >= 60).map(d => days[d].secs / 60);
      const mine = wk.filter(s => (weekend(s.d) ? 'we' : 'wd') === k);
      if (!used.length || !mine.length) continue;
      const done = mine.filter(s => s.full).length / mine.length, typical = Math.round(median(used) / 5) * 5;
      let v = p[k];
      if (done >= .6 && typical > v) v = Math.min(60, v + 5);
      else if (done < .6 && typical < v) v = Math.max(5, typical);
      if (v !== p[k]) { dir = v > p[k] ? 'up' : 'down'; p[k] = v; }
    }
    p.since = today;
    return { plan: p, changed: dir };
  }
  const ring = (done, goal) => goal <= 0 ? 1 : Math.min(1, done / goal);
  C.plan = { GAPS, iso, add, diff, weekend, answer, shrink, priority, pickDue, shares, newAllowed, adapt, median, ring };
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
