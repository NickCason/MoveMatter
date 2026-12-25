import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trapezoid, copies, shaper, at, plan, recorded, hardest, push } from '../src/motion/move.js'
import { modes, beat, lean, foresee, patience, G } from '../src/motion/slosh.js'

const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b} (±${e})`)
const tank = { L: 0.4, depth: 0.12, rim: 0.2 },
  T1 = beat(0.4, 0.12)
/** Adds the push up twice, as the water feels it, and compares with the place the move claims. */
function honest(m) {
  const n = 20000, dt = (m.T * 1.05) / n
  let v = 0, x = 0
  for (let i = 0; i < n; i++) { const a = at(m, (i + 0.5) * dt).a; x += v * dt + (a * dt * dt) / 2; v += a * dt }
  return { x, v }
}

test('every kind of move ends where it should, standing still', () => {
  for (const o of [{ d: 0.8, v: 1, a: 4 }, { d: 0.05, v: 1, a: 4 }, { d: -0.6, v: 0.7, a: 9 }])
    for (const soft of [0, 0.1, T1]) for (const pushes of [1, 2, 3]) {
      const m = plan({ ...o, soft, pushes, T: T1, zeta: 0.01 }), r = honest(m)
      near(r.x, o.d, 1e-3, 'distance'); near(r.v, 0, 2e-3, 'speed at the end'); near(at(m, m.T + 1).x, o.d, 1e-9)
      near(at(m, m.T - 1e-6).x, o.d, 1e-4, 'just before the end')
    }
})
test('a move keeps to its speed and its push', () => {
  const m = trapezoid(0.8, 1, 4); let v = 0
  for (let t = 0; t < m.T; t += 0.001) v = Math.max(v, at(m, t).v)
  near(v, 1, 1e-6); near(hardest(m), 4, 1e-9); near(hardest(copies(m, shaper(T1))), 2, 0.05, 'two half pushes that do not overlap are half as hard')
})
test('the beat depends on the tank and on nothing else', () => {
  near(T1, 0.8343, 1e-3); near(modes(0.4, 0.12)[1].T, 0.4132, 2e-3)
  assert.ok(beat(0.8, 0.12) > T1 && beat(0.4, 0.06) > T1)
})
test('a steady push makes the water lean at the angle whose slope is push over weight', () => {
  const r = foresee({ ...tank, zeta: 0.2 }, (t) => Math.min(1, t / 3), 12, 0), i = r.rear.length - 1
  near(r.rear[i] - r.front[i], 2 * lean(0.4, 1), 2 * lean(0.4, 1) * 0.08)        // three waves of an endless sum: 7 % short
  near(lean(0.4, 1), 0.2 / G, 1e-9)
})
test('a sudden push throws the water about twice as far as a steady one holds it', () => {
  const a = 0.4, r = foresee({ ...tank, zeta: 0, rim: 1 }, () => a, 1.2, 0)
  near(r.peak / lean(0.4, a), 2, 0.22)
})
// Pushing for exactly one beat of the second wave leaves none of it; the two pushes then only have to deal with the first.
const T3 = modes(0.4, 0.12)[1].T, good = { d: 0.8, v: 0.8, a: 0.8 / T3 }
test('two pushes half a beat apart leave no wave, one leaves a big one', () => {
  const one = plan(good), two = plan({ ...good, pushes: 2, T: T1, zeta: 0.011 })
  const r1 = foresee(tank, (t) => at(one, t).a, one.T), r2 = foresee(tank, (t) => at(two, t).a, two.T)
  assert.ok(r1.left > 0.05 && r2.left < 0.003, `${r2.left} against ${r1.left}`)
  near(two.T - one.T, T1 / 2, 2e-3, 'and it costs half a beat')
})
test('easing over one whole beat leaves almost nothing either, but costs a whole beat', () => {
  const m = plan({ d: 0.8, v: 1, a: 4, soft: T1 }), r = foresee(tank, (t) => at(m, t).a, m.T), h = plan({ d: 0.8, v: 1, a: 4 }), k = foresee(tank, (t) => at(h, t).a, h.T)
  assert.ok(r.left < k.left * 0.15, `${r.left} against ${k.left}`); near(m.T - h.T, T1, 1e-9)
})
test('three pushes forgive a wrong beat better than two', () => {
  const left = (n, off) => { const m = plan({ ...good, pushes: n, T: T1 * off, zeta: 0.011 }); return foresee(tank, (t) => at(m, t).a, m.T).left }
  for (const off of [0.85, 1.18]) assert.ok(left(3, off) < left(2, off) * 0.6, `${left(3, off)} against ${left(2, off)}`)
})
test('a move by hand is replayed as it was, and its echo ends at the same place', () => {
  const p = []; for (let i = 0; i <= 120; i++) { const s = i / 120; p.push(0.8 * (s * s * (3 - 2 * s)) + 0.01 * Math.sin(s * 20) * s * (1 - s)) }
  const m = recorded(p, 1 / 60), e = copies(m, shaper(T1, 0.011)); near(at(m, 1).x, p[60], 1e-9); near(at(e, e.T).x, 0.8, 1e-6)
  const a = foresee(tank, (t) => push(m, t), m.T).left, b = foresee(tank, (t) => push(e, t), e.T).left
  assert.ok(b < a * 0.3, `${b} against ${a}`)
})
test('patience', () => { near(patience(0.04, 0.002, 7.5, 0.011), Math.log(20) / 0.0825, 1e-9); assert.equal(patience(0.001, 0.002, 7.5), 0) })
