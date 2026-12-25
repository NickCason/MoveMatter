import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ask, quickest, whatIf, why } from '../src/bench.js'
import { beat } from '../src/motion/slosh.js'
const tank = { L: 0.4, depth: 0.12, rim: 0.2 }, R = { d: 0.8, v: 0.9, a: 3, soft: 0, pushes: 1 }

test('the quickest calm move is calm, keeps to what the machine can do, and is quicker than easing over a whole beat', () => {
  const t0 = performance.now(), q = quickest(tank, R), ms = performance.now() - t0
  assert.ok(q && q.left < 0.003 && q.v <= R.v + 1e-9 && q.a <= R.a + 1e-9)
  assert.ok(q.T < ask(tank, { ...R, soft: beat(0.4, 0.12) }).T + 1e-9, `${q.T}`); assert.ok(ms < 900, `took ${ms} ms`)
})
test('every suggestion does what it says', () => {
  const w = whatIf(tank, R, 'water'); assert.ok(w.good.length > 0)
  for (const o of w.good) { const f = ask({ ...tank, ...o.t }, { ...R, ...o.r }); assert.equal(f.left, o.left); assert.ok(o.left < w.now.left) }
})
test('the reason fits the run', () => {
  const T1 = beat(0.4, 0.12)
  // braking a whole number of swings after the start cancels, half a swing off adds up: the words have to agree with the model
  for (const n of [1, 1.5]) { const v = 0.8 / (n * T1), r = { d: 0.8, v, a: 5, soft: 0, pushes: 1 }, left = ask(tank, r).left, s = why(tank, r, 'water'); assert.match(s, n === 1 ? /happened to be right/ : /exactly wrong/, `${n}: ${left}`) }
  const a = ask(tank, { d: 0.8, v: 0.8 / T1, a: 5, soft: 0, pushes: 1 }).left, b = ask(tank, { d: 0.8, v: 0.8 / (1.5 * T1), a: 5, soft: 0, pushes: 1 }).left; assert.ok(a < b * 0.6, `${a} ${b}`)
  assert.match(why(tank, { ...R, soft: T1 }, 'water'), /time to lean/); assert.match(why(tank, { ...R, pushes: 2 }, 'water'), /opposite/); assert.match(why(tank, R, 'honey'), /too thick/)
})
