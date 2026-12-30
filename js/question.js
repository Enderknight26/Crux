/* Draws one question, marks it, and reports back. */
(function (root) {
  'use strict';
  const C = root.Crux, { show, text, kinds } = C.maths;
  const $ = (s, e) => (e || document).querySelector(s), $$ = (s, e) => [...(e || document).querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mathsLine = s => '<div class="maths">' + show(s) + '</div>';
  const SLIPS = ['Sign slip', 'Arithmetic', 'Misread it', 'Copied it wrong', 'Forgot how', 'Never got it'];
  const say = s => { $('#live').textContent = ''; setTimeout(() => { $('#live').textContent = s; }, 60); };

  const pad = () => '<div class="pad" aria-label="Maths keys">' + ['x', '²', '(', ')', '+', '−', '/'].map(k => `<button type="button" data-key="${k}" aria-label="${{ '²': 'squared', '(': 'open bracket', ')': 'close bracket', '−': 'minus', '/': 'divide' }[k] || k}">${k}</button>`).join('') + '</div>';
  function wirePad(box) {
    let last = $('.entry', box);
    box.addEventListener('focusin', e => { if (e.target.matches('input')) last = e.target; });
    $$('[data-key]', box).forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => { if (!last) return; const a = last.selectionStart, z = last.selectionEnd, v = last.value; last.value = v.slice(0, a) + b.dataset.key + v.slice(z); last.focus({ preventScroll: true }); last.setSelectionRange(a + 1, a + 1); last.dispatchEvent(new Event('input', { bubbles: true })); }; });
  }

  /* o: {kick, skill, lesson, hints, noSlip, rough(), onDone(result)} */
  function ask(box, q, o) {
    let tries = 0, conf = 0, picked = null, hintN = 0, over = false; const first = { ok: null };
    const place = q.ph || (q.kind === 'factor' ? 'e.g. (x + 2)(x − 5)' : q.kind === 'roots' ? 'e.g. 3, −5' : '');
    box.innerHTML = `${o.kick ? `<p class="kick">${o.kick}</p>` : ''}<p class="ask">${text(q.label)}</p>${q.maths ? mathsLine(q.maths) : ''}
      <div id="q">${q.type === 'input' ? `<label class="sr" for="ans">Your answer</label><input class="entry" id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${place}">${pad()}` :
        `<div class="opts">${(q.type === 'choice' ? q.options.map(p => mathsLine(p.t)) : q.lines.slice(0).map(l => mathsLine(l))).map((h, i) => q.type === 'spot' && i === 0 ? `<div class="line">${h}</div>` : `<button type="button" class="opt" data-i="${i}" aria-pressed="false">${h}</button>`).join('')}</div>`}</div>
      <div id="hints"></div>
      <div id="act"><div class="sure"><p id="sq">How sure are you?</p><div class="set" role="group" aria-labelledby="sq"><button class="btn" data-c="3">Sure</button><button class="btn" data-c="2">Think so</button><button class="btn" data-c="1">Guessing</button></div></div>
      <div class="row" style="margin-top:.7rem">${q.hints && o.hints !== false ? '<button class="btn quiet" id="hint">Give me a hint</button>' : ''}<button class="btn quiet" id="nope">I don’t know this one</button></div></div><div id="out"></div>`;
    const inp = $('#ans', box), sure = $$('[data-c]', box), ready = () => q.type === 'input' ? inp.value.trim() : picked !== null;
    const refresh = () => sure.forEach(b => { b.disabled = !ready(); }); refresh();
    if (inp) { inp.oninput = refresh; inp.onkeydown = e => { if (e.key === 'Enter' && ready()) { e.preventDefault(); tries ? check(conf) : sure[1].focus(); } }; wirePad(box); C.speech.attach($('.pad', box), [inp], q.kind); if (matchMedia('(pointer:fine)').matches) inp.focus({ preventScroll: true }); }
    $$('.opt', box).forEach(b => { b.onclick = () => { if (over) return; picked = +b.dataset.i; $$('.opt', box).forEach(x => x.setAttribute('aria-pressed', x === b)); refresh(); }; });
    sure.forEach(b => { b.onclick = () => check(+b.dataset.c); });
    $('#nope', box).onclick = () => { if (first.ok === null) { first.ok = false; conf = 1; } reveal(false, true); };
    const hb = $('#hint', box); if (hb) hb.onclick = () => { if (hintN < q.hints.length) { $('#hints', box).insertAdjacentHTML('beforeend', `<div class="hint">${text(q.hints[hintN++])}</div>`); say('Hint added'); } hb.textContent = 'Another hint'; if (hintN >= q.hints.length) hb.hidden = true; };

    function judge() {
      if (q.type === 'input' && C.speech.wordy(inp.value)) inp.value = C.speech.toMaths(inp.value, q.kind);
      if (q.type === 'input') return kinds[q.kind](inp.value, q.want);
      return { ok: q.type === 'choice' ? !!q.options[picked].ok : picked === q.wrong };
    }
    function check(c) {
      const r = judge(); if (r.bad) { $('#out', box).innerHTML = `<p class="tip">${esc(r.bad)}</p>`; say(r.bad); inp.focus(); return; }
      tries++; if (first.ok === null) { first.ok = r.ok && hintN < 2; first.right = r.ok; conf = hintN ? Math.min(c, 2) : c; }
      if (r.ok) return reveal(true);
      if (q.type === 'input' && tries < 2) {
        const chk = q.check && r.clue.indexOf('Multiply') !== 0 ? ' ' + text(q.check) : '';
        $('#out', box).innerHTML = `<div class="fb miss"><h3>Not yet</h3><p>${esc(r.clue)}${chk}</p><div class="row"><button class="btn go" id="again">Another go</button><button class="btn" id="showme">Show me</button></div></div>`;
        $('#act', box).hidden = true; say('Not yet. ' + r.clue);
        $('#again', box).onclick = () => { $('#out', box).innerHTML = '<button class="btn go" id="ck">Check it</button> <button class="btn quiet" id="sm2">Show me</button>'; $('#ck', box).onclick = () => { if (ready()) check(conf); }; $('#sm2', box).onclick = () => reveal(false); inp.focus(); inp.select(); };
        $('#showme', box).onclick = () => reveal(false); $('#again', box).focus({ preventScroll: true }); $('#out', box).scrollIntoView({ block: 'nearest' }); return;
      }
      reveal(false);
    }
    function reveal(ok, skipped) {
      over = true; C.speech.stop(); const mic = $('.mic', box); if (mic) mic.hidden = true; const clean = ok && tries === 1, rough = o.rough && o.rough(), line = C.voice.say(clean ? 'right' : ok ? 'fixed' : 'wrong', { rough, hard: o.isHard && o.isHard() });
      $('#act', box).hidden = true; if (inp) inp.disabled = true; $$('[data-key]', box).forEach(b => { b.disabled = true; });
      if (q.type !== 'input') $$('.opt', box).forEach(b => { const i = +b.dataset.i, good = q.type === 'choice' ? q.options[i].ok : i === q.wrong; b.disabled = true; if (good) b.classList.add('yes'); else if (i === picked) b.classList.add('no'); if (good) b.insertAdjacentHTML('beforeend', `<small>✓ ${q.type === 'choice' ? 'This is the right one' : 'The slip is here'}</small>`); else if (q.type === 'choice' && q.options[i].why && (i === picked || !ok)) b.insertAdjacentHTML('beforeend', `<small>${text(q.options[i].why)}</small>`); });
      const L = o.lesson, showSol = !clean || q.type === 'spot', sw = !ok && conf === 3 && !skipped && o.sched;
      $('#out', box).innerHTML = `<div class="fb ${ok ? 'ok' : 'miss'}"><h3>${esc(line)}</h3>${q.type === 'input' && !ok ? `<p>The answer is <span class="m">${show(q.a)}</span></p>` : ''}
        ${showSol ? `<ol class="sol">${q.sol.map(s => `<li>${text(s)}</li>`).join('')}</ol>` : (q.check ? `<p class="small">Habit worth keeping: ${text(q.check.charAt(0).toLowerCase() + q.check.slice(1))}</p>` : '')}
        ${sw ? '<p><b>You were sure about that one</b>, so it’ll come back first. Those are the best ones to catch now.</p>' : ''}</div>
        ${!clean && !skipped && !o.noSlip ? `<p class="small" id="sl" style="margin-bottom:.2rem">What happened? (Tap one if you know.)</p><div class="chips" role="group" aria-labelledby="sl">${SLIPS.map(s => `<button class="chip" data-s="${s}" aria-pressed="false">${s}</button>`).join('')}</div>` : ''}
        ${!ok && L ? '<div class="chips"><button class="chip" data-h="pic">Show me a picture</button><button class="chip" data-h="ex">Show me an example</button><button class="chip" data-h="simple">Explain it simply</button></div><div id="more"></div>' : ''}
        <div class="row"><button class="btn go" id="next">Carry on</button>${o.onHard ? `<button class="btn quiet" id="hard" aria-pressed="${!!o.isHard()}">${o.isHard() ? '★ Marked as hard' : '☆ This is hard'}</button>` : ''}</div>`;
      let slip = null;
      $$('[data-s]', box).forEach(b => { b.onclick = () => { slip = slip === b.dataset.s ? null : b.dataset.s; $$('[data-s]', box).forEach(x => x.setAttribute('aria-pressed', x.dataset.s === slip)); }; });
      $$('[data-h]', box).forEach(b => { b.onclick = () => { $('#more', box).innerHTML = b.dataset.h === 'pic' ? L.pic : b.dataset.h === 'simple' ? `<div class="hint">${text(L.simple)}</div>` : `<div class="card"><p class="maths">${show(L.worked.q)}</p>${worked(L)}</div>`; }; });
      const hd = $('#hard', box); if (hd) hd.onclick = () => { o.onHard(); hd.textContent = o.isHard() ? '★ Marked as hard' : '☆ This is hard'; hd.setAttribute('aria-pressed', !!o.isHard()); };
      $('#next', box).onclick = () => o.onDone({ ok: !!first.ok, fixed: ok && !first.ok && !skipped, conf, slip, tries, skipped: !!skipped, hints: hintN });
      $('#next', box).focus({ preventScroll: true }); $('#out', box).scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); say(line);
    }
  }
  const worked = L => `<ol class="steps">${L.worked.steps.map(s => `<li>${text(s[0])}<span class="why">${text(s[1])}</span></li>`).join('')}</ol>`;
  C.q = { ask, esc, $, $$, mathsLine, worked, wirePad, pad, say, SLIPS };
})(window);
