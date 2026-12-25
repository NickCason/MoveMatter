// The rig: the tank on its carriage, whoever moves it, and what is measured while it moves. No picture and no text in here.
import { Water, G } from './sim/water.js'
import { MATTER } from './matter.js'
import { at, recorded } from './motion/move.js'
import { modes } from './motion/slosh.js'

export const CALM = 0.005 // m: from here on the water counts as calm, flat enough for a lid
const REC = 1 / 120 // a move made by hand is written down this often

export class Rig {
  constructor(gl, stage, { brisk = true, budget = 250000 } = {}) {
    Object.assign(this, { gl, stage, tank: { L: 0.4, H: 0.2, D: 0.16, depth: 0.12 }, matter: 'water', start: -0.4, goal: 0.4, rate: 1, brisk, budget, on: {} })
    this.x = this.s = this.start // where it is seen, and where it is along the track
    this.v = this.a = 0
    this.build()
  }

  build() {
    const old = this.water
    this.water = new Water(this.gl, { ...this.tank, thick: MATTER[this.matter].thick, budget: this.budget })
    old && old.dispose()
    this.modes = modes(this.water.L, this.tank.depth)
    this.stage.dye = MATTER[this.matter]
    this.stage.setWater(this.water)
    this.clear()
  }
  set(patch) {
    Object.assign(this.tank, patch)
    this.build()
  }
  setMatter(m) {
    this.matter = m
    this.build()
  }

  /** Calm water to the mark, everything forgotten. */
  clear(x = this.x) {
    this.x = this.s = x
    this.take = (this.take || 0) + 1
    this.v = this.a = 0
    this.last = [x, x]
    this.t = 0
    this.mode = 'rest'
    this.water.fill()
    this.water.lastDt = 0
    this.level = this.tank.depth
    this.rear = this.front = 0
    this.q = [0, 0, 0]
    this.size = 0
    this.spilt = 0
    this.lost = 0
    this.airborne = false
    this.log = { t: [], x: [], v: [], a: [], w: [], rear: [], front: [], size: [] }
    this.run = null
    this.scroll = 0
    this.heights = null
    this.marks = []
    this._q = null
    this.idle = 0
    this.asleep = false
  }

  // -------------------------------------------------- who moves it

  /** A planned move, from where the tank stands. */
  go(move, name = '') {
    this.run = { name, move, t0: this.t, x0: this.s, T: move.T, stop: this.t + move.T, peak: 0, left: 0, calm: null, spilt0: this.lost }
    this.mode = 'move'
  }
  /** By hand: the carriage follows the hand like a good servo, within what an axis can do. */
  grab() {
    if (this.mode !== 'hand') {
      this.mode = 'hand'
      this.want = this.s
      this.track = [this.s]
      this.moved = false
    }
  }
  drag(x) {
    this.want = x
  }
  release() {
    if (this.mode === 'hand') this.mode = 'brake'
  }
  /** Push and keep pushing: the track has no end. */
  push(a, gentle = true) {
    this.gentle = gentle
    if (this.mode !== 'push') this.a0 = 0
    this.mode = 'push'
    this.force = a
    this.halt = false
  }
  /** Brakes gently to a stand. */
  stand() {
    if (this.mode === 'push') this.halt = true
  }
  /** Rocks to and fro. */
  rock(reach, beat) {
    if (this.mode !== 'rock') {
      this.phase = 0
      this.swing = 0
      this.x0 = this.s
    }
    this.mode = 'rock'
    this.reach = reach
    this.beat = beat
  }
  rest() {
    this.mode = 'rest'
  }
  /** The visitor's own phone is the tank: f is what the water in it feels, weight and all, as the picture stands. */
  hold(f) {
    this.mode = 'held'
    this.feel ||= [0, -G, 0]
    this.felt = f
  }

  /** Where the carriage is one step later. */
  _next(dt) {
    const { s: x, v } = this
    switch (this.mode) {
      case 'move': {
        const r = this.run,
          p = at(r.move, this.t + dt - r.t0)
        if (this.t + dt >= r.t0 + r.T) this.mode = 'rest'
        return r.x0 + p.x
      }
      case 'hand':
      case 'brake': {
        const w = 17
        let a = this.mode === 'hand' ? w * w * (this.want - x) - 2 * w * v : -v * 26
        a = Math.max(-14, Math.min(14, a))
        let u = Math.max(-2.6, Math.min(2.6, v + a * dt))
        if (this.mode === 'brake' && Math.abs(u) < 0.002) {
          u = 0
          this.mode = 'rest'
        }
        return x + u * dt
      }
      case 'push': {
        const jerk = this.gentle ? Math.max(Math.abs(this.force), Math.abs(this.a0 || 0), 0.4) / this.modes[0].T : 40 // over one beat, the water only leans
        if (this.halt) {
          this.force = Math.max(-1.5, Math.min(1.5, -v * 4))
          if (Math.abs(v) < 0.004) {
            this.mode = 'rest'
            return x
          }
        }
        this.a0 = (this.a0 || 0) + Math.max(-jerk * dt, Math.min(jerk * dt, this.force - (this.a0 || 0)))
        return x + (v + this.a0 * dt) * dt
      }
      case 'rock': {
        this.swing = Math.min(1, this.swing + dt / this.beat)
        this.phase += (2 * Math.PI * dt) / this.beat
        return this.x0 + this.reach * this.swing * Math.sin(this.phase)
      }
    }
    return x
  }

  // -------------------------------------------------- time

  /** Lets `real` seconds go by. Everything that is felt by the water comes from the places the carriage really takes, one after the other. */
  tick(real) {
    // Short steps where the card has time for them, long ones where it has not: the beat of the water is as right at 1/43 s as at 1/120 (tools/bench.mjs, DT=).
    // Never more than two when in a hurry: catching up by working harder only falls further behind.
    const want = Math.min(real, 0.05) * this.rate,
      n = Math.max(1, Math.min(this.brisk ? 2 : 3, Math.ceil(want / (this.brisk ? 1 / 43 : 1 / 118)))),
      dt = Math.min(want / n, 1 / 40)
    if (want <= 0) return
    // Water that lies still needs no working out.
    if (this.mode === 'rest' && this.size < 0.0007 && !this.airborne && this._q && Math.abs(this.v) < 1e-6) this.idle = (this.idle || 0) + want
    else this.idle = 0
    this.asleep = this.idle > 1.2
    if (this.asleep) return this._doze(want)
    for (let i = 0; i < n; i++) this._step(dt)
    // Marks on the stone: while something flies, and dried now and then
    if (this.airborne) this.stage.splash(this.x, 0.9993, want)
    else if (!((this._dry = (this._dry || 0) + 1) % 40)) this.stage.splash(this.x, 0.97)
    // What the card has measured comes back a little late. What was asked before the tank was filled anew belongs to the run before.
    this.water.measure([this.take, this.t])
    this.water.poll(
      (y, [take, t]) => take === this.take && this._read(y, t),
      (c, take) => {
        if (take !== this.take) return
        this.airborne = c.air > 0
        this.lost = c.spilt
        this.spilt = this.run ? Math.max(0, c.spilt - this.run.spilt0) : c.spilt
      }
    )
    // a wave near the rim, or anything already in the air: keep count
    if (!((this._n = (this._n || 0) + 1) % (this.airborne || this.level + this.size > this.water.H * 0.8 ? 5 : 20))) this.water.measureCount(this.take)
  }

  _doze(dt) {
    this.t += dt
    const l = this.log
    l.t.push(this.t); l.x.push(this.s); l.v.push(0); l.a.push(0); l.w.push(this.t); l.rear.push(this.rear); l.front.push(this.front); l.size.push(this.size)
    if (this._q) this._q.t = this.t
    if (this.run && this.run.calm === null && this.t > this.run.stop) { this.run.calm = Math.max(0, this.t - this.run.stop - 1.3); this.on.calm && this.on.calm(this.run) }
    for (const k of ['t', 'x', 'v', 'a', 'w', 'rear', 'front', 'size']) if (l[k].length > 7200) l[k].splice(0, 1200)
  }

  _step(dt) {
    const x = this._next(dt),
      shift = x - this.s,
      v = shift / dt,
      a = (v - this.v) / dt
    if (this.mode === 'held') {
      const k = Math.min(1, dt * 40), n = Math.hypot(...this.felt), c = n > 32 ? 32 / n : 1
      for (let i = 0; i < 3; i++) this.feel[i] += (this.felt[i] * c - this.feel[i]) * k
      this.water.step(dt, ...this.feel, 0)
    } else this.water.step(dt, -a, -G, 0, shift)
    if (this.mode === 'hand') {
      this._rec = (this._rec || 0) + dt
      while (this._rec >= REC) {
        this._rec -= REC
        this.track.push(x)
      }
      if (Math.abs(x - this.track[0]) > 0.01) this.moved = true
    }
    this.a = a
    this.v = v
    this.s = x
    if (this.endless) this.scroll += shift
    else this.x = x
    this.t += dt
    this.stage.scroll = this.scroll
    const l = this.log
    l.t.push(this.t)
    l.x.push(x)
    l.v.push(v)
    l.a.push(this.mode === 'held' ? -this.feel[0] : a)
    if (l.t.length > 7200) for (const k of ['t', 'x', 'v', 'a']) l[k].splice(0, 1200)
  }

  /** The water's height along the tank has come back from the card, a frame or two late. */
  _read(y, t) {
    const n = y.length
    let m = 0
    for (let i = 0; i < n; i++) m += y[i] / n
    const q = [1, 2, 3].map((k) => {
      let s = 0
      for (let i = 0; i < n; i++) s += y[i] * Math.cos((k * Math.PI * (i + 0.5)) / n)
      return (s * 2) / n
    })
    this.heights = y
    this.level = m
    this.rear = (y[0] + y[1]) / 2 - m
    this.front = (y[n - 1] + y[n - 2]) / 2 - m
    // the size of the wave whatever moment one looks: height and motion together. A lean that a push holds up is not a wave.
    const o = this._q,
      w = this.modes
    if (o && t > o.t) {
      const dt = t - o.t,
        k = Math.min(1, dt * 14)
      const d = q.map((c, i) => (this._d ? this._d[i] : 0) * (1 - k) + ((c - o.q[i]) / dt) * k)
      this._d = d
      this.size = Math.hypot(q[0], d[0] / w[0].w) + 0.7 * Math.hypot(q[1], d[1] / (w[0].w * 1.45)) + 0.7 * Math.hypot(q[2], d[2] / w[1].w)
      // each time the water climbs through its level at the front wall is one beat
      if (o.q[0] > 0 && q[0] <= 0 && this.size > 0.0015 && this.mode === 'rest') {
        const at = o.t + (dt * o.q[0]) / (o.q[0] - q[0]), last = this.marks.at(-1)
        if (!last || at - last > 0.55 * w[0].T) this.marks.push(at) // ripples cross it too, but not half a beat later
      }
    }
    this._q = { t, q }
    this.q = q
    const l = this.log
    l.w.push(t)
    l.rear.push(this.rear)
    l.front.push(this.front)
    l.size.push(this.size)
    if (l.w.length > 7200) for (const k of ['w', 'rear', 'front', 'size']) l[k].splice(0, 1200)
    const r = this.run
    if (r) {
      const h = Math.max(this.rear, this.front)
      if (t <= r.stop + 0.02) r.peak = Math.max(r.peak, h)
      else {
        r.after = Math.max(r.after || 0, h)
        if (t < r.stop + this.modes[0].T * 1.3) r.left = Math.max(r.left, this.size)
        if (this.size < CALM && !this.airborne) {
          r.quiet = (r.quiet || 0) + 1
          if (r.quiet > 24 && r.calm === null) {
            r.calm = Math.max(0, t - r.stop - 0.4)
            this.on.calm && this.on.calm(r)
          }
        } else r.quiet = 0
      }
    }
  }

  /** The move just made by hand, from its first stir to its last, ready to be played again. */
  taken() {
    const p = this.track || []
    let a = 0,
      b = p.length - 1
    while (a < b && Math.abs(p[a + 1] - p[0]) < 5e-4) a++
    while (b > a && Math.abs(p[b - 1] - p.at(-1)) < 5e-4) b--
    return b - a > 12 ? recorded(p.slice(a, b + 1), REC) : null
  }
}
