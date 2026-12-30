/* Today, Subjects, Progress and Settings. */
(function (root) {
  'use strict';
  const C = root.Crux, P = C.plan, S = C.store, X = C.session, { $, $$, esc } = C.q, { show, text } = C.maths;
  const D = () => S.data, nice = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' });
  const TABS = [['today', 'Today'], ['subjects', 'Subjects'], ['progress', 'Progress'], ['settings', 'Settings']];
  function page(tab, html) {
    C.speech.stop();
    $('#bar').innerHTML = `<nav class="nav" aria-label="Main"><button class="logo" data-go="today">Crux</button>${TABS.map(t => `<button class="tab" data-go="${t[0]}" ${t[0] === tab ? 'aria-current="page"' : ''}>${t[1]}</button>`).join('')}</nav>`;
    const m = $('#main'); m.innerHTML = (S.broken ? '<p class="tip"><b>Your browser isn’t letting Crux save.</b> This can happen in private windows. Open it in a normal window so your progress is kept.</p>' : '') + html; window.scrollTo(0, 0); m.focus({ preventScroll: true });
    $$('[data-go]').forEach(b => { b.onclick = () => V[b.dataset.go](); }); return m;
  }
  const rings = d => { const g = d.goal || { review: 1, learn: 5, exam: 1 }, f = ['review', 'learn', 'exam'].map(k => P.ring(d.done[k], g[k])), r = [52, 40, 28];
    return `<svg class="rings" viewBox="0 0 120 120" role="img" aria-label="Review ${Math.round(f[0] * 100)}%, Learn ${Math.round(f[1] * 100)}%, Exam practice ${Math.round(f[2] * 100)}%">${r.map((q, i) => { const c = 2 * Math.PI * q; return `<circle class="bgd" cx="60" cy="60" r="${q}"/><circle class="r${i + 1}" cx="60" cy="60" r="${q}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f[i])}" ${f[i] ? '' : 'style="stroke:none"'}/>`; }).join('')}</svg>`; };
  const keys = d => { const g = d.goal || { review: 1, learn: 5, exam: 1 }, t = (k, n, c) => `<li style="--k:var(--${c})">${n} <b>${P.ring(d.done[k], g[k]) >= 1 ? '✓' : Math.min(d.done[k], g[k]) + '/' + g[k]}</b></li>`; return `<ul class="keys">${t('review', 'Review', 'brand')}${t('learn', 'Learn', 'acc')}${t('exam', 'Exam practice', 'good')}</ul>`; };
  const dayData = () => D().days[X.today()] || { done: { review: 0, learn: 0, exam: 0 }, goal: null, secs: 0 };
  function week() {
    const t = X.today(), dow = (new Date(t + 'T12:00').getDay() + 6) % 7, mon = P.add(t, -dow);
    return `<ul class="week">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n, i) => { const d = P.add(mon, i), did = D().days[d] && D().days[d].secs >= 60, off = D().settings.off.includes(i); return `<li class="${did ? 'did' : off ? 'off' : ''} ${d === t ? 'now' : ''}"><span>${did ? '✓' : off ? 'off' : ''}</span>${n}</li>`; }).join('')}</ul>`;
  }
  const lateNow = () => { const n = X.now(), h = String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); return h >= D().settings.finish || h < '05:00'; };

  const V = {
    today() {
      const d = dayData(), did = d.secs >= 60, g = d.goal, all = g && ['review', 'learn', 'exam'].every(k => d.done[k] >= g[k]), days = Object.keys(D().days).filter(x => D().days[x].secs >= 60).sort(), lastDay = days.filter(x => x < X.today()).pop(), gap = lastDay ? P.diff(lastDay, X.today()) : 0;
      let ad = null; if (!D().settings.minutes && days.length) { const sess = D().log.filter(l => l.k === 'sess').map(l => ({ d: P.iso(new Date(l.t)), full: !!l.full })); const r = P.adapt(D().plan || { since: days[0] }, D().days, sess, X.today()); D().plan = r.plan; ad = r.changed; S.save(); }
      const nl = X.nextLesson(), mins = X.minutes(), stale = D().log.length > 20 && Date.now() - (D().backupAt || D().log[0].t) > 7 * 864e5;
      const upNext = nl ? (X.lessonState(nl.id).step ? 'Carrying on with ' : 'Something new: ') + nl.title.toLowerCase() : 'Review and exam practice';
      const h = !days.length ? 'Ready when you are' : all ? 'All three rings closed' : did ? 'Nice. That’s today counted' : gap > 3 ? 'Welcome back' : 'Ready for today?';
      const lead = !days.length ? 'One button, about 10 minutes. I’ll pick everything for you.' : gap > 3 && !did ? 'No catching up to do. I’ve picked what matters most.' : did ? 'You’re done unless you fancy more.' : `About ${mins} minutes. ${upNext}.`;
      page('today', `${lateNow() ? '<p class="tip">It’s past your finish time. Leaving it until tomorrow is a perfectly good plan.</p>' : ''}
        ${C.install.tip()}<h1>${h}</h1><p class="lead">${lead}</p>${ad ? `<p class="tip">I’ve ${ad === 'up' ? 'nudged your daily time up a little, because you’ve been finishing your sessions' : 'made your daily sessions shorter, so they fit better'}. You can change it in Settings.</p>` : ''}
        <div class="today"><div><button class="btn go big" id="start">${did ? 'Do some more' : 'Start today'}</button><br><button class="btn quiet" id="five" style="margin-top:.4rem">Just 5 minutes</button></div>${rings(d)}</div>
        <div class="card">${keys(d)}${week()}</div>
        ${stale ? '<div class="card"><h3>Time for a backup</h3><p class="small">Your progress only lives in this browser. Saving a copy takes two seconds.</p><button class="btn" id="bk">Save a backup</button></div>' : ''}`);
      $('#start').onclick = () => X.start('today'); $('#five').onclick = () => X.start('five'); const b = $('#bk'); if (b) b.onclick = () => { download(); V.today(); };
    },
    subjects() {
      const by = {}; C.topics.forEach(t => { (by[t.subject] = by[t.subject] || []).push(t); });
      const m = page('subjects', `<h1>Subjects</h1><p class="lead">You never have to choose from here. It’s just for looking around, or going back to something.</p>${Object.keys(by).map(s => `<h2>${C.subjects[s].name}</h2>${by[s].map(t => { const n = t.lessons.filter(l => X.lessonState(l.id).done).length; return `<button class="opt card" data-t="${t.id}"><b>${esc(t.full)}</b><br><span class="small">${n} of ${t.lessons.length} lessons done${(D().topics[t.id] || {}).topped ? ' · Topped' : ''}</span></button>`; }).join('')}`).join('')}<p class="small">Only finished topics show up here. More maths is on the way, then your other subjects.</p>`);
      $$('[data-t]', m).forEach(b => { b.onclick = () => V.topic(b.dataset.t); });
    },
    topic(id) {
      const t = C.find.topic(id), st = D().topics[id] || {}, L = t.lessons, nx = L.findIndex(l => !X.lessonState(l.id).done), ready = nx < 0;
      const hold = (i, l) => { const s = X.lessonState(l.id), sk = D().skills[l.id], done = !!s.done; return `<div class="hold ${i % 2 ? 'r' : 'l'} ${done ? 'done' : i === nx ? 'next' : ''}"><i>${done ? '✓' : i + 1}</i></div><div class="what"><p><b>${esc(l.title)}</b><br><span class="small">${done ? (sk && sk.hard ? '★ Marked as hard' : memory(sk)) : s.step ? 'Started' : i === nx ? 'Next hold' : 'Not started'}</span></p><button class="btn" data-l="${l.id}">${done ? 'Practise' : s.step ? 'Carry on' : 'Learn'}</button></div>`; };
      const m = page('subjects', `<button class="btn quiet" data-go="subjects" style="padding-left:0">← Subjects</button><h1>${esc(t.full)}</h1>
        <div class="route"><div class="hold top ${st.topped ? 'done' : ''}"><i>${st.topped ? '✓' : '▲'}</i></div><div class="what"><p><b>The crux</b><br><span class="small">${st.topped ? 'Topped on ' + nice(st.topped) : ready ? 'Six mixed questions, no hints. Get five to top it.' : 'Opens when you’ve done every hold'}</span></p>${ready ? '<button class="btn go" id="boss">Try it</button>' : ''}</div>${L.map((l, i) => [l, i]).reverse().map(([l, i]) => hold(i, l)).join('')}</div>
        <div class="card"><h3 id="sc">Have you done this at school?</h3><div class="chips" role="group" aria-labelledby="sc">${[['yes', 'Studied at school'], ['no', 'Not yet'], ['unsure', 'Not sure']].map(o => `<button class="chip" data-st="${o[0]}" aria-pressed="${st.studied === o[0]}">${o[1]}</button>`).join('')}</div>${C.subjects[t.subject].past ? `<p class="small" style="margin:0">Want a whole paper? <a href="${C.subjects[t.subject].past}" target="_blank" rel="noopener">Find past papers on Pearson’s website</a>.</p>` : ''}</div>`);
      $$('[data-l]', m).forEach(b => { b.onclick = () => X.start('lesson', b.dataset.l); }); const bo = $('#boss'); if (bo) bo.onclick = () => X.start('boss', id);
      $$('[data-st]', m).forEach(b => { b.onclick = () => { D().topics[id] = Object.assign({}, D().topics[id], { studied: b.dataset.st, at: Date.now() }); S.save(); $$('[data-st]', m).forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
    },
    progress() {
      const qs = D().log.filter(l => l.k === 'q'), sl = {}; qs.forEach(l => { if (l.slip) sl[l.slip] = (sl[l.slip] || 0) + 1; }); const top = Object.entries(sl).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const mins = Math.round(Object.values(D().days).reduce((a, d) => a + d.secs, 0) / 60), have = X.learned(), fixed = qs.filter(l => l.fx).length;
      const kept = have.map(l => { const r = qs.filter(q => q.s === l.id && q.ok && (q.how === 'review' || q.how === 'boss')).pop(), f = D().log.find(q => q.s === l.id && (q.k === 'lesson' || q.how === 'check')); return r && f ? { l, n: P.diff(P.iso(new Date(f.t)), P.iso(new Date(r.t))) } : null; }).filter(x => x && x.n >= 7);
      const papers = Object.keys(C.subjects).flatMap(s => C.subjects[s].papers.map(p => Object.assign({ s: C.subjects[s] }, p))).concat(D().settings.mocks.map(m => ({ date: m.date, when: '', name: 'Mock', s: { name: m.name } }))).filter(p => p.date >= X.today()).sort((a, b) => a.date < b.date ? -1 : 1);
      page('progress', `<h1>Progress</h1>${!qs.length ? '<p class="lead">Nothing here yet. It fills in after your first session.</p>' : `<p class="lead">${mins} minutes, ${qs.length} questions${fixed ? `, and ${fixed} ${fixed === 1 ? 'mistake' : 'mistakes'} you fixed yourself` : ''}.</p>`}
        ${kept.length ? `<h2>Still in your head</h2><div class="card"><ul class="list">${kept.map(k => `<li><span>${esc(k.l.title)}</span><span class="num">remembered after ${k.n} days</span></li>`).join('')}</ul></div>` : ''}
        ${have.length ? `<h2>What you’ve learned</h2><div class="card"><ul class="list">${have.map(l => `<li><span>${esc(l.title)}<br><span class="small">${memory(D().skills[l.id])}</span></span><span class="bar5" role="img" aria-label="Memory strength ${D().skills[l.id].st} out of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= D().skills[l.id].st ? 'on' : ''}"></i>`).join('')}</span></li>`).join('')}</ul></div>` : ''}
        ${top.length ? `<h2>Slips to watch for</h2><div class="card"><ul class="list">${top.map(([k, n]) => `<li><span>${k}</span><span class="num">${n === 1 ? 'once' : n + ' times'}</span></li>`).join('')}</ul><p class="small" style="margin:.6rem 0 0">${{ 'Sign slip': 'Before you move on, read back every minus sign.', 'Arithmetic': 'Redo the sum a different way before you move on.', 'Misread it': 'Underline what the question wants before you start.', 'Copied it wrong': 'Point at each number as you copy it.', 'Forgot how': 'That’s what review is for. It’ll come back sooner.', 'Never got it': 'Go back to the lesson, or tap “Explain it simply”.' }[top[0][0]]}</p></div>` : ''}
        <h2>Coming up</h2><div class="card"><ul class="list">${papers.slice(0, 5).map(p => `<li><span>${esc(p.s.name)}<br><span class="small">${esc(p.name)}</span></span><span class="num">${nice(p.date)}${p.when ? ', ' + p.when : ''}</span></li>`).join('')}</ul><p class="small" style="margin:.6rem 0 0">Your school’s timetable always wins, so check these against it. Spanish, geography and Further Maths aren’t listed yet.</p></div>`);
    },
    settings() {
      const s = D().settings, sel = (id, o, v) => `<select id="${id}">${o.map(x => `<option value="${x[0]}" ${String(x[0]) === String(v) ? 'selected' : ''}>${x[1]}</option>`).join('')}</select>`;
      page('settings', `<h1>Settings</h1><div class="card">
        <div class="set2"><label for="mn">Daily time</label>${sel('mn', [[0, `Fits itself to me (now ${X.minutes()} min)`], [5, '5 minutes'], [10, '10 minutes'], [15, '15 minutes'], [20, '20 minutes'], [30, '30 minutes'], [45, '45 minutes'], [60, '1 hour']], s.minutes)}</div>
        <div class="set2"><label for="fin">Tell me to stop at</label><input type="time" id="fin" value="${s.finish}"></div>
        <div class="set2"><span id="dol">Days off</span><div class="chips" role="group" aria-labelledby="dol" style="margin:0">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => `<button class="chip" data-off="${i}" aria-pressed="${s.off.includes(i)}">${d}</button>`).join('')}</div></div></div>
        <div class="card"><div class="set2"><label for="th">Look</label>${sel('th', [['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']], s.theme)}</div><div class="set2"><label for="sz">Text size</label>${sel('sz', [['normal', 'Normal'], ['large', 'Large']], s.size)}</div><div class="set2"><label for="mic">Microphone button</label>${sel('mic', [['on', 'Show it'], ['off', 'Hide it']], s.mic === false ? 'off' : 'on')}</div></div>
        <h2>Mocks</h2><div class="card"><p class="small">Add the dates when you know them and they’ll show up in Progress.</p><ul class="list">${s.mocks.map((m, i) => `<li><span>${esc(m.name)}</span><span class="row"><span class="num">${nice(m.date)}</span><button class="btn quiet" data-rm="${i}" aria-label="Remove ${esc(m.name)} mock">Remove</button></span></li>`).join('')}</ul><div class="row"><label class="sr" for="ms">Subject</label>${sel('ms', Object.values(C.subjects).map(x => [x.name, x.name]).concat([['Spanish', 'Spanish'], ['Geography', 'Geography'], ['Further Maths', 'Further Maths']]))}<label class="sr" for="md">Date</label><input type="date" id="md" style="border:1px solid var(--line);border-radius:11px;padding:.5rem .7rem;background:var(--card)"><button class="btn" id="ma">Add</button></div></div>
        <h2>Your progress</h2><div class="card"><p class="small">Everything is saved in this browser and nowhere else. Save a backup every week or so. To move between your computer and phone, save a backup on one and load it on the other: the two get joined together, and nothing is wiped.</p><div class="row"><button class="btn go" id="ex">Save a backup</button><button class="btn" id="im">Load a backup</button><input type="file" id="fi" accept=".json,application/json" hidden></div><p id="msg" class="small" role="status" style="margin:.7rem 0 0">${D().backupAt ? 'Last backup: ' + nice(P.iso(new Date(D().backupAt))) : 'No backup yet.'}</p></div>`);
      const set = (k, v) => { s[k] = v; s.at = Date.now(); S.save(); look(); };
      $('#mn').onchange = e => set('minutes', +e.target.value); $('#fin').onchange = e => { if (e.target.value) set('finish', e.target.value); }; $('#th').onchange = e => set('theme', e.target.value); $('#sz').onchange = e => set('size', e.target.value);
      $('#mic').onchange = e => set('mic', e.target.value === 'off' ? false : null); $$('[data-off]').forEach(b => { b.onclick = () => { const i = +b.dataset.off, on = !s.off.includes(i); set('off', on ? s.off.concat(i) : s.off.filter(x => x !== i)); b.setAttribute('aria-pressed', on); }; });
      $('#ma').onclick = () => { if ($('#md').value) { set('mocks', s.mocks.concat({ name: $('#ms').value, date: $('#md').value }).sort((a, b) => a.date < b.date ? -1 : 1)); V.settings(); } }; $$('[data-rm]').forEach(b => { b.onclick = () => { set('mocks', s.mocks.filter((m, i) => i !== +b.dataset.rm)); V.settings(); }; });
      $('#ex').onclick = () => { download(); $('#msg').textContent = C.install.ios ? 'Choose “Save to Files” or send it to your computer.' : 'Backup saved to your downloads.'; }; $('#im').onclick = () => $('#fi').click();
      $('#fi').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { S.importText(await f.text()); look(); V.settings(); $('#msg').textContent = 'Backup joined with what was already here. Nothing was lost.'; } catch (x) { $('#msg').textContent = 'That file isn’t a Crux backup, so nothing was changed. Look for one called crux-backup.'; } e.target.value = ''; };
    },
    finished(r, full, boss) {
      const d = dayData(), first = D().log.filter(l => ['sess', 'five', 'lesson', 'boss'].includes(l.k) && l.secs !== undefined).length === 1, m = Math.max(1, Math.round(r.secs / 60));
      const m2 = page('today', `<div class="end"><h1>${r.kind === 'boss' && boss ? 'The crux' : esc(C.voice.say(full ? 'done' : 'part'))}</h1>${boss}${rings(d)}${keys(d)}
        <p class="lead" style="margin-inline:auto">${m} ${m === 1 ? 'minute' : 'minutes'}${!r.total ? '' : r.right * 2 >= r.total ? `, ${r.right} of ${r.total} right first time` : `, ${r.total} questions tackled. A tough set, and that’s where the learning is`}${r.fixed ? `, ${r.fixed} fixed on the second go` : ''}.</p>${r.learned.length ? `<p><b>New today:</b> ${r.learned.map(esc).join(', ')}</p>` : ''}
        <div class="row" style="margin-top:1.2rem"><button class="btn go big" id="ok">Done</button></div>${first ? '<p class="small" style="margin-top:1.4rem">If you like, set your finish time and days off. <button class="btn quiet" data-go="settings" style="padding:.2rem;min-height:0;text-decoration:underline">Open Settings</button></p>' : ''}</div>`);
      $('#ok', m2).onclick = () => V.today(); $$('[data-go]', m2).forEach(b => { b.onclick = () => V[b.dataset.go](); });
    },
    formulas(s) {
      const el = $('#sheet'), back = document.activeElement; el.hidden = false; el.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="Formula sheet"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Formula sheet</h2><button class="btn" id="cl">Close</button></div><p class="small">You get one like this in the exam. The skill is picking the right one.</p><ul class="list">${C.sheet[s].map(f => `<li><span>${f[0]}</span><span class="m" style="text-align:right">${show(f[1])}</span></li>`).join('')}</ul></div>`;
      const close = () => { el.hidden = true; el.innerHTML = ''; document.removeEventListener('keydown', key); if (back) back.focus(); }, key = e => { if (e.key === 'Escape') close(); if (e.key === 'Tab') { e.preventDefault(); $('#cl').focus(); } }; document.addEventListener('keydown', key); el.onclick = e => { if (e.target === el) close(); }; $('#cl').onclick = close; $('#cl').focus();
    }
  };
  const memory = s => { if (!s) return ''; if (!s.due) return 'Learned'; const n = P.diff(X.today(), s.due); return s.st >= 4 ? 'Really solid' : n <= 0 ? 'Ready for a review' : n === 1 ? 'Back tomorrow' : 'Back in ' + n + ' days'; };
  function look() { const s = D().settings, dark = s.theme === 'dark' || (s.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.dataset.size = s.size; }
  function download() {
    D().backupAt = Date.now(); S.save(); const nm = 'crux-backup-' + X.today() + '.json';
    /* Home-screen apps on iPhone can't download, so hand the file to the Share sheet (Save to Files, AirDrop) */
    if (C.install.ios && navigator.canShare) { const f = new File([S.exportText()], nm, { type: 'application/json' }); if (navigator.canShare({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([S.exportText()], { type: 'application/json' })); a.download = nm; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  C.screens = V;
  S.load(); look(); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', look);
  document.addEventListener('visibilitychange', () => { if (C.run && !document.hidden) C.run.last = Date.now(); });
  V.today();
})(window);
