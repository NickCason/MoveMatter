// The strip: one line of time, with what the machine does to the tank above and what the water makes of it below.
const RED = '#ff5b45', WHITE = '#fff', DIM = '#5a6063'
const find = (a, t) => {
  let l = 0, r = a.length
  while (l < r) { const m = (l + r) >> 1; a[m] < t ? (l = m + 1) : (r = m) }
  return l
}
export class Strip {
  constructor(canvas) {
    this.c = canvas
    this.k = canvas.getContext('2d')
    new ResizeObserver(() => this.fit()).observe(canvas)
    this.fit()
  }
  fit() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5)
    this.w = r.width
    this.h = r.height
    this.c.width = Math.max(1, Math.round(r.width * d))
    this.c.height = Math.max(1, Math.round(r.height * d))
    this.d = d
  }
  _begin() {
    const { k, d } = this
    k.setTransform(1, 0, 0, 1, 0, 0)
    k.clearRect(0, 0, this.c.width, this.c.height) // in pixels: on a screen at 125% the last row is only half a row of the page
    k.setTransform(d, 0, 0, d, 0, 0)
    k.lineJoin = k.lineCap = 'round'
    k.font = '600 14px Overpass'
    k.textBaseline = 'middle'
  }

  /**
   * t0, span: the piece of time shown. log: what has happened. plan: {push(t), T} what the machine is about to do; say: {front, dt} what the quick model expects.
   * halves: waves of the single pushes, for the idea where two of them cancel. free: from the resting level to the rim. ink: the colour of what is in the tank.
   */
  time({ t0, span, log, now, plan, say, halves, free, ink = '#57a9ff', most = 1, tall = 0.03, stop, note }) {
    this._begin()
    const { k, w, h } = this, L = 58, R = w - 12, X = (t) => L + ((t - t0) / span) * (R - L), narrow = h < 130
    const upper = h * 0.42, y0 = upper * 0.56, A = upper * 0.44, wave0 = upper + (h - upper) * 0.56, W = (h - upper) * 0.44
    const i0 = Math.max(0, find(log.t, t0) - 1), i1 = find(log.t, t0 + span), j0 = Math.max(0, find(log.w, t0) - 1), j1 = find(log.w, t0 + span)
    let am = most, vm = 0.4, hm = Math.max(tall, 0.012)
    for (let i = i0; i < i1; i++) { am = Math.max(am, Math.min(9, Math.abs(log.a[i]) * 0.8)); vm = Math.max(vm, Math.abs(log.v[i])) }
    for (let i = j0; i < j1; i++) hm = Math.max(hm, Math.abs(log.front[i]))
    if (say) for (let i = 0; i < say.front.length; i += 4) hm = Math.max(hm, Math.min(Math.abs(say.front[i]), free * 1.4))
    this._a = am = this._a ? this._a + (am - this._a) * 0.2 : am
    this._h = hm = this._h ? this._h + (hm - this._h) * 0.2 : hm
    k.save()
    k.beginPath(); k.rect(L, 0, R - L + 6, h); k.clip()
    // seconds
    k.strokeStyle = '#1c2022'; k.lineWidth = 1
    const s = span > 12 ? 2 : span > 4.5 ? 1 : 0.5
    k.beginPath()
    for (let t = Math.ceil(t0 / s) * s; t <= t0 + span; t += s) { k.moveTo(X(t), 0); k.lineTo(X(t), h) }
    k.stroke()
    k.strokeStyle = DIM
    k.beginPath(); k.moveTo(L, y0); k.lineTo(R, y0); k.moveTo(L, wave0); k.lineTo(R, wave0); k.stroke()
    // the rim: above this it spills
    const rim = wave0 - (free / hm) * W
    if (free < hm * 1.35 && rim > upper - 4) { k.setLineDash([2, 6]); k.strokeStyle = '#fff'; k.beginPath(); k.moveTo(L, rim); k.lineTo(R, rim); k.stroke(); k.setLineDash([]); k.fillStyle = '#fff'; k.textAlign = 'right'; k.fillText('over the rim', R - 2, rim - 9) }
    const area = (n, f, colour, fill) => {
      k.beginPath(); k.moveTo(X(f(0)[0]), y0)
      let last = 0
      for (let i = 0; i <= n; i++) { const [t, v] = f(i); last = X(t); k.lineTo(last, y0 - (Math.max(-1.12, Math.min(1.12, v / am))) * A) }
      k.lineTo(last, y0); k.closePath()
      if (fill) { k.fillStyle = colour; k.fill() } else { k.strokeStyle = colour; k.lineWidth = 1.5; k.stroke() }
    }
    if (plan) {
      const n = 320
      k.globalAlpha = 0.95
      const T = Math.min(plan.T + 0.05, span)
      area(n, (i) => [t0 + (i / n) * T, plan.push((i / n) * T)], RED, false)
      k.globalAlpha = 1
    }
    const line = (n, f, colour, width, dash = [], alpha = 1) => {
      k.beginPath()
      for (let i = 0; i <= n; i++) { const [t, v] = f(i); i ? k.lineTo(X(t), wave0 - Math.max(-1.3, Math.min(1.6, v / hm)) * W) : k.moveTo(X(t), wave0 - (v / hm) * W) }
      k.setLineDash(dash); k.strokeStyle = colour; k.lineWidth = width; k.globalAlpha = alpha; k.stroke(); k.setLineDash([]); k.globalAlpha = 1
    }
    const run = (r, colour, width, dash, alpha) => { const n = Math.min(r.front.length - 1, Math.floor(span / r.dt)), q = Math.max(1, Math.floor(n / 420)); line(Math.floor(n / q), (i) => [t0 + i * q * r.dt, r.front[i * q]], colour, width, dash, alpha) }
    if (halves) { run(halves[0], ink, 1.3, [], 0.75); run(halves[1], ink, 1.3, [5, 4], 0.75) }
    if (say) run(say, ink, halves ? 2.6 : 1.6, halves ? [] : [1, 5], halves ? 1 : 0.95)
    // what happened
    if (i1 - i0 > 2) {
      const q = Math.max(1, Math.floor((i1 - i0) / 700)), n = Math.floor((i1 - i0 - 1) / q)
      const mean = plan ? (a, i) => a[i] : (a, i) => { let s = 0, c = 0; for (let j = Math.max(i0, i - 2); j <= Math.min(i1 - 1, i + 2); j++) { s += a[j]; c++ } return s / c }   // a hand trembles, a machine does not
      area(n, (i) => [log.t[i0 + i * q], mean(log.a, i0 + i * q)], RED, true)
      k.beginPath()
      for (let i = 0; i <= n; i++) { const j = i0 + i * q, y = y0 - (log.v[j] / vm) * A * 0.92; i ? k.lineTo(X(log.t[j]), y) : k.moveTo(X(log.t[j]), y) }
      k.strokeStyle = WHITE; k.lineWidth = 1.8; k.stroke()
    }
    if (j1 - j0 > 2) {
      const q = Math.max(1, Math.floor((j1 - j0) / 700)), n = Math.floor((j1 - j0 - 1) / q)
      k.beginPath(); k.moveTo(X(log.w[j0]), wave0)
      for (let i = 0; i <= n; i++) k.lineTo(X(log.w[j0 + i * q]), wave0 - Math.min(1.6, log.front[j0 + i * q] / hm) * W)
      k.lineTo(X(log.w[j0 + n * q]), wave0); k.closePath(); k.globalAlpha = 0.3; k.fillStyle = ink; k.fill(); k.globalAlpha = 1
      line(n, (i) => [log.w[j0 + i * q], log.front[j0 + i * q]], ink, 2.4)
    }
    if (stop && stop > t0 && stop < t0 + span) { k.strokeStyle = '#fff'; k.lineWidth = 1; k.setLineDash([3, 4]); k.beginPath(); k.moveTo(X(stop), 0); k.lineTo(X(stop), h); k.stroke(); k.setLineDash([]); k.fillStyle = '#fff'; k.textAlign = 'left'; if (!narrow) k.fillText('tank stops', X(stop) + 7, h - 9) }
    k.restore()
    k.textAlign = 'left'
    k.fillStyle = RED; k.fillText('push', 0, y0 - (narrow ? 8 : 10))
    k.fillStyle = WHITE; k.fillText('speed', 0, y0 + (narrow ? 8 : 10))
    k.fillStyle = ink; k.fillText('water', 0, wave0)
  }

  /** Rhythm along the bottom, the wave it raised upwards: every try leaves its mark. */
  sweep({ tries, lo, hi, now, beat, curve, ink, free }) {
    this._begin()
    const { k, w, h } = this, L = 58, R = w - 16, B = h - 26, X = (t) => L + ((t - lo) / (hi - lo)) * (R - L)
    let top = 0.03
    for (const p of tries) top = Math.max(top, p[1])
    if (curve) top = Math.max(top, Math.min(free * 1.3, Math.max(...curve.map((p) => p[1]))))
    this._h = top = this._h ? this._h + (top - this._h) * 0.15 : top
    const Y = (v) => B - (Math.min(v, top * 1.06) / top) * (B - 14)
    k.strokeStyle = DIM; k.lineWidth = 1; k.beginPath(); k.moveTo(L, B); k.lineTo(R, B); k.stroke()
    k.fillStyle = '#a9b0b3'; k.textAlign = 'center'
    for (let t = Math.ceil(lo * 5) / 5; t <= hi + 1e-6; t += 0.2) { k.fillText(t.toFixed(1), X(t), B + 14); k.fillRect(X(t) - 0.5, B, 1, 5) }
    k.textAlign = 'left'; k.fillStyle = ink; k.fillText('wave', 0, 20)
    k.fillStyle = '#3fce86'; k.fillText('rhythm', 0, B + 14)
    if (curve) { k.beginPath(); curve.forEach((p, i) => (i ? k.lineTo(X(p[0]), Y(p[1])) : k.moveTo(X(p[0]), Y(p[1])))); k.strokeStyle = ink; k.globalAlpha = 0.6; k.lineWidth = 1.6; k.setLineDash([1, 5]); k.stroke(); k.setLineDash([]); k.globalAlpha = 1 }
    if (beat) { k.strokeStyle = '#3fce86'; k.lineWidth = 1.5; k.beginPath(); k.moveTo(X(beat), B); k.lineTo(X(beat), 10); k.stroke(); k.fillStyle = '#3fce86'; k.fillText('its beat', X(beat) + 7, 16) }
    k.fillStyle = ink
    for (const p of tries) { k.beginPath(); k.arc(X(p[0]), Y(p[1]), 5, 0, 7); k.fill() }
    if (now) { k.strokeStyle = '#ffc800'; k.lineWidth = 2; k.beginPath(); k.moveTo(X(now[0]), B); k.lineTo(X(now[0]), Y(now[1])); k.stroke(); k.fillStyle = '#ffc800'; k.beginPath(); k.arc(X(now[0]), Y(now[1]), 7, 0, 7); k.fill() }
  }
}
