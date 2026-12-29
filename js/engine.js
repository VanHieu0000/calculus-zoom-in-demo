// Diagnostic engine: one probability per misconception, updated by Bayes' rule
// after every answer. Parameters are hand-set for this demo; a real product
// would fit them from student answers.
export const PRIOR = 0.2;
export const NAMED = 0.75;
export const LEARN = 0.15; // chance that one guided practice question clears it
const LIKE = {
  held: { match: 0.55, right: 0.2, other: 0.25 },
  free: { match: 0.15, right: 0.7, other: 0.15 },
};

export function update(p, evidence) {
  const a = p * LIKE.held[evidence];
  return a / (a + (1 - p) * LIKE.free[evidence]);
}

export const probes = q => [...new Set(q.options.map(o => o.tag).filter(t => t && t !== 'right' && t !== 'other'))];

const H = p => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p));

// Expected drop in uncertainty about one misconception if we ask a probing question.
export function infoGain(p) {
  let after = 0;
  for (const e of ['match', 'right', 'other']) {
    const pe = p * LIKE.held[e] + (1 - p) * LIKE.free[e];
    after += pe * H(update(p, e));
  }
  return H(p) - after;
}

export function createSession(ids) {
  const p = Object.fromEntries(ids.map(i => [i, PRIOR]));
  return { p, asked: [], named: new Set(), history: [] };
}

export function answer(s, q, option) {
  const before = { ...s.p };
  for (const m of probes(q)) {
    if (option.tag === 'right') {
      s.p[m] = update(s.p[m], 'right');
      if (s.named.has(m)) s.p[m] *= 1 - LEARN;
    } else if (option.tag === m) s.p[m] = update(s.p[m], 'match');
    else if (option.tag === 'other') s.p[m] = update(s.p[m], 'other');
    // Another misconception explains the error: no evidence about this one.
  }
  let justNamed = null;
  for (const m in s.p) if (s.p[m] >= NAMED && !s.named.has(m)) { s.named.add(m); justNamed = m; }
  s.asked.push(q.id);
  s.history.push({ q: q.id, tag: option.tag });
  return { before, after: { ...s.p }, justNamed };
}

export function nextQuestion(s, bank) {
  let best = null, top = -1;
  for (const q of bank) {
    if (s.asked.includes(q.id)) continue;
    const main = q.about;
    let score = infoGain(s.p[main]);
    if (s.p[main] >= 0.4) score += 0.5; // chase a suspicion, then practise it
    if (score > top + 1e-9) { top = score; best = q; }
  }
  return best;
}
