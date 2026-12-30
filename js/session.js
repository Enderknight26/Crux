/* A session: builds today's plan, runs it in short blocks, saves after every answer. */
(function (root) {
  'use strict';
  const C = root.Crux, P = C.plan, S = C.store, { $, $$, esc, mathsLine } = C.q, { show, text, kinds } = C.maths;
  const STEPS = ['try', 'idea', 'worked', 'turn', 'explain', 'exam'], TURN = 3, BLOCK = 300;
  const now = () => new Date(), today = () => P.iso(now());
  const D = () => S.data, lessonState = id => D().lessons[id] || { step: 0, done: null };
  const learned = () => C.topics.flatMap(t => t.lessons).filter(l => D().skills[l.id]);
  const gen = (skill, avoid) => { const l = C.find.lesson(skill), g = l.gens.filter(x => x !== avoid), id = g[Math.floor(Math.random() * g.length)]; return { id, q: C.gens[id].make(Math.random), l }; };

  function minutes() { const s = D().settings; if (s.minutes) return s.minutes; const p = D().plan || { wd: 10, we: 10 }; return P.weekend(today()) ? p.we : p.wd; }
  function day() { const d = D().days[today()] = D().days[today()] || { by: {}, secs: 0, goal: null, done: { review: 0, learn: 0, exam: 0 } }; return d; }
  function nextLesson() {
    for (const t of C.topics) { if (!P.newAllowed(C.subjects[t.subject].papers, today())) continue; const l = t.lessons.find(x => !lessonState(x.id).done); if (l) return Object.assign({ topic: t }, l); }
    return null;
  }
  /* Decide what today holds. short = "Just 5 minutes". */
  function build(mins) {
    const sh = P.shares(today()), secs = mins * 60, q = [], sk = D().skills, have = learned();
    const due = P.pickDue(sk, today(), Math.max(1, Math.round(secs * sh.review / 60))), nl = nextLesson();
    const w = C.topics.find(t => t.warm); if (w) q.push({ k: 'warm', gen: w.warm[Math.floor(Math.random() * w.warm.length)], ring: due.length || have.length ? null : 'review' });
    due.forEach(id => q.push({ k: 'review', skill: id, ring: 'review' }));
    if (!due.length && have.length && !nl) q[0].ring = 'review';
    if (!due.length && have.length && nl) q[0].ring = 'review';
    if (nl) {
      const t = D().topics[nl.topic.id] || {}, started = nl.topic.lessons.some(l => lessonState(l.id).step || lessonState(l.id).done);
      if (!t.studied && !started) q.push({ k: 'studied', topic: nl.topic.id }); else lessonSteps(q, nl.id);
    } else if (have.length) {
      have.slice().sort((a, b) => P.priority(sk[b.id].due ? sk[b.id] : Object.assign({ due: today() }, sk[b.id]), today()) - P.priority(sk[a.id].due ? sk[a.id] : Object.assign({ due: today() }, sk[a.id]), today())).slice(0, 3).forEach(l => q.push({ k: 'weak', skill: l.id, ring: 'learn' }));
    }
    const ex = nextExam(); if (ex && (mins >= 15 || !nl)) q.push({ k: 'exam', id: ex, ring: 'exam' });
    if (sh.exam >= .4 && mins >= 15) { const e2 = nextExam(ex); if (e2) q.push({ k: 'exam', id: e2, ring: 'exam' }); }
    return q;
  }
  function lessonSteps(q, id) { for (let s = lessonState(id).step; s < STEPS.length; s++) q.push({ k: 'lesson', id, step: s, ring: STEPS[s] === 'exam' ? 'exam' : 'learn' }); }
  function nextExam(not) {
    const all = C.topics.flatMap(t => t.exams).filter(e => e.id !== not && e.skills.every(s => D().skills[s]) && P.newAllowedForPractice(e, today())), seen = e => D().exams[e.id];
    all.sort((a, b) => { const x = seen(a), y = seen(b); return !x && y ? -1 : x && !y ? 1 : !x ? 0 : (x.got / x.of) - (y.got / y.of) || (x.last < y.last ? -1 : 1); });
    const e = all.find(e => !seen(e) || P.diff(seen(e).last, today()) >= 7); return e ? e.id : null;
  }
  P.newAllowedForPractice = (e, d) => { const t = C.topics.find(t => t.exams.includes(e)); return C.find.lastExam(t.subject) >= d; };

  let run = null;
  function start(kind, arg) {
    const mins = kind === 'five' ? 5 : minutes(); let q;
    if (kind === 'lesson') { q = []; lessonState(arg).done ? again(q, arg) : lessonSteps(q, arg); }
    else if (kind === 'boss') q = bossQueue(arg);
    else q = build(mins);
    const d = day();
    const goal = { review: 0, learn: 0, exam: 0 }; q.forEach(a => { if (a.ring) goal[a.ring]++; });
    if (!d.goal && (kind === 'today' || kind === 'five')) d.goal = { review: Math.max(1, goal.review), learn: Math.min(5, goal.learn || 5), exam: 1 };
    run = { kind, arg, q, i: 0, mins, secs: 0, block: 0, last: Date.now(), wrongRun: 0, right: 0, total: 0, fixed: 0, learned: [], planned: kind === 'today', full: false };
    C.run = run; S.save(); step();
  }
  const again = (q, id) => { for (let i = 0; i < 4; i++) q.push({ k: 'weak', skill: id, ring: 'learn' }); };
  function bossQueue(tid) { const t = C.find.topic(tid), q = t.lessons.map(l => ({ k: 'boss', skill: l.id })); q.push({ k: 'boss', skill: t.lessons[Math.floor(Math.random() * t.lessons.length)].id }); for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; } return q; }

  /* Count only time he is really there: a gap over two minutes counts as two. */
  function clock() { const t = Date.now(), s = Math.min(120, Math.max(0, (t - run.last) / 1000)); run.last = t; run.secs += s; run.block += s; const d = day(), me = D().dev; d.by = d.by || {}; d.by[me] = Math.round((d.by[me] || 0) + s); d.secs = Object.values(d.by).reduce((a, b) => a + b, 0); }
  function credit(ring) { if (ring) day().done[ring]++; }
  function finishItem(a) { clock(); credit(a.ring); run.i++; S.save(); step(true); }

  function frame(html) {
    C.speech.stop();
    const pct = run.q.length ? Math.round(100 * run.i / run.q.length) : 100;
    $('#bar').innerHTML = `<div class="top"><button class="x" id="stop">Stop here</button><div class="track" role="progressbar" aria-label="Session progress" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>${C.sheet.maths ? '<button class="x" id="fs">Formulas</button>' : ''}</div>`;
    $('#stop').onclick = () => { clock(); end(false); }; const fs = $('#fs'); if (fs) fs.onclick = () => C.screens.formulas('maths');
    const m = $('#main'); m.innerHTML = '<div id="stage">' + html + '</div>'; window.scrollTo(0, 0); return $('#stage');
  }
  function step(moved) {
    if (run.i >= run.q.length) return end(true);
    if (moved && run.kind !== 'boss' && run.block >= BLOCK) return breather();
    const a = run.q[run.i]; ({ warm, review, weak: review, boss: review, studied, check: quickCheck, lesson, exam })[a.k](a); run.last = Date.now();
  }
  function breather() {
    run.block = 0; const left = run.q.length - run.i, over = run.secs >= run.mins * 60, a = run.q[run.i], mid = a.k === 'lesson' && a.step > 0;
    const b = frame(`<div class="end"><h1>${over ? 'That’s your time' : 'Quick breather'}</h1><p class="lead" style="margin-inline:auto">${over ? 'You’ve done today’s minutes. Stop here if you like, or carry on.' : 'Shake your arms out. Everything so far is saved.'}${mid ? ' You’re partway through a lesson, and it’ll wait for you.' : ''}</p><div class="row"><button class="btn go big" id="on">Keep going</button><button class="btn big" id="off">Stop here</button></div><p class="small" style="margin-top:1rem">${left === 1 ? 'One thing left.' : left + ' short bits left.'}</p></div>`);
    if (over) run.full = true;
    $('#on', b).onclick = () => { run.last = Date.now(); step(); }; $('#off', b).onclick = () => end(over); $('#on', b).focus({ preventScroll: true });
  }

  /* ---- question steps ---- */
  function record(skill, genId, r, how) {
    run.total++; if (r.ok) { run.right++; run.wrongRun = 0; } else run.wrongRun++; if (r.fixed) run.fixed++;
    if (skill) { const t = C.find.lesson(skill).topic, old = D().skills[skill] || {}; const s = P.answer(old, r.ok, r.conf, today(), C.find.lastExam(t.subject)); D().skills[skill] = s; if (s.hard && s.run >= 4) s.ask = true; }
    S.log({ k: 'q', s: skill || null, g: genId, how, ok: r.ok ? 1 : 0, c: r.conf, fx: r.fixed ? 1 : undefined, slip: r.slip || undefined });
  }
  const opts = (skill, lesson, extra) => Object.assign({ lesson, rough: () => run.wrongRun >= 2, isHard: () => skill && D().skills[skill] && D().skills[skill].hard, onHard: skill && D().skills[skill] ? () => { const s = D().skills[skill]; s.hard = !s.hard; s.hardAt = Date.now(); if (s.hard && s.due) s.due = P.add(today(), 1) < s.due ? P.add(today(), 1) : s.due; s.ask = false; S.save(); } : null }, extra);
  function warm(a) { const q = C.gens[a.gen].make(Math.random); C.q.ask(frame(''), q, opts(null, null, { kick: '<b>Warm-up</b>', noSlip: false, onDone: r => { record(null, a.gen, r, 'warm'); finishItem(a); } })); }
  function review(a) {
    const g = gen(a.skill, run.lastGen); run.lastGen = g.id; const name = { review: 'Review', weak: 'Practice', boss: 'The crux' }[a.k];
    C.q.ask(frame(''), g.q, opts(a.skill, g.l, { kick: `<b>${name}</b> ${esc(g.l.topic.title)}`, hints: a.k !== 'boss', sched: true, onDone: r => { record(a.skill, g.id, r, a.k); if (a.k === 'boss') run.boss = (run.boss || 0) + (r.ok ? 1 : 0); const s = D().skills[a.skill]; if (s.ask) { s.ask = false; if (r.ok) return unhard(a, s); } finishItem(a); } }));
  }
  function unhard(a, s) { const b = frame(`<h1>Still hard?</h1><p class="lead">You marked this one as hard, but you’ve got it right ${s.run} times in a row.</p><div class="row"><button class="btn go" id="y">Take the mark off</button><button class="btn" id="n">Leave it on</button></div>`); $('#y', b).onclick = () => { s.hard = false; s.hardAt = Date.now(); finishItem(a); }; $('#n', b).onclick = () => finishItem(a); }

  /* ---- "have you done this at school?" and the quick check ---- */
  function studied(a) {
    const t = C.find.topic(a.topic), b = frame(`<p class="kick"><b>New topic</b></p><h1>${esc(t.full)}</h1><p class="lead">Have you done this at school? It just tells me where to start.</p><div class="row"><button class="btn go" data-v="yes">Yes, done it</button><button class="btn" data-v="no">Not yet</button><button class="btn" data-v="unsure">Not sure</button></div>`);
    $$('[data-v]', b).forEach(x => { x.onclick = () => { const v = x.dataset.v; D().topics[t.id] = Object.assign({}, D().topics[t.id], { studied: v, at: Date.now() }); clock(); run.q.splice(run.i, 1);
      if (v === 'yes') { const c = t.lessons.filter(l => !lessonState(l.id).done).map(l => ({ k: 'check', skill: l.id, ring: 'learn' })); run.q.splice(run.i, 0, ...c); if (c.length) c[c.length - 1].end = t.id; }
      else { const q = []; lessonSteps(q, t.lessons.find(l => !lessonState(l.id).done).id); run.q.splice(run.i, 0, ...q); } S.save(); step(); }; });
  }
  function quickCheck(a) {
    const l = C.find.lesson(a.skill), q = C.gens[l.gens[0]].make(Math.random);
    C.q.ask(frame(''), q, opts(a.skill, l, { kick: `<b>Quick check</b> ${esc(l.title)}`, hints: false, noSlip: true, onDone: r => {
      if (r.ok && r.conf > 1) { record(a.skill, l.gens[0], r, 'check'); D().lessons[l.id] = { step: 6, done: today() }; run.known = (run.known || 0) + 1; }
      else { run.total++; S.log({ k: 'q', s: l.id, g: l.gens[0], how: 'check', ok: r.ok ? 1 : 0, c: r.conf }); }
      if (a.end) { const nl = C.find.topic(a.end).lessons.find(x => !lessonState(x.id).done); if (nl) { const more = []; lessonSteps(more, nl.id); run.q.splice(run.i + 1, 0, ...more); } }
      finishItem(a); } }));
  }

  /* ---- lesson: try, idea, worked example, his turn, explain back, exam version ---- */
  function lesson(a) {
    const l = C.find.lesson(a.id), k = STEPS[a.step], kick = `<b>New</b> ${esc(l.title)}`;
    const done = () => { const s = D().lessons[l.id] = Object.assign({ step: 0, done: null }, D().lessons[l.id]); s.step = Math.max(s.step, a.step + 1); if (s.step >= STEPS.length && !s.done) { s.done = today(); run.learned.push(l.title); S.log({ k: 'lesson', s: l.id }); } finishItem(a); };
    if (k === 'try') return C.q.ask(frame(''), l.tryIt, opts(null, null, { kick: kick + ' · Try first', noSlip: true, onDone: r => { S.log({ k: 'try', s: l.id, ok: r.ok ? 1 : 0 }); done(); } }));
    if (k === 'idea') { const b = frame(`<p class="kick">${kick} · The idea</p><h1>${esc(l.title)}</h1><div class="card">${text(l.idea)}${l.pic}<p class="hint" style="margin-bottom:0">${text(l.term)}</p></div><button class="btn go" id="go">Show me one worked out</button>`); $('#go', b).onclick = done; return; }
    if (k === 'worked') return workedStep(l, kick, done);
    if (k === 'turn') return turn(l, kick, done, 0, a);
    if (k === 'explain') return explain(l, kick, done);
    examQ(l.exam, kick + ' · Exam version', done);
  }
  function workedStep(l, kick, done) {
    let n = 0; const b = frame(`<p class="kick">${kick} · Worked example</p><p class="ask">${/=/.test(l.worked.q) ? 'Solve' : 'Factorise'}</p>${mathsLine(l.worked.q)}<ol class="steps" id="st"></ol><div class="row" style="margin-top:1rem"><button class="btn go" id="go">First step</button></div>`);
    $('#go', b).onclick = () => { if (n < l.worked.steps.length) { const s = l.worked.steps[n++]; $('#st', b).insertAdjacentHTML('beforeend', `<li>${text(s[0])}<span class="why">${text(s[1])}</span></li>`); $('#go', b).textContent = n < l.worked.steps.length ? 'Next step' : 'Now one with gaps'; $('#go', b).scrollIntoView({ block: 'nearest' }); } else fade(l, kick, done); };
  }
  function fade(l, kick, done) {
    clock(); let gaps = [], miss = 0;
    const b = frame(`<p class="kick">${kick} · Fill the gaps</p><p class="ask">${/=/.test(l.fade.q) ? 'Solve' : 'Factorise'}</p>${mathsLine(l.fade.q)}<div class="card">${l.fade.lines.map(ln => `<div class="fill">${ln.map((p, i) => i % 2 ? `<input data-g="${gaps.push(p) - 1}" inputmode="text" autocomplete="off" aria-label="Gap ${gaps.length}">` : esc(p)).join('')}</div>`).join('')}</div><div id="out"></div><div class="row"><button class="btn go" id="go">Check</button></div>`);
    C.speech.attach($('.card', b), $$('[data-g]', b), 'number');
    const go = () => { let all = true; C.speech.stop(); $$('[data-g]', b).forEach(i => { const v = i.value.trim().replace(/[−–]/g, '-').replace(/\s/g, ''), ok = v !== '' && Number(v) === Number(gaps[i.dataset.g]); i.classList.toggle('yes', ok); i.classList.toggle('no', !ok); i.setAttribute('aria-invalid', !ok); if (!ok) all = false; });
      if (all) { $('#out', b).innerHTML = `<div class="fb ok"><h3>${esc(C.voice.say('right'))}</h3><p>Now you try some on your own.</p></div>`; $$('[data-g]', b).forEach(i => { i.disabled = true; }); $('#go', b).textContent = 'My turn'; $('#go', b).onclick = done; $('#go', b).focus(); return; }
      if (++miss >= 2) { $('#out', b).innerHTML = '<div class="fb miss"><h3>Here are the missing bits</h3><p>Read each line through once before you carry on.</p></div>'; $$('[data-g]', b).forEach(i => { if (i.classList.contains('no')) i.value = gaps[i.dataset.g].replace('-', '−'); i.disabled = true; }); $('#go', b).textContent = 'My turn'; $('#go', b).onclick = done; }
      else { $('#out', b).innerHTML = '<p class="tip">The amber boxes need another look.</p>'; C.q.say('Some gaps need another look'); } };
    $('#go', b).onclick = go; $$('[data-g]', b).forEach((i, n, a) => { i.onkeydown = e => { if (e.key === 'Enter') { a[n + 1] ? a[n + 1].focus() : $('#go', b).click(); } }; });
  }
  function turn(l, kick, done, n, a) {
    const id = l.gens[n % l.gens.length], q = C.gens[id].make(Math.random);
    C.q.ask(frame(''), q, opts(l.id, l, { kick: `${kick} · Your turn, ${n + 1} of ${TURN}`, onDone: r => { clock(); a.got = (a.got || 0) + (r.ok ? 1 : 0); run.total++; if (r.ok) { run.right++; run.wrongRun = 0; } else run.wrongRun++; if (r.fixed) run.fixed++;
      S.log({ k: 'q', s: l.id, g: id, how: 'learn', ok: r.ok ? 1 : 0, c: r.conf, fx: r.fixed ? 1 : undefined, slip: r.slip || undefined });
      if (n + 1 < TURN) { S.save(); return turn(l, kick, done, n + 1, a); }
      /* a new skill always comes back tomorrow, however well it went */
      D().skills[l.id] = Object.assign({ st: 0, n: 0, right: 0, wrong: 0 }, D().skills[l.id], { due: P.add(today(), 1), last: today(), st: 0 }); done(); } }));
  }
  function explain(l, kick, done) {
    const b = frame(`<p class="kick">${kick} · Explain it back</p><p class="ask">${text(l.explain.ask)}</p><p class="small">Type it, or just say it out loud. Nobody marks this but you.</p><label class="sr" for="ex">Your explanation</label><textarea id="ex"></textarea><div class="row" style="margin-top:.8rem"><button class="btn go" id="go">Compare</button></div><div id="out"></div>`);
    C.speech.attach($('#ex', b), [$('#ex', b)], 'words');
    $('#go', b).onclick = () => { C.speech.stop(); if ($('.mic', b)) $('.mic', b).hidden = true; $('#go', b).hidden = true; $('#out', b).innerHTML = `<div class="card" style="margin-top:1rem"><h3>One good way to say it</h3><p>${text(l.explain.model)}</p><h3>Did yours say…</h3>${l.explain.points.map((p, i) => `<label class="tick"><input type="checkbox" data-p="${i}"><span>${text(p)}</span></label>`).join('')}</div><button class="btn go" id="nx">Carry on</button>`; $('#nx', b).onclick = () => { S.log({ k: 'explain', s: l.id, got: $$('[data-p]:checked', b).length, of: l.explain.points.length }); done(); }; $('#nx', b).scrollIntoView({ block: 'nearest' }); };
  }

  /* ---- exam question with a mark scheme ---- */
  function exam(a) { examQ(a.id, '<b>Exam question</b>', () => finishItem(a)); }
  function examQ(id, kick, done) {
    const e = C.find.exam(id), p = e.parts[0];
    const b = frame(`<p class="kick">${kick}</p><div class="card"><div style="font-size:1.1rem">${text(e.q)}</div><p class="note small" style="margin:0;text-align:right">(${e.marks} marks)</p></div><p class="small">${e.paper}. Work it out on paper, a line at a time, then type your final answer. No timer.</p><label class="sr" for="ans">Your answer</label><input class="entry" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${p.ph || (p.unit ? 'answer in ' + p.unit : 'your answer')}">${C.q.pad()}<div class="row"><button class="btn go" id="go">Mark it</button><button class="btn quiet" id="no">Stuck. Show me how</button></div><div id="out"></div>`);
    C.q.wirePad(b); C.speech.attach($('.pad', b), [$('#ans', b)], p.kind); const mark = given => {
      let r = { ok: false }; if (given) { if (C.speech.wordy($('#ans', b).value)) $('#ans', b).value = C.speech.toMaths($('#ans', b).value, p.kind); if (!$('#ans', b).value.trim()) { $('#ans', b).focus(); return; } r = kinds[p.kind]($('#ans', b).value, p.want); if (r.bad) { $('#out', b).innerHTML = `<p class="tip">${esc(r.bad)}</p>`; return; } }
      $('#go', b).parentNode.hidden = true; $('.pad', b).hidden = true; C.speech.stop(); if ($('.mic', b)) $('.mic', b).hidden = true; $('#ans', b).disabled = true;
      $('#out', b).innerHTML = `<div class="fb ${r.ok ? 'ok' : 'miss'}"><h3>${r.ok ? 'Your final answer is right' : 'The answer is <span class="m">' + show(p.a) + '</span>' + (p.unit ? ' ' + p.unit : '')}</h3><p>${r.ok ? 'Now check your working would earn every mark.' : 'You can still have earned method marks. Tick what’s on your paper.'}</p></div>
        <div class="card"><h3>Mark scheme</h3><p class="small">M marks are for method, A marks for accuracy. You’re the marker here, so be fair and be honest.</p>${e.scheme.map((s, i) => `<label class="tick"><input type="checkbox" data-m="${i}" ${r.ok ? 'checked' : ''}><span><b>${s[0]}</b>${text(s[1])}</span></label>`).join('')}<p style="margin:.6rem 0 0"><b id="tot"></b></p></div>${e.tip ? `<p class="tip">${text(e.tip)}</p>` : ''}<button class="btn go" id="nx">Carry on</button>`;
      const tot = () => { const g = $$('[data-m]:checked', b).length; $('#tot', b).textContent = g + ' out of ' + e.marks; return g; }; tot(); $$('[data-m]', b).forEach(c => { c.onchange = tot; });
      $('#nx', b).onclick = () => { const g = tot(); D().exams[e.id] = { got: g, of: e.marks, last: today(), n: ((D().exams[e.id] || {}).n || 0) + 1 }; run.total++; if (r.ok) run.right++; S.log({ k: 'exam', e: e.id, got: g, of: e.marks }); done(); };
      $('#out', b).scrollIntoView({ block: 'start' }); C.q.say(r.ok ? 'Correct' : 'Not correct');
    };
    $('#go', b).onclick = () => mark(true); $('#no', b).onclick = () => mark(false); $('#ans', b).onkeydown = ev => { if (ev.key === 'Enter') mark(true); };
  }

  function end(full) {
    const r = run; full = full || r.full; if (!r) return;
    if (r.planned) S.log({ k: 'sess', full: full ? 1 : 0, secs: Math.round(r.secs) }); else S.log({ k: r.kind, secs: Math.round(r.secs) });
    let boss = ''; if (r.kind === 'boss' && r.i >= r.q.length) { const t = D().topics[r.arg] = Object.assign({}, D().topics[r.arg]); const win = r.boss >= r.q.length - 1; t.boss = Math.max(t.boss || 0, r.boss || 0); if (win && !t.topped) { t.topped = today(); S.log({ k: 'topped', t: r.arg }); } boss = `<p class="lead" style="margin-inline:auto">${r.boss || 0} out of ${r.q.length}. ${win ? 'You topped it. That’s the crux done.' : 'You need ' + (r.q.length - 1) + ' to top it. Come back for another attempt whenever you like.'}</p>`; }
    S.save(); C.screens.finished(r, full, boss); run = null; C.run = null;
  }
  C.session = { start, build, minutes, day, today, now, lessonState, nextLesson, learned, STEPS };
})(window);
