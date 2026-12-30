/* Speaking answers. toMaths turns words into typed maths; the rest runs the microphone. Nothing is ever submitted by voice. */
(function (root) {
  'use strict';
  const C = root.Crux = root.Crux || {};
  const ONES = { zero: 0, nought: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, tree: 3, four: 4, for: 4, fore: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const WORDS = { plus: '+', add: '+', positive: '', minus: '-', negative: '-', subtract: '-', take: '-', times: '*', multiplied: '*', lots: '*', over: '/', divided: '/', equals: '=', equal: '=', squared: '^2', square: '^2', cubed: '^3', x: 'x', ex: 'x', eggs: 'x', axe: 'x', or: ',', comma: ',', open: '(', close: ')', closed: ')', bracket: 'B', brackets: 'B', all: 'ALL', and: 'AND', point: 'PT', hundred: 'H', thousand: 'K', half: 'HALF', halves: 'HALF', thirds: '/3', third: '/3', quarters: '/4', quarter: '/4', fifths: '/5' };
  const isN = t => typeof t === 'number';

  function numbers(t) { // 20,8 -> 28 · 4,K,6,H -> 4600 · 1,PT,5 -> 1.5
    const out = [];
    for (let i = 0; i < t.length; i++) {
      if (!isN(t[i].n)) { out.push(t[i].s); continue; }
      let total = 0, cur = t[i].n, tens = t[i].tens, big = false;
      while (i + 1 < t.length) {
        const a = t[i + 1], b = t[i + 2];
        if (a.s === 'H') { cur *= 100; tens = false; big = true; i++; }
        else if (a.s === 'K') { total += cur * 1000; cur = 0; tens = false; big = true; i++; }
        else if (isN(a.n) && a.word && ((tens && a.n > 0 && a.n < 10) || big)) { cur += a.n; tens = a.tens; if (!tens) big = false; i++; }
        else if (a.s === 'AND' && big && b && isN(b.n)) i++;
        else if (a.s === 'PT' && b && isN(b.n)) { let d = ''; i++; while (t[i + 1] && isN(t[i + 1].n)) d += t[++i].n; cur = Number((total + cur) + '.' + d); total = 0; break; }
        else break;
      }
      out.push(total + cur);
    }
    return out;
  }
  function brackets(t) { // a bare "bracket" opens or closes, whichever makes sense
    const out = []; let deep = 0;
    t.forEach((k, i) => {
      if (k === 'B') { if (!deep) { if (i === t.length - 1) return; out.push('('); deep++; } else { out.push(')'); deep--; const n = t[i + 1]; if (n === 'x' || (isN(n) && t[i + 2] === 'x')) { out.push('('); deep++; } } return; }
      if (k === '(') deep++; if (k === ')') { if (!deep) return; deep--; } out.push(k);
    });
    while (deep-- > 0) out.push(')'); return out;
  }
  function group(t) { // no brackets spoken: "x plus 3 x plus 4" -> (x+3)(x+4)
    const segs = [[]];
    t.forEach((k, i) => { let s = segs[segs.length - 1]; if (k === '*') { segs.push([]); return; } const p = s[s.length - 1], start = k === 'x' ? !isN(p) || s[s.length - 2] === '+' || s[s.length - 2] === '-' : isN(k) && t[i + 1] === 'x'; if (start && s.includes('x') && p !== '+' && p !== '-') { s = []; segs.push(s); } s.push(k); });
    const real = segs.filter(s => s.length); if (real.length < 2) return t;
    return [].concat(...real.map(s => s.slice(1).some(k => k === '+' || k === '-') ? ['(', ...s, ')'] : s));
  }
  function toMaths(said, kind) {
    const raw = String(said).toLowerCase().replace(/[−–—]/g, '-').replace(/×/g, ' * ').replace(/÷/g, ' / ').replace(/²/g, '^2').replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/twenty-|thirty-|forty-|fifty-|sixty-|seventy-|eighty-|ninety-/g, m => m.slice(0, -1) + ' ')
      .replace(/to the power (of )?/g, ' ^ ').replace(/take away/g, ' minus ').replace(/(times|multiplied|divided) by/g, '$1').replace(/lots of/g, 'lots').replace(/is equal to|equal to/g, 'equals').replace(/(open|close|closed) (the )?(brackets?|parenthes[ie]s)/g, '$1').replace(/parenthes[ie]s/g, 'bracket').replace(/ and (a )?half/g, ' point 5').replace(/\ba half\b/g, '1 half');
    const t = []; (raw.match(/\d+(\.\d+)?|\^\s*\d+|[a-z]+|[-+*/=(),;]/g) || []).forEach(w => {
      if (/^\d/.test(w)) return t.push({ n: Number(w) }); if (w[0] === '^') return t.push({ s: '^' + w.slice(1).trim() }); if (/^[-+*/=(),;]$/.test(w)) return t.push({ s: w === ';' ? ',' : w });
      if (w in ONES) return t.push({ n: ONES[w], word: true }); if (w in TENS) return t.push({ n: TENS[w], word: true, tens: true }); if (WORDS[w]) t.push({ s: WORDS[w] });
    });
    let k = numbers(t).map((s, i, a) => s === 'HALF' ? (isN(a[i - 1]) ? '/2' : '1/2') : s === 'AND' ? (kind === 'roots' ? ',' : null) : s).filter(s => s !== null && s !== 'H' && s !== 'K' && s !== 'PT');
    const all = k.indexOf('ALL'); if (all >= 0) { const sq = k[all + 1]; k = /^\^/.test(sq) && !k.includes('(') && !k.includes('B') ? ['(', ...k.slice(0, all), ')', sq, ...k.slice(all + 2)] : k.filter(s => s !== 'ALL'); }
    k = brackets(k); if (kind === 'factor' && !k.includes('(') && !k.some(s => /^\^/.test(s))) k = group(k);
    return k.filter((s, i) => !(s === ',' && (i === 0 || i === k.length - 1 || k[i - 1] === ','))).join(' ').replace(/ ?\^2/g, '²').replace(/ (\^\d+)/g, '$1').replace(/(\d) x/g, '$1x').replace(/\( /g, '(').replace(/ \)/g, ')').replace(/\) \(/g, ')(').replace(/(\d|x) \(/g, '$1(').replace(/ ?\/ ?/g, '/').replace(/ ,/g, ',').replace(/(^|, |= |\()- /g, '$1-').replace(/-/g, '−').trim();
  }
  /* Typed or keyboard-dictated words count too. Ordinary typing is left alone. */
  const wordy = s => /\b(plus|minus|negative|equals?|squared|times|over|brackets?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|half|halves)\b/i.test(s);
  C.speech = { toMaths, wordy };
  if (typeof module !== 'undefined') module.exports = C;
  if (typeof document === 'undefined') return;

  const Rec = () => root.SpeechRecognition || root.webkitSpeechRecognition;
  let live = null;
  C.speech.stop = () => { if (live) { const r = live; live = null; try { r.abort(); } catch (e) { /* already stopped */ } } };
  const PROBLEM = { 'not-allowed': 'The microphone is blocked. Allow it for this page in your browser’s settings, or just type.', 'service-not-allowed': 'Speech isn’t allowed in this browser. The mic on your phone’s keyboard still works, or just type.', 'no-speech': 'I didn’t hear anything. Tap the mic and try again.', 'audio-capture': 'I can’t find a microphone.', network: 'Speech needs the internet in this browser. You can still type.' };
  const ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  /* Adds a mic button. after: element to follow. inputs: boxes it can fill. kind: 'words' keeps speech as it is. */
  C.speech.attach = (after, inputs, kind) => {
    if (!Rec() || C.store.data.settings.mic === false) return;
    after.insertAdjacentHTML('afterend', `<div class="mic"><button type="button" class="btn" aria-pressed="false">${ICON}<span>Say it</span></button><p class="small" role="status"></p></div>`);
    const box = after.nextElementSibling, b = box.querySelector('button'), label = b.querySelector('span'), note = box.querySelector('p'); let target = inputs[0];
    inputs.forEach(i => i.addEventListener('focus', () => { target = i; }));
    const idle = msg => { b.setAttribute('aria-pressed', 'false'); label.textContent = 'Say it'; if (msg !== undefined) note.textContent = msg; };
    async function listen() {
      const R = Rec(), r = new R(); let heard = '', failed = '';
      if (inputs.length > 1 && target.value) target = inputs.find(i => !i.value && !i.disabled) || target;
      const into = target, before = into.value.trim();
      live = r; r.lang = 'en-GB'; r.interimResults = true; r.continuous = kind === 'words'; r.maxAlternatives = 1;
      b.setAttribute('aria-pressed', 'true'); label.textContent = 'Stop listening'; note.textContent = 'Listening…';
      /* Newer Chrome can do this on the device itself. Use that when it's ready. */
      try { if (R.available && 'processLocally' in r && await R.available({ langs: ['en-GB'], processLocally: true }) === 'available') r.processLocally = true; } catch (e) { /* not offered */ }
      if (live !== r) return idle('');
      r.onresult = e => { if (into.disabled || !into.isConnected) return; heard = Array.from(e.results).map(x => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); into.value = kind === 'words' ? (before ? before + ' ' : '') + heard : toMaths(heard, kind); into.dispatchEvent(new Event('input', { bubbles: true })); };
      r.onerror = e => { failed = e.error === 'aborted' ? '' : PROBLEM[e.error] || 'The mic stopped. Try again, or just type.'; };
      r.onend = () => { if (live === r) live = null; if (!b.isConnected) return; idle(failed || (!heard ? PROBLEM['no-speech'] : kind === 'words' ? 'Got it. You can fix any words by typing.' : into.value ? `I heard “${heard}”. Check the box, then submit.` : `I heard “${heard}”, but couldn’t turn that into maths. Try again, or type it.`)); };
      try { r.start(); } catch (e) { live = null; idle('The mic couldn’t start. Try again, or just type.'); }
    }
    b.onclick = () => {
      if (live) { live.stop(); return; }
      if (C.store.data.settings.mic === true) return listen();
      note.innerHTML = 'Your browser turns speech into text. Some browsers, like Chrome, send the sound to their own servers to do it. Crux never records or keeps it. <button type="button" class="btn quiet" data-ok>OK, use the mic</button><button type="button" class="btn quiet" data-no>No thanks</button>';
      const set = v => { const s = C.store.data.settings; s.mic = v; s.at = Date.now(); C.store.save(); };
      note.querySelector('[data-ok]').onclick = () => { set(true); listen(); }; note.querySelector('[data-no]').onclick = () => { set(false); box.remove(); C.q.say('Mic turned off. You can turn it on in Settings.'); };
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
