// The bench: every handle at once, and a coach who has seen the run. The coach answers three questions: what happened, why, and what else one could change.
// Nothing it suggests is a rule of thumb: every "what if" has just been worked out for this very tank and this very move.
import { dial, pick, button, frac, mm, sec, pct } from './ui/parts.js'
import { plan, push, at, hardest } from './motion/move.js'
import { foresee, beat, modes, patience, ZETA } from './motion/slosh.js'
import { MATTER } from './matter.js'
import { CALM } from './rig.js'

const START = { d: 0.8, v: 0.9, a: 3, soft: 0, pushes: 1 }
const swings = (x) => (Math.abs(x - Math.round(x)) < 0.06 && x > 0.5 ? `${Math.round(x)} swing${Math.round(x) > 1 ? 's' : ''}` : `${x.toFixed(1)} swings`)

/** What the quick model expects of a recipe in a tank. */
export function ask(tank, r, after = 0) {
  const m = plan({ ...r, T: beat(tank.L, tank.depth), zeta: ZETA }),
    f = foresee(tank, (t) => push(m, t), m.T, after)
  return { left: f.left, peak: f.peak, T: m.T, spills: f.spills, move: m }
}

/** The quickest move that arrives calm, for a machine that can do no more than speed v and push a. */
export function quickest(tank, { d, v, a }, calm = CALM) {
  let best = null
  const T1 = beat(tank.L, tank.depth), free = tank.rim - tank.depth
  for (const pushes of [1, 2, 3])
    for (const e of [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1])
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 9; j++) {
          const r = { d, v: v * (1 - i * 0.06), a: a * (1 - j * 0.09), soft: e * T1, pushes }
          const T = plan({ ...r, T: T1, zeta: ZETA }).T
          if (best && T >= best.T - 1e-3) continue
          const f = ask(tank, r)
          if (f.left < calm && f.peak < free - 0.006) best = { ...r, T: f.T, left: f.left }
        }
  return best
}

/** Why the water did what it did, in this run. */
export function why(tank, R, matter) {
  const [m1, m3] = modes(tank.L, tank.depth), T1 = m1.T, one = plan({ ...R, pushes: 1, soft: 0 }), ramp = one.v / one.a, lag = Math.abs(R.d) / one.v, x = lag / T1, off = Math.abs(x - Math.round(x))
  if (MATTER[matter].thick > 1e-3) return `${MATTER[matter].name} is too thick to swing. It leans while you push, and then it lies down again. You could be as rough as you like.`
  if (R.pushes > 1) return `Your ${R.pushes > 2 ? 'three' : 'two'} pushes come half a swing apart, {beat|${sec(T1 / 2)}}, so every wave meets its own opposite. What they don’t catch is the small quick wave on top of the big one, which swings every {beat|${sec(m3.T)}}.`
  if (R.soft > 0.55 * T1) return `The push took {push|${sec(R.soft)}} to come on, and a whole swing of this water takes {beat|${sec(T1)}}. So it had time to lean into the push instead of being flung by it.`
  const own = Math.abs(Math.sin((Math.PI * ramp) / T1))
  if (own < 0.25) return `Each push lasted {push|${sec(ramp)}}, about one whole swing of this water. By the time it ended, the wave it had started was just coming home, and the end of the push caught it.`
  const same = `Speeding up made one wave, and braking made another. The brake came {beat|${swings(x)}} after the start, `
  return same + (off > 0.33 ? 'exactly wrong: the two waves were in step and added up.' : off < 0.14 ? 'which happened to be right: the second wave met the first one upside down and took most of it away.' : 'neither in step nor out of it, so the two only partly cancelled.')
}

/** Everything else one could change, tried out in the quick model and sorted by how much it helps. */
export function whatIf(tank, R, matter) {
  if (MATTER[matter].thick > 1e-3) return []
  const now = ask(tank, R), [m1, m3] = modes(tank.L, tank.depth), T1 = m1.T, out = []
  const add = (text, r = {}, t = {}) => {
    const f = ask({ ...tank, ...t }, { ...R, ...r })
    out.push({ text, r, t, left: f.left, T: f.T, spills: f.spills, dT: f.T - now.T })
  }
  if (R.pushes < 2) add('Push in two halves', { pushes: 2 })
  if (R.pushes === 2) add('Push three times', { pushes: 3 })
  if (R.soft < 0.8 * T1) add('Let the push come on over a whole swing', { soft: T1 })
  add('Go a quarter slower', { v: R.v * 0.75 })
  if (R.v < 1.2) add('Go a quarter faster', { v: R.v * 1.25 })
  add('Push half as hard', { a: R.a / 2 })
  if (R.v / m3.T <= 6 && Math.abs(R.v / m3.T - R.a) > 0.25) add(`Make each push last ${sec(m3.T)}, one swing of the small wave`, { a: R.v / m3.T })
  if (tank.depth < 0.14) add('Fill it to 150 mm', {}, { depth: 0.15, rim: Math.max(tank.rim, 0.19) })
  if (tank.L > 0.3) add('Take a tank three quarters as long', {}, { L: Math.round(tank.L * 37.5) / 50 })
  out.sort((a, b) => a.left + Math.max(0, a.dT) * 0.006 - b.left - Math.max(0, b.dT) * 0.006)
  const good = out.filter((o) => o.left < Math.max(now.left, 0.006) * 0.72 && !o.spills).slice(0, 3)
  const quick = out.filter((o) => o.left < 0.006 && !o.spills && o.dT < -0.04).sort((a, b) => a.T - b.T).slice(0, 2)
  return { now, good, quick, bad: out.filter((o) => o.left > now.left * 1.3 && o.left > 0.01).at(-1) }
}

export const bench = {
  enter(A) {
    A.R = { ...START }
    A.coach = null
    A.rig.goal = A.rig.start + A.R.d
  },
  move: (A) => plan({ ...A.R, T: A.T1(), zeta: ZETA }),
  controls(A) {
    const R = A.R, D = (A.dials = {})
    const run = () => A.launch(bench.move(A), 'bench')
    A.apply = (r, t) => {
      Object.assign(R, r)
      if (t && Object.keys(t).length) {
        const { rim, ...k } = t
        if (rim) k.H = rim
        A.refit('tank', k)
        D.L.set(A.rig.tank.L * 1000)
        D.depth.set(A.rig.tank.depth * 1000)
      }
      for (const k of ['v', 'a', 'soft']) D[k].set(R[k])
      D.pushes.set(R.pushes)
      setTimeout(run, t && Object.keys(t).length ? 420 : 0)
    }
    D.d = dial({ name: 'How far', min: 0.2, max: 0.8, step: 0.05, value: R.d, colour: 'speed', show: (v) => mm(v), oninput: (v) => (R.d = v), onchange: () => { A.rig.goal = A.rig.start + R.d; A.stage.write((k, m) => A.print(k, m, A.idea)) } })
    D.v = dial({ name: 'Top speed', min: 0.1, max: 1.6, step: 0.02, value: R.v, colour: 'speed', show: (v) => `${v.toFixed(2)} m/s`, oninput: (v) => (R.v = v) })
    D.a = dial({ name: 'How hard it pushes', min: 0.3, max: 8, step: 0.1, value: R.a, colour: 'push', show: (v) => `${v.toFixed(1)} m/s²`, oninput: (v) => (R.a = v) })
    D.soft = dial({ name: 'The push comes on', min: 0, max: 1.2, step: 0.01, value: R.soft, colour: 'push', show: (v) => (v < 0.01 ? 'at once' : `over ${sec(v)}`), oninput: (v) => (R.soft = v) })
    D.L = dial({ name: 'Length of the tank', min: 200, max: 700, step: 20, value: A.rig.tank.L * 1000, colour: 'wave', show: (v) => `${v} mm`, onchange: (v) => A.refit('length', { L: v / 1000 }) })
    D.depth = dial({ name: 'Water in it', min: 30, max: 160, step: 5, value: A.rig.tank.depth * 1000, colour: 'wave', show: (v) => `${v} mm`, onchange: (v) => A.refit('depth', { depth: v / 1000 }) })
    D.pushes = pick('Pushes', [[1, 'one'], [2, 'two'], [3, 'three']], R.pushes, (v) => (R.pushes = +v))
    D.matter = pick('Filled with', Object.entries(MATTER).map(([k, m]) => [k, m.name]), A.rig.matter, (m) => A.refit('matter', { matter: m }))
    const find = button('Find the quickest calm move', () => {
      const q = quickest(A.tankNow(), R)
      if (!q) return A.toast('Not with this little speed and push')
      A.apply({ v: q.v, a: q.a, soft: q.soft, pushes: q.pushes })
    })
    const copy = button('Copy the move as a table', async () => {
      const m = bench.move(A), rows = ['time_s,position_mm,speed_mm_s,push_mm_s2'], o = {}
      for (let t = 0; t < m.T + 0.005; t += 0.005) { at(m, t, o); rows.push([t.toFixed(3), (o.x * 1000).toFixed(3), (o.v * 1000).toFixed(2), (o.a * 1000).toFixed(1)].join()) }
      const text = rows.join('\n')
      try { await navigator.clipboard.writeText(text); A.toast(`${rows.length - 1} lines copied`) } catch { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'move.csv'; a.click(); A.toast('Saved as move.csv') }
    })
    return [button('Go', run, 'go'), D.d, D.v, D.a, D.soft, D.L, D.depth, D.pushes, D.matter, find, copy]
  },
  strip: (A) => A.planned(bench.move(A)),
  told(A, r) {
    const T = A.tankNow()
    A.coach = { R: { ...A.R }, tank: T, matter: A.rig.matter, r, if: whatIf(T, A.R, A.rig.matter) }
    A.say()
  },
  pages: [
    (A) => {
      const c = A.coach
      if (!c) return { h: 'Now it’s all yours.', p: ['Set the tank, what’s in it, and the move, then press Go. Afterwards you hear what happened, why, and what else you could change.', 'The dotted line is a forecast. The water makes up its own mind.'] }
      const r = c.r, spilt = r.lost ?? A.rig.spilt, w = modes(c.tank.L, c.tank.depth)[0].w, wait = patience(r.left, CALM, w), I = c.if
      r.lost = Math.max(spilt, r.lost || 0)
      const calm = r.left < 0.006 && r.lost < 0.005,
        more = calm ? (I.quick && I.quick.length ? I.quick : I.bad ? [I.bad] : []) : I.good || [],
        ask_ = calm ? (I.quick && I.quick.length ? '*Could it be quicker, and still calm?*' : '*Want to see it go wrong again?*') : '*What else could you change?*'
      return {
        live: true,
        h: r.lost > 0.005 ? `Over the rim: ${pct(r.lost)} gone.` : r.left < 0.005 ? 'Calm on arrival.' : r.left < 0.014 ? `Nearly calm: ${mm(r.left)}.` : `${mm(r.left)} of wave.`,
        p: [
          `There in {speed|${sec(r.T)}}. The water climbed {wave|${mm(r.peak)}} on the way` + (r.left < 0.005 ? ', and when the tank stood, it stood too.' : `, and {wave|${mm(r.left)}} kept swinging after the stop, for about ${wait > 60 ? 'a minute' : `${Math.max(1, Math.round(wait / 5) * 5)} s`}.`),
          why(c.tank, c.R, c.matter),
          ...(more.length ? [ask_] : [])
        ],
        ifs: more.map((o) => ({ text: `${o.text}: ${o.left < 0.006 ? 'almost no {wave|wave} left' : `about {wave|${mm(o.left)}} left`}, ${Math.abs(o.dT) < 0.02 ? 'in the same time' : `there ${sec(Math.abs(o.dT))} ${o.dT > 0 ? 'later' : 'sooner'}`}`, go: () => A.apply(o.r, o.t) }))
      }
    }
  ],
  sum(A) {
    const R = A.R, m = bench.move(A), T = A.tankNow(), ms = modes(T.L, T.depth)
    return [
      `time without any tricks = ${frac('distance', 'top speed')} + ${frac('top speed', 'push')} = ${frac(`{speed|${R.d.toFixed(2)}}`, `{speed|${R.v.toFixed(2)}}`)} + ${frac(`{speed|${R.v.toFixed(2)}}`, `{push|${R.a.toFixed(1)}}`)} = ${sec(R.d / R.v + R.v / R.a)}`,
      `plus {push|${sec(R.soft)}} for the easing and ${R.pushes > 1 ? `{beat|${sec(((R.pushes - 1) * ms[0].T) / 2)}} for the extra pushes` : 'nothing for extra pushes'} = {speed|${sec(m.T)}}`,
      `strongest push {push|${hardest(m).toFixed(1)} m/s²}; the water’s beat {beat|${sec(ms[0].T)}}, and {beat|${sec(ms[1].T)}} for the small wave on top`
    ]
  }
}
