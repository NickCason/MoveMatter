// Drawings on top of the picture, where the thing itself is: how high, how steep, which way is down, how hard the push.
import { BASE } from '../render/stage.js'
const RED = '#e4002b', INK = '#000'
export class Notes {
  constructor(canvas, stage) {
    this.c = canvas
    this.k = canvas.getContext('2d')
    this.stage = stage
    this.keep = { rear: 0, front: 0 }
  }
  fit(w, h) {
    const d = Math.min(devicePixelRatio || 1, 2.5)
    this.w = w
    this.h = h
    this.c.width = Math.round(w * d)
    this.c.height = Math.round(h * d)
    this.k.setTransform(d, 0, 0, d, 0, 0)
  }
  at(x, y, z = 0) {
    const [a, b] = this.stage.see(x, y, z)
    return [a * this.w, b * this.h]
  }
  text(s, x, y, colour, size = 16, align = 'left', weight = 800) {
    const { k } = this
    k.font = `${weight} ${size}px Overpass`
    k.textAlign = align
    k.textBaseline = 'middle'
    k.lineJoin = 'round'
    k.lineWidth = 5
    k.strokeStyle = 'rgba(255,255,255,.88)'
    k.strokeText(s, x, y)
    k.fillStyle = colour
    k.fillText(s, x, y)
  }
  arrow(x, y, x2, y2, colour, width = 5) {
    const { k } = this, a = Math.atan2(y2 - y, x2 - x), l = Math.hypot(x2 - x, y2 - y), s = Math.min(width * 2.6, l * 0.8)
    if (l < 3) return
    k.strokeStyle = k.fillStyle = colour
    k.lineWidth = width
    k.lineCap = 'butt'
    k.beginPath(); k.moveTo(x, y); k.lineTo(x2 - Math.cos(a) * s * 0.9, y2 - Math.sin(a) * s * 0.9); k.stroke()
    k.beginPath(); k.moveTo(x2, y2)
    for (const e of [0.42, -0.42]) k.lineTo(x2 - Math.cos(a + e) * s * 1.15, y2 - Math.sin(a + e) * s * 1.15)
    k.closePath(); k.fill()
  }
  draw(rig, show, dt) {
    const { k } = this, { water: w, x } = rig, X = w.L / 2, Z = w.D / 2, rest = BASE + rig.level, dark = this.stage.dye.dark
    k.save(); k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, this.c.width, this.c.height); k.restore()
    const small = this.w < 700 ? 14 : 17
    if (show.level) {                                                            // where it stands when nothing happens
      k.strokeStyle = INK; k.globalAlpha = 0.55; k.lineWidth = 1.5
      for (const s of [-1, 1]) { const [a, b] = this.at(x + s * X, rest, Z), [c] = this.at(x + s * (X + 0.018), rest, Z); k.beginPath(); k.moveTo(a, b); k.lineTo(c, b); k.stroke() }
      k.globalAlpha = 1
    }
    if (show.flag != null) {                                                     // still out of sight: that way
      const [a, b] = this.at(show.flag, 0.324, -0.30), y = Math.max(b, 72), e = this.w - 14
      if (a > this.w - 4) { this.text('flag', e - 27, y, INK, small, 'right'); this.arrow(e - 21, y, e, y, INK, 3.5) }
    }
    if (show.crest) {
      // the last high water at each wall, for a moment
      for (const s of ['rear', 'front']) this.keep[s] = Math.max(rig[s], this.keep[s] - dt * 0.05 - this.keep[s] * dt * 0.9)
      const side = this.keep.front >= this.keep.rear ? 'front' : 'rear', h = this.keep[side], s = side === 'front' ? 1 : -1
      if (h > 0.004) {
        const y = BASE + rig.level + h, [a, b0] = this.at(x + s * (X + 0.006), y, Z), [c] = this.at(x + s * (X + 0.034), y, Z), b = Math.max(b0, 66)   // a jet may go higher than the page has room
        k.strokeStyle = dark; k.lineWidth = 3; k.beginPath(); k.moveTo(a, b); k.lineTo(c, b); k.stroke()
        const word = `${Math.round(h * 1000)} mm up`, fits = s > 0 ? c + 90 < this.w : c - 90 > 0
        if (fits) this.text(word, c + s * 7, b, dark, small, s > 0 ? 'left' : 'right')
        else this.text(word, a - s * 12, b - 13, dark, small, s > 0 ? 'right' : 'left')         // no room beside the tank: inside, above the water
      }
    }
    if (show.lean) {
      const slope = (rig.front - rig.rear) / w.L, deg = (Math.atan(slope) * 180) / Math.PI
      if (Math.abs(deg) > 0.6) {
        const y1 = rest + rig.rear, y2 = rest + rig.front, [a, b] = this.at(x - X, y1, Z), [c, d] = this.at(x + X, y2, Z), [m, n] = this.at(x, rest, Z), [r] = this.at(x + X * 0.9, rest, Z)
        k.strokeStyle = INK; k.lineWidth = 1.5; k.setLineDash([5, 5]); k.beginPath(); k.moveTo(m, n); k.lineTo(r, n); k.stroke(); k.setLineDash([])
        k.strokeStyle = '#fff'; k.lineWidth = 6; k.beginPath(); k.moveTo(a, b); k.lineTo(c, d); k.stroke()
        k.strokeStyle = dark; k.lineWidth = 3; k.beginPath(); k.moveTo(a, b); k.lineTo(c, d); k.stroke()
        const q = Math.atan2(d - b, c - a), R = (r - m) * 0.8
        k.strokeStyle = dark; k.lineWidth = 2; k.beginPath(); k.arc(m, n, R, Math.min(0, q), Math.max(0, q)); k.stroke()
        this.text(`${Math.abs(deg).toFixed(0)}°`, m + Math.cos(q / 2) * R + 8, n + Math.sin(q / 2) * R, dark, small + 3)
      }
    }
    if (show.down) {                                                             // a plumb line that hangs in the tank and feels what the water feels
      const g = 9.80665, a = this.a = (this.a || 0) + (rig.a - (this.a || 0)) * Math.min(1, dt * 9), l = 0.085, n = Math.hypot(a, g), top = BASE + w.H + 0.055
      const [p, q] = this.at(x, top, 0), [r, s] = this.at(x - (a / n) * l * 1.35, top - (g / n) * l * 1.35, 0)
      this.arrow(p, q, r, s, INK, 4)
      this.text('down', p + 12, q + 2, INK, small)
    }
    if (show.push && Math.abs(rig.a) > 0.08) {
      const a = Math.max(-9, Math.min(9, rig.a)), s = Math.sign(a), [p, q] = this.at(x + s * (X + 0.036), 0.031, 0.1), [r] = this.at(x + s * (X + 0.036 + 0.05 * Math.abs(a)), 0.031, 0.1)
      this.arrow(p, q, r, q, RED, 7)
    }
    if (show.tick != null && show.tick < 1.1) {
      const [p, q] = this.at(x, BASE + w.H + 0.075, 0)
      k.globalAlpha = Math.max(0, 1 - show.tick * 0.85)
      this.text(show.tickText, p, q, '#00845a', small + 13 + (1 - Math.min(1, show.tick * 6)) * 8, 'center', 850)
      k.globalAlpha = 1
    }
  }
}
