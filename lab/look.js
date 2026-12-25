// One frame of the stage at a chosen moment of a chosen motion, for looking at. Driven from tools/look.mjs.
import { context } from '../src/gl/gl.js'
import { Water, G } from '../src/sim/water.js'
import { Stage } from '../src/render/stage.js'
import { MATTER } from '../src/matter.js'
const c = document.getElementById('c'), gl = context(c, { antialias: true, depth: true })
const stage = (window.stage = new Stage(gl, c)); let w, v = 0, x = 0, t = 0
stage.looks = 4
await document.fonts.load('900 40px Overpass')
window.setup = ({ W, H, matter = 'water', tank = {}, words = 'Don’t spill it.', x0 = -0.4, at = 0.105, size = 0.15 }) => {
  c.width = W; c.height = H; w = window.water = new Water(gl, { ...tank, thick: MATTER[matter].thick }); stage.dye = MATTER[matter]; stage.setWater(w); x = x0; v = 0; t = 0
  stage.write((k, m) => { k.font = `850 ${size * m.s}px Overpass`; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.fillText(words, ...m(0, at)) })
}
window.go = (accel, T, dt = 1 / 120) => { const a = new Function('t', 'return ' + accel); for (const e = t + T; t < e - 1e-6; t += dt) { const ax = a(t), s = v * dt + (ax * dt * dt) / 2; v += ax * dt; w.step(dt, -ax, -G, 0, s); x += s; stage.splash(x, 0.9995, dt) } w.measure(0); w.back.poll(() => {}) ; return { x, v, t } }
window.shoot = ({ cx = 0, cy = 0.17, span = 1.6, lift = 0.1 }) => { stage.look(cx, cy, span, lift, c.width, c.height); stage.refine(); stage.draw(x); gl.finish(); return gl.getError() }
window.READY = true
