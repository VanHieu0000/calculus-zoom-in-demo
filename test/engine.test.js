import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK, MISCONCEPTIONS } from '../js/questions.js';
import { createSession, answer, nextQuestion, update, PRIOR, NAMED, infoGain } from '../js/engine.js';
const { sin, cos, sqrt, log: ln, exp, asin, acos, abs, SQRT2 } = Math;
const D = f => x => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;
const lim = (f, a) => () => (f(a + 1e-5) + f(a - 1e-5)) / 2;
const c = v => () => v;
// [true answer computed numerically, the four options in bank order]; null = "does not exist"
const T = {
  c1: [D(x => sin(x * x)), x => cos(x * x), x => 2 * x * cos(x * x), x => 2 * sin(x) * cos(x), x => -2 * x * cos(x * x)],
  p1: [D(x => x * x * sin(x)), x => 2 * x * sin(x) + x * x * cos(x), x => 2 * x * sin(x), x => 2 * x * cos(x), x => 2 * x * sin(x) - x * x * cos(x)],
  l1: [lim(x => (x * x - 4) / (x - 2), 2), null, c(0), c(4), c(2)],
  e1: [D(x => 2 ** x), x => 2 ** x, x => x * 2 ** (x - 1), x => 2 ** x / ln(2), x => 2 ** x * ln(2)],
  a1: [D(x => sqrt(x * x + 9)), x => 1 / (2 * sqrt(x * x + 9)), c(1), x => x / sqrt(x * x + 9), x => 2 * x / sqrt(x * x + 9)],
  n1: [D(x => sin(x) ** 2), x => 2 * sin(x) * cos(x), x => 2 * x * cos(x * x), x => 2 * sin(x), x => cos(x) ** 2],
  c2: [D(x => (3 * x + 1) ** 5), x => 15 * (3 * x + 1) ** 5, x => 5 * (3 * x + 1) ** 4, x => 15 * (3 * x + 1) ** 4, x => 3 * (3 * x + 1) ** 4],
  p2: [D(x => x * exp(x)), x => x * exp(x), exp, x => x * x * exp(x - 1), x => exp(x) + x * exp(x)],
  l2: [lim(x => x + 1, 1), c(5), c(2), c(6), c(1)],
  e2: [D(x => x ** 3 + 3 ** x), x => 3 * x * x + x * 3 ** (x - 1), x => 3 * x * x + 3 ** x, x => 3 * x * x + 3 ** x * ln(3), x => x * x + 3 ** x * ln(3)],
  a2: [D(x => x * x), x => 2 * x, null, c(0), x => x * x],
  n2: [D(asin), acos, x => -cos(x) / sin(x) ** 2, x => 1 / (1 + x * x), x => 1 / sqrt(1 - x * x)],
  p3: [D(x => x * ln(x)), ln, x => ln(x) + 1, x => 1 / x, x => 1 + x * ln(x)],
  l3: [lim(x => sin(x) / x, 0), c(0), c(Infinity), null, c(1)],
  e3: [() => D(exp)(2), c(exp(2)), c(2 * exp(1)), c(exp(1)), c(2 * exp(2))],
  a3: [D(x => (x + 3) ** 2), x => x + 3, x => 2 * x + 6, x => 2 * x, x => 6 * x + 18],
  n3: [D(x => cos(x) ** 2), x => -2 * x * sin(x * x), x => 2 * cos(x), x => -2 * sin(x) * cos(x), x => sin(x) ** 2],
  c4: [D(x => ln(5 * x * x + 1)), x => 10 * x / (5 * x * x + 1), x => 1 / (10 * x), x => 1 / (5 * x * x + 1), x => 10 / (5 * x * x + 1)],
  p4: [D(x => x * x / (x + 1)), x => 2 * x, x => 2 * x / (x + 1) ** 2, x => (x * x + 2 * x) / (x + 1) ** 2, x => (x * x + 2 * x) / (x + 1)],
};
const near = (a, b) => abs(a - b) < 1e-4 * (1 + abs(b));
const xs = [0.31, 0.47, 0.83];

test('every marked answer is right and every distractor is wrong (numerically)', () => {
  for (const q of BANK) {
    if (q.id === 'c3') continue;
    const [truth, ...opts] = T[q.id];
    q.options.forEach((o, i) => {
      const ok = opts[i] !== null && xs.every(x => near(opts[i](x), truth(x)));
      assert.equal(ok, o.tag === 'right', `${q.id} option ${i}`);
    });
  }
});
test('c3 integral: differentiate each option back to cos 3x', () => {
  const F = [x => sin(3 * x), x => 3 * sin(3 * x), x => -sin(3 * x) / 3, x => sin(3 * x) / 3];
  BANK.find(q => q.id === 'c3').options.forEach((o, i) =>
    assert.equal(xs.every(x => near(D(F[i])(x), cos(3 * x))), o.tag === 'right'));
});
test('bank shape', () => {
  const ids = MISCONCEPTIONS.map(m => m.id);
  for (const q of BANK) {
    assert.equal(q.options.length, 4);
    assert.equal(q.options.filter(o => o.tag === 'right').length, 1);
    assert.ok(q.options.some(o => o.tag === q.about), q.id);
    for (const o of q.options) assert.ok([...ids, 'right', 'other'].includes(o.tag));
  }
});
test('one matching error is a hint, two name it', () => {
  const a = update(PRIOR, 'match'), b = update(a, 'match');
  assert.ok(a > PRIOR && a < NAMED); assert.ok(b >= NAMED);
  assert.ok(update(PRIOR, 'right') < PRIOR); assert.ok(infoGain(0.5) > infoGain(0.05));
});
for (const m of MISCONCEPTIONS) test(`a student who holds "${m.id}" is diagnosed within 8 questions`, () => {
  const s = createSession(MISCONCEPTIONS.map(x => x.id));
  for (let i = 0; i < 8; i++) {
    const q = nextQuestion(s, BANK);
    answer(s, q, q.options.find(o => o.tag === m.id) || q.options.find(o => o.tag === 'right'));
  }
  assert.deepEqual([...s.named], [m.id]);
});
test('a perfect student gets nothing named', () => {
  const s = createSession(MISCONCEPTIONS.map(x => x.id));
  for (let i = 0; i < 8; i++) { const q = nextQuestion(s, BANK); answer(s, q, q.options.find(o => o.tag === 'right')); }
  assert.equal(s.named.size, 0); assert.equal(new Set(s.asked).size, 8);
});
