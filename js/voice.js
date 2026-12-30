/* What Crux says. Four voices, mixed. Jokes are about the question, never about him, and never when he's having a rough run. */
(function (root) {
  'use strict';
  const C = root.Crux = root.Crux || {};
  const L = {
    right: { calm: ['That’s right.', 'Good. That one’s solid.', 'Yes. Nicely done.'], coach: ['Clean move. On to the next.', 'That’s it. Same again next time.', 'Strong. You controlled that.'], straight: ['Correct.', 'Right.', 'Yes.'], funny: ['The question never stood a chance.', 'Correct. The brackets are sulking.', 'That question will be telling its friends about you.'] },
    fixed: { calm: ['You found it. That counts for a lot.', 'Got there, and fixing it is how it sticks.'], coach: ['Second attempt, sent it. That’s the skill.', 'You read the fall and adjusted. Good.'], straight: ['Fixed.', 'Correct on the second go.'], funny: ['Plot twist: you had it all along.', 'The question thought it had won. Awkward.'] },
    wrong: { calm: ['Not quite. Let’s look at it together.', 'Not this time. Here’s how it goes.', 'That one slipped. Worth a proper look.'], coach: ['Off the wall, not out of the game. Look at the move.', 'Good attempt. Here’s the bit to fix.', 'That’s the tricky hold. Let’s work it.'], straight: ['Not correct. Here’s why.', 'No. Check the working below.'], funny: ['A sneaky question, that. Here’s its trick.', 'That question plays dirty. Let’s expose it.'] },
    done: { calm: ['That’s today done. Well done.', 'All finished. Go and enjoy your evening.'], coach: ['Session done. That’s how routes get climbed.', 'Good work. Rest is part of training too.'], straight: ['Done for today.', 'Finished.'], funny: ['Done. The maths can go and think about what it’s done.', 'Finished. Your brain has filed a request for snacks.'] },
    part: { calm: ['Good place to stop. It’s all saved.', 'That still counts. See you next time.'], coach: ['A short session beats no session.', 'Saved. We’ll pick up from the same hold.'], straight: ['Saved. Carry on whenever you like.'] },
    back: { calm: ['Good to see you. Let’s ease in.', 'Welcome back. No catching up needed.'], coach: ['Back on the wall. We’ll start with something you know.'], straight: ['Welcome back. I’ve picked what matters most.'] }
  };
  let recent = [];
  C.voice = {
    lines: L,
    say(kind, o) {
      o = o || {}; const r = o.rand || Math.random, set = L[kind];
      const tones = Object.keys(set).filter(t => t !== 'funny' || (!o.rough && !o.hard));
      const all = [].concat(...tones.map(t => set[t])), fresh = all.filter(x => !recent.includes(x)), from = fresh.length ? fresh : all;
      const s = from[Math.floor(r() * from.length)]; recent.push(s); if (recent.length > 8) recent.shift(); return s;
    }
  };
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
