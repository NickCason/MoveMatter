// The pace control against made-up machines: does each end up with what it can bear, soon, and stay there?
import test from 'node:test'
import assert from 'node:assert/strict'
import { Pace, FULL, EARLY } from '../src/pace.js'

/** How long a card takes over one picture: the water (by particles and steps), the picture as a whole (by its pixels), the tank (by its pixels and looks). */
const card = ({ water, picture, tank }) => (p) => water * (p.budget / FULL) * (p.brisk ? 1 : 2.2) + picture * p.scale ** 2 + tank * p.scale ** 2 * p.looks

/** Plays for so many seconds on a display with a given beat. late(t): more milliseconds at the time t. Returns the pace and every change with its time. */
function play(takes, seconds, { beat = 1000 / 60, late = () => 0, most = 4, saved, fresh = 6 } = {}) {
  const p = new Pace(saved), changes = []
  p.most = most
  let t = 0, tank = p.budget, since = 0, n = 0
  while (t < seconds * 1000) {
    const work = takes({ ...p, budget: tank }) + late(t / 1000) + ((n * 7919) % 11) / 11 - 0.5, ms = Math.max(beat, work)
    p.early(work < EARLY)
    t += ms; since += ms; n++
    if (since > fresh * 1000) (tank = p.budget), (since = 0) // now and then someone fills the tank anew
    const what = p.tell(ms, tank !== p.budget)
    if (what) changes.push([(t / 1000).toFixed(1), what, p.kept])
  }
  return { p, changes, tank }
}
const says = (changes) => changes.map(([t, w, k]) => `${t} s: ${w} -> ${JSON.stringify(k)}`).join('\n')

test('a quick card gets everything within three seconds and keeps it', () => {
  const { p, changes } = play(card({ water: 2, picture: 0.5, tank: 0.3 }), 60)
  assert.deepEqual(p.kept, { budget: FULL, looks: 4, brisk: false, scale: 1 }, says(changes))
  assert.ok(+changes.at(-1)[0] < 3, says(changes))
})

test('a slow start is forgiven', () => {
  for (const late of [60, 140]) {
    const { p, changes, tank } = play(card({ water: 2, picture: 0.5, tank: 0.3 }), 60, { late: (t) => (t < 3 ? late : 0) })
    assert.deepEqual(p.kept, { budget: FULL, looks: 4, brisk: false, scale: 1 }, says(changes))
    assert.equal(tank, FULL)
  }
})

test('a middling card gets smooth edges and keeps long steps, without going to and fro', () => {
  const { p, changes } = play(card({ water: 7, picture: 1.5, tank: 1.4 }), 240)
  assert.equal(p.budget, FULL)
  assert.equal(p.scale, 1)
  assert.equal(p.looks, 4)
  assert.equal(p.brisk, true)
  assert.ok(changes.length < 6, says(changes))
})

test('a card that can only just manage gives up the looks, not the picture', () => {
  const { p, changes } = play(card({ water: 9, picture: 1.2, tank: 3 }), 240)
  assert.deepEqual([p.budget, p.scale, p.looks], [FULL, 1, 1], says(changes))
  assert.ok(changes.length < 8, says(changes))
})

test('a weak card gets fewer particles before it gets a coarser picture', () => {
  const { p, changes } = play(card({ water: 28, picture: 3, tank: 1.5 }), 240)
  assert.equal(changes[0][1], 'budget', says(changes))
  assert.equal(p.budget, 140000, says(changes))
  assert.equal(p.scale, 1, says(changes))
  assert.ok(changes.length < 6, says(changes))
})

test('a very weak one gets few particles at once', () => {
  const { p, changes } = play(card({ water: 300, picture: 20, tank: 10 }), 120)
  assert.equal(p.budget, 45000, says(changes))
  assert.ok(+changes[0][0] < 3, says(changes))
})

test('a phone that saves power shows thirty pictures a second: nothing is wrong with its card', () => {
  const { p, changes } = play(card({ water: 6, picture: 0.8, tank: 1 }), 60, { beat: 1000 / 30, most: 2 })
  assert.deepEqual([p.budget, p.scale, p.looks], [FULL, 1, 2], says(changes))
})

test('one long hiccup changes nothing', () => {
  const { changes } = play(card({ water: 7, picture: 1.5, tank: 1.4 }), 60, { saved: { looks: 4 }, late: (t) => (t > 20 && t < 20.05 ? 700 : 0) })
  assert.equal(changes.length, 0, says(changes))
})

test('what was found out is remembered; notes of an older version are not', () => {
  assert.deepEqual(new Pace({ budget: 140000, looks: 4, brisk: true, scale: 0.86 }).kept, { budget: 140000, looks: 4, brisk: true, scale: 0.86 })
  assert.deepEqual(new Pace([true, 140000]).kept, { budget: FULL, looks: 1, brisk: true, scale: 1 })
})
