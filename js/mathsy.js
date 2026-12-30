/* Maths helpers: reading typed answers, checking them, and showing maths neatly. */
(function (root) {
  'use strict';
  const C = root.Crux = root.Crux || {};

  function clean(s) {
    return String(s).toLowerCase()
      .replace(/[−–—]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/')
      .replace(/²/g, '^2').replace(/³/g, '^3').replace(/\s+/g, '');
  }
  /* Small expression reader: numbers, one letter, + - * / ^, brackets, implied multiplication. */
  function parse(src) {
    const s = clean(src); let i = 0;
    const fail = () => { throw new Error('unreadable'); };
    function expr() {
      let n = term();
      while (s[i] === '+' || s[i] === '-') { const op = s[i++]; n = { op, a: n, b: term() }; }
      return n;
    }
    function term() {
      let n = unary();
      for (;;) {
        if (s[i] === '*' || s[i] === '/') { const op = s[i++]; n = { op, a: n, b: unary() }; }
        else if (i < s.length && /[0-9a-z(.]/.test(s[i])) n = { op: '*', a: n, b: power() };
        else return n;
      }
    }
    function unary() {
      if (s[i] === '-') { i++; return { op: 'neg', a: unary() }; }
      if (s[i] === '+') { i++; return unary(); }
      return power();
    }
    function power() {
      const b = atom();
      if (s[i] === '^') { i++; return { op: '^', a: b, b: s[i] === '-' ? unary() : atom() }; }
      return b;
    }
    function atom() {
      if (s[i] === '(') { i++; const n = expr(); if (s[i] !== ')') fail(); i++; return n; }
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (m) { i += m[0].length; return { num: parseFloat(m[0]) }; }
      if (/[a-z]/.test(s[i] || '')) return { v: s[i++] };
      return fail();
    }
    if (!s) fail();
    const n = expr(); if (i !== s.length) fail();
    return n;
  }
  function ev(n, x) {
    if ('num' in n) return n.num;
    if ('v' in n) return x;
    const a = ev(n.a, x); if (n.op === 'neg') return -a;
    const b = ev(n.b, x);
    return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : Math.pow(a, b);
  }
  const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const same = (p, q) => [-7.3, -2.1, 0.4, 1.7, 3.9, 11.2].every(x => near(ev(p, x), ev(q, x)));
  const letters = n => 'v' in n ? [n.v] : 'num' in n ? [] : letters(n.a).concat(n.b ? letters(n.b) : []);
  /* [a, b, c] if the expression is a quadratic or simpler, otherwise null. */
  function quad(n) {
    const c = ev(n, 0), p = ev(n, 1), q = ev(n, -1), a = (p + q) / 2 - c, b = (p - q) / 2;
    return [2.7, -4.3].every(x => near(ev(n, x), a * x * x + b * x + c)) ? [a, b, c].map(v => Math.round(v * 1e6) / 1e6) : null;
  }
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  /* Flatten a product into its factors. */
  function factors(n) {
    if (n.op === '*') return factors(n.a).concat(factors(n.b));
    if (n.op === 'neg') return [{ num: -1 }].concat(factors(n.a));
    if (n.op === '^' && n.b.num === 2) return factors(n.a).concat(factors(n.a));
    return [n];
  }
  const nice = v => { // 1.5 -> 3/2
    for (let d = 1; d <= 60; d++) if (near(Math.round(v * d), v * d)) return (v < 0 ? '-' : '') + (d === 1 ? Math.abs(Math.round(v * d)) : '{' + Math.abs(Math.round(v * d)) + '|' + d + '}');
    return String(v);
  };

  /* Each checker returns {ok, bad (could not read it), clue}. It never says "wrong" for something it can't read. */
  const kinds = {
    factor(input, want) {
      let n; try { n = parse(input.replace(/=.*$/, '')); } catch (e) { return { bad: 'I can’t read that. Try something like (x + 2)(x − 5).' }; }
      if (new Set(letters(n)).size > 1) return { bad: 'Use just the one letter from the question.' };
      const target = parse(want);
      if (same(n, target)) {
        const fs = factors(n), lin = fs.filter(f => letters(f).length);
        const isLinear = f => { const q = quad(f); return q && q[0] === 0; };
        if (lin.length < 2 || !lin.every(isLinear)) return { ok: false, clue: 'That’s equal to the question, but it isn’t in brackets yet.' };
        if (lin.some(f => { const q = quad(f); return Number.isInteger(q[1]) && Number.isInteger(q[2]) && gcd(q[1], q[2]) > 1; })) return { ok: false, clue: 'Nearly. One bracket still has a common factor you can take out.' };
        return { ok: true };
      }
      const g = quad(n), t = quad(target);
      let clue = 'Multiply your brackets back out. Which term doesn’t match the question?';
      if (g && t) {
        const f = v => String(v).replace('-', '−');
        if (g[0] === t[0] && g[2] === t[2] && g[1] === -t[1]) clue = 'Right numbers, but the signs are the wrong way round.';
        else if (g[0] === t[0] && g[2] === t[2]) clue = 'Your brackets give the right first and last terms, but the middle comes to ' + f(g[1]) + 'x, not ' + f(t[1]) + 'x.';
        else if (g[0] === t[0] && g[1] === t[1]) clue = 'The middle term works, but your end numbers multiply to ' + f(g[2]) + ', not ' + f(t[2]) + '.';
        else if (g[0] !== t[0]) clue = 'Look at the x² term. Your brackets give ' + f(g[0]) + 'x².';
      }
      return { ok: false, clue };
    },
    roots(input, want) {
      const parts = input.replace(/\b(or|and)\b/gi, ',').replace(/[a-z]\s*=/gi, ' ').split(/[,;&]+/).map(s => s.trim()).filter(Boolean);
      let got; try { got = parts.map(p => { const n = parse(p); if (letters(n).length) throw 0; return ev(n, 0); }); } catch (e) { return { bad: 'Type the values of x with a comma between them, like 3, −5' }; }
      if (!got.length) return { bad: 'Type the values of x with a comma between them, like 3, −5' };
      const set = [...new Set(got.map(v => Math.round(v * 1e6) / 1e6))];
      const hit = want.filter(w => set.some(v => Math.abs(v - w) < 1e-4)).length;
      if (hit === want.length && set.length === want.length) return { ok: true };
      if (want.length === set.length && want.every(w => set.some(v => Math.abs(v + w) < 1e-4))) return { ok: false, clue: 'Right numbers, wrong signs. What value makes each bracket equal zero?' };
      if (hit && set.length < want.length) return { ok: false, clue: 'That one works. There’s another solution too.' };
      if (hit) return { ok: false, clue: 'One of those works. Put the other one back into the equation and see what you get.' };
      return { ok: false, clue: 'Put your answers back into the equation. They should make both sides equal.' };
    },
    number(input, want) {
      let v; try { const n = parse(input.replace(/^[a-z]\s*=/i, '').replace(/[a-z²³£% ]+$/i, '').replace(/,/g, '')); v = ev(n, 0); } catch (e) { return { bad: 'Just type the number.' }; }
      if (near(v, want)) return { ok: true };
      return { ok: false, clue: near(v, -want) ? 'Right size, wrong sign.' : 'Not that one. Check each step for a slip.' };
    },
    expr(input, want) {
      let n; try { n = parse(input.replace(/=.*$/, '')); } catch (e) { return { bad: 'I can’t read that. Try something like x² + 3x − 4.' }; }
      return same(n, parse(want)) ? { ok: true } : { ok: false, clue: 'Try x = 1 in the question and in your answer. They should match.' };
    }
  };

  /* Showing maths: x^2 becomes a proper power, {3|4} a fraction, - a proper minus. */
  function show(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/-/g, '−')
      .replace(/\{([^|{}]+)\|([^|{}]+)\}/g, '⟦$1¦$2⟧')
      .replace(/\^\(([^)]+)\)|\^(\w)/g, (m, a, b) => '⟨' + (a || b) + '⟩')
      .replace(/[a-zA-Z]+/g, w => w.length > 2 || /^(or|of|to)$/.test(w) ? w : '<i>' + w + '</i>')
      .replace(/⟨(.*?)⟩/g, '<sup>$1</sup>')
      .replace(/⟦(.*?)¦(.*?)⟧/g, '<span class="frac"><span>$1</span><span>$2</span></span>');
  }
  /* Prose with $maths$ inside it. */
  const text = s => String(s).replace(/\$([^$]+)\$/g, (m, a) => '<span class="m">' + show(a) + '</span>');
  /* 1, -5, 6 -> "x^2 - 5x + 6" */
  function poly(a, b, c, v) {
    v = v || 'x'; const co = k => (Math.abs(k) === 1 ? '' : Math.abs(k));
    let s = a ? (a < 0 ? '-' : '') + co(a) + v + '^2' : '';
    if (b) s += s ? (b < 0 ? ' - ' : ' + ') + co(b) + v : (b < 0 ? '-' : '') + co(b) + v;
    if (c) s += s ? (c < 0 ? ' - ' : ' + ') + Math.abs(c) : String(c);
    return s || '0';
  }
  const br = (a, b, v) => '(' + (a === 1 ? '' : a) + (v || 'x') + (b < 0 ? ' - ' : ' + ') + Math.abs(b) + ')';
  C.maths = { parse, ev, same, quad, gcd, kinds, show, text, poly, br, nice, letters };
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
