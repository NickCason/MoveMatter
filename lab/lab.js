// The water on the test bench: no picture, only numbers. Driven from tools/bench.mjs.
import { context } from '../src/gl/gl.js'
import { Water, G } from '../src/sim/water.js'
import { modes } from '../src/motion/slosh.js'

const gl = context(document.getElementById('c'))
window.gpu = (() => { const d = gl.getExtension('WEBGL_debug_renderer_info'); return d && gl.getParameter(d.UNMASKED_RENDERER_WEBGL) })()

/** Runs a motion accel(t) for T seconds and returns the water's height along the tank after every step, plus the counts at the end. */
window.run = async ({ tank = {}, set = {}, T = 4, dt = 1 / 120, accel = '0', every = 1 }) => {
  const w = new Water(gl, tank)
  Object.assign(w, set)
  const a = new Function('t', 'return ' + accel), rows = [], counts = []
  let v = 0
  const wait = async (all) => { for (let i = 0; i < 4000; i++) { w.poll((y, t) => rows.push([t, y]), (c, t) => counts.push([t, c])); if (!(all ? w.back.ring.length + w.backCount.ring.length : w.back.ring.length > 2)) return; await new Promise((r) => setTimeout(r, 0)) } }
  const n = Math.round(T / dt), t0 = performance.now()
  for (let i = 0; i < n; i++) {
    const ax = a(i * dt), shift = v * dt + ax * dt * dt / 2
    v += ax * dt
    w.step(dt, -ax, -G, 0, shift)
    if (i % every === 0) { w.measure((i + 1) * dt); await wait() }
  }
  w.measureCount(T)
  await wait(true)
  const ms = (performance.now() - t0) / n
  const L = w.L, m = modes(L, tank.depth ?? 0.12), N = w.nx
  const out = rows.map(([t, y]) => {
    let mean = 0, q = [0, 0, 0, 0], lo = 1e9, hi = -1e9
    for (let i = 0; i < N; i++) { mean += y[i] / N; lo = Math.min(lo, y[i]); hi = Math.max(hi, y[i]); for (let k = 1; k <= 4; k++) q[k - 1] += (2 / N) * y[i] * Math.cos(k * Math.PI * (i + 0.5) / N) }
    return [t, mean, ...q, lo, hi, y[0], y[N - 1]]
  })
  const info = { count: w.count, grid: [w.nx, w.ny, w.nz], atlas: [w.w, w.a], h: w.h, ms, T1: m[0].T, w1: m[0].w, modes: m }
  w.dispose()
  return { info, rows: out, counts: counts.map((c) => c[1]) }
}
window.err = () => gl.getError()
window.READY = true

/** Looks inside: after n steps, how much divergence is left in the cells of water, before and after the pressure. */
window.probe = async ({ at, tank = {}, set = {}, n = 30, dt = 1 / 120, accel = '0' }) => {
  const w = new Water(gl, tank); Object.assign(w, set)
  const a = new Function('t', 'return ' + accel), out = []
  const read = (f, att = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + att); const d = new Float32Array(w.w * w.a * 4); gl.readPixels(0, 0, w.w, w.a, gl.RGBA, gl.FLOAT, d); gl.readBuffer(gl.COLOR_ATTACHMENT0); return d }
  const id = (i, j, k) => 4 * (((k / w.cols | 0) * (w.ny + 3) + j + 1) * w.w + (k % w.cols) * (w.nx + 3) + i + 1)
  for (let s = 0; s < n; s++) {
    const ax = a(s * dt); w.step(dt, -ax)
    if (at ? at.includes(s) : s < 3 || s === n - 1) {
      const U0 = read(w.f.u0), U = read(w.f.u1), phi = read(w.f.phi), rho = read(w.f.splat), eq = read(w.f.eq), q = read(w.f.q[0])
      let cells = 0, d0 = 0, d1 = 0, m1 = 0, rs = 0, rn = 0, rl = 9, rh = 0, res = 0
      for (let k = 0; k < w.nz; k++) for (let j = 0; j < w.ny; j++) for (let i = 0; i < w.nx; i++) {
        const c = id(i, j, k); if (phi[c] >= 0) continue
        cells++
        const div = (V) => V[id(i + 1, j, k)] - V[c] + V[id(i, j + 1, k) + 1] - V[c + 1] + V[id(i, j, k + 1) + 2] - V[c + 2]
        d0 += Math.abs(div(U0)); const e = Math.abs(div(U)); d1 += e; m1 = Math.max(m1, e)
        const nb = [id(i + 1, j, k), id(i - 1, j, k), id(i, j + 1, k), id(i, j - 1, k), k < w.nz ? id(i, j, k + 1) : -1, k > 0 ? id(i, j, k - 1) : -1].reduce((s, x) => s + (x >= 0 ? q[x] : 0), 0)
        res += Math.abs(q[c] / eq[c + 1] - nb - eq[c])
        if (i > 1 && i < w.nx - 2 && j > 1 && j < 12 && k > 1 && k < w.nz - 2) { const r = rho[c + 3] / w.rho; rs += r; rn++; rl = Math.min(rl, r); rh = Math.max(rh, r) }
      }
      const mid = id(w.nx >> 1, 0, w.nz >> 1), col = []
      for (let j = 0; j < w.ny; j += 3) { const c = id(w.nx >> 1, j, w.nz >> 1); col.push([j, +phi[c].toFixed(2), +q[c].toFixed(3), +U[c + 1].toFixed(4), +(rho[c + 3] / w.rho).toFixed(2)]) }
      out.push({ s, cells, div0: d0 / cells, div1: d1 / cells, max1: m1, residual: res / cells, rho: [rl, rs / rn, rh], col })
    }
  }
  w.dispose(); return out
}

/** Where the particles are after n steps: how many cling to a wall, how unevenly they fill the cells, how fast they go. */
window.where = async ({ tank = {}, set = {}, at = [60, 240, 480], dt = 1 / 120, accel = '0' }) => {
  const w = new Water(gl, tank); Object.assign(w, set)
  const a = new Function('t', 'return ' + accel), out = []
  for (let s = 1; s <= at.at(-1); s++) {
    w.step(dt, -a(s * dt))
    if (!at.includes(s)) continue
    const f = w.f.p[w.now], P = new Float32Array(w.pw * w.ph * 4), V = [1, 2, 3].map(() => new Float32Array(w.pw * w.ph * 4))
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readPixels(0, 0, w.pw, w.ph, gl.RGBA, gl.FLOAT, P)
    V.forEach((v, i) => { gl.readBuffer(gl.COLOR_ATTACHMENT1 + i); gl.readPixels(0, 0, w.pw, w.ph, gl.RGBA, gl.FLOAT, v) }); gl.readBuffer(gl.COLOR_ATTACHMENT0)
    const N = w.count, box = new Float32Array(w.nx * w.ny * w.nz); let x0 = 0, x1 = 0, y0 = 0, z0 = 0, z1 = 0, e = 0, bad = 0, c = 0, top = 0
    for (let i = 0; i < N; i++) {
      const x = P[i * 4], y = P[i * 4 + 1], z = P[i * 4 + 2]; if (!(x > -1e6)) { bad++; continue } if (P[i * 4 + 3] >= 1) continue
      x0 += x < 0.1; x1 += x > w.nx - 0.1; y0 += y < 0.1; z0 += z < 0.1; z1 += z > w.nz - 0.1; top = Math.max(top, y)
      e += Math.hypot(V[0][i * 4], V[1][i * 4], V[2][i * 4]); c += Math.hypot(V[0][i * 4 + 1], V[0][i * 4 + 2], V[0][i * 4 + 3])
      if (x > 0 && x < w.nx && y < w.ny && z > 0 && z < w.nz) box[((z | 0) * w.ny + (y | 0)) * w.nx + (x | 0)]++
    }
    let hist = new Array(12).fill(0), lay = []
    for (let k = 1; k < w.nz - 1; k++) for (let j = 1; j < 10; j++) for (let i = 1; i < w.nx - 1; i++) hist[Math.min(11, box[(k * w.ny + j) * w.nx + i] / 2 | 0)]++
    for (let j = 0; j < w.ny; j += 1) { let q = 0; for (let k = 0; k < w.nz; k++) for (let i = 0; i < w.nx; i++) q += box[(k * w.ny + j) * w.nx + i]; lay.push(+(q / w.nx / w.nz).toFixed(1)) }
    out.push({ s, x0: x0 / N, x1: x1 / N, y0: y0 / N, z0: z0 / N, z1: z1 / N, speed: e / N, slope: c / N, bad, top, hist: hist.map((h) => +(h / (62 * 24 * 9)).toFixed(2)).join(' '), layers: lay.join(' ') })
  }
  w.dispose(); return out
}

window.census = async ({ tank = {}, set = {}, n = 360, dt = 1 / 120, accel = '0' }) => {
  const w = new Water(gl, tank); Object.assign(w, set)
  const a = new Function('t', 'return ' + accel)
  for (let s = 0; s < n; s++) w.step(dt, -a(s * dt))
  const f = w.f.p[w.now], P = new Float32Array(w.pw * w.ph * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readPixels(0, 0, w.pw, w.ph, gl.RGBA, gl.FLOAT, P)
  const st = {}, y = new Array(24).fill(0), ex = []
  for (let i = 0; i < w.count; i++) { const s = P[i * 4 + 3], k = s < 1 ? 'tank' : s < 2 ? 'air' : s < 3 ? 'stone' : 'carriage'; st[k] = (st[k] || 0) + 1; if (s < 1) { y[Math.max(0, Math.min(23, Math.floor(P[i * 4 + 1] * 2) + 2))]++; if (ex.length < 6 && P[i * 4 + 1] < 0.5) ex.push([...P.slice(i * 4, i * 4 + 4)].map((v) => +v.toFixed(3))) } }
  w.gather(); gl.bindFramebuffer(gl.FRAMEBUFFER, w.f.splat.f); const S = new Float32Array(w.w * w.a * 4); gl.readPixels(0, 0, w.w, w.a, gl.RGBA, gl.FLOAT, S)
  let sum = 0; for (let i = 3; i < S.length; i += 4) sum += S[i]
  w.dispose(); return { st, sum, y: y.join(' '), ex }
}

/** Energy per kilogram of the water in the tank over time: height (above all of it lying flat) and motion, in J/kg. */
window.energy = async ({ tank = {}, set = {}, T = 8, every = 60, dt = 1 / 120, accel = '0' }) => {
  const w = new Water(gl, tank); Object.assign(w, set)
  const a = new Function('t', 'return ' + accel), out = [], n = Math.round(T / dt)
  const P = new Float32Array(w.pw * w.ph * 4), V = [1, 2, 3].map(() => new Float32Array(w.pw * w.ph * 4))
  for (let s = 1; s <= n; s++) {
    w.step(dt, -a((s - 1) * dt))
    if (s % every) continue
    gl.bindFramebuffer(gl.FRAMEBUFFER, w.f.p[w.now].f); gl.readPixels(0, 0, w.pw, w.ph, gl.RGBA, gl.FLOAT, P)
    V.forEach((v, i) => { gl.readBuffer(gl.COLOR_ATTACHMENT1 + i); gl.readPixels(0, 0, w.pw, w.ph, gl.RGBA, gl.FLOAT, v) }); gl.readBuffer(gl.COLOR_ATTACHMENT0)
    let N = 0, y = 0, k = 0, sq = 0; const col = new Float32Array(w.nx * w.nz)
    for (let i = 0; i < w.count; i++) { if (P[i * 4 + 3] >= 1) continue; N++; y += P[i * 4 + 1]; k += (V[0][i * 4] ** 2 + V[1][i * 4] ** 2 + V[2][i * 4] ** 2) / 2; col[(P[i * 4 + 2] | 0) * w.nx + (P[i * 4] | 0)]++ }
    const flat = N / (w.rho * w.nx * w.nz) / 2
    out.push([s * dt, N / w.count, (y / N) * w.h * 1000, flat * w.h * 1000, G * w.h * (y / N - flat), k / N])
  }
  w.dispose(); return out
}

/** Where the time goes: each pass of one step, on the card's own clock, in milliseconds. */
window.clock = async ({ tank = {}, set = {}, steps = 40, dt = 1 / 120 }) => {
  const q = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!q) return 'no clock'
  const w = new Water(gl, tank); Object.assign(w, set); for (let i = 0; i < 30; i++) w.step(dt, i < 20 ? 3 : 0)
  const sum = {}, open = [], stack = []
  const names = new Map(Object.entries(w.prog).map(([k, v]) => [v.p, k]))
  const a = gl.drawArrays.bind(gl), b = gl.drawArraysInstanced.bind(gl); let cur = null
  const use = gl.useProgram.bind(gl); gl.useProgram = (p) => { cur = names.get(p); use(p) }
  let active = null
  const begin = (k) => { if (active === k) return; if (active) gl.endQuery(q.TIME_ELAPSED_EXT); active = k; if (k) { const z = gl.createQuery(); gl.beginQuery(q.TIME_ELAPSED_EXT, z); open.push([k, z]) } }
  gl.drawArrays = (...x) => { begin(cur); a(...x) }; gl.drawArraysInstanced = (...x) => { begin(cur); b(...x) }
  for (let i = 0; i < steps; i++) { w.step(dt, 0); begin(null); await new Promise((r) => setTimeout(r, 0)) }
  gl.drawArrays = a; gl.drawArraysInstanced = b; gl.useProgram = use
  for (const [k, z] of open) { for (let i = 0; i < 500 && !gl.getQueryParameter(z, gl.QUERY_RESULT_AVAILABLE); i++) await new Promise((r) => setTimeout(r, 2)); sum[k] = (sum[k] || 0) + gl.getQueryParameter(z, gl.QUERY_RESULT) / 1e6 / steps }
  w.dispose(); return sum
}

window.sink = async ({ tank = {}, set = {}, n = 95, dt = 1 / 120, accel = '0', top = 5 }) => {
  const w = new Water(gl, tank); Object.assign(w, set)
  const a = new Function('t', 'return ' + accel)
  const read = (f, att = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + att); const d = new Float32Array(w.w * w.a * 4); gl.readPixels(0, 0, w.w, w.a, gl.RGBA, gl.FLOAT, d); gl.readBuffer(gl.COLOR_ATTACHMENT0); return d }
  const id = (i, j, k) => 4 * (((k / w.cols | 0) * (w.ny + 3) + j + 1) * w.w + (k % w.cols) * (w.nx + 3) + i + 1), out = []
  for (let s = 0; s < n; s++) w.step(dt, -a(s * dt))
  const U0 = read(w.f.u0), U = read(w.f.u1), Sh = read(w.f.u1, 2), phi = read(w.f.phi), rho = read(w.f.splat), q = read(w.f.q[w.qNow]), eq = read(w.f.eq), all = []
  for (let k = 0; k < w.nz; k++) for (let j = 0; j < w.ny; j++) for (let i = 0; i < w.nx; i++) all.push([rho[id(i, j, k) + 3] / w.rho, i, j, k])
  all.sort((x, y) => y[0] - x[0]); const f = (x) => +x.toFixed(3)
  for (const [r, i, j, k] of all.slice(0, top)) { const c = id(i, j, k), X = id(i + 1, j, k), Y = id(i, j + 1, k), Z = id(i, j, k + 1); out.push({ r: f(r), at: [i, j, k], phi: f(phi[c]), nb: [id(i - 1, j, k), X, j ? id(i, j - 1, k) : c, Y, k ? id(i, j, k - 1) : c, Z].map((z) => f(phi[z])), p: f(q[c]), eq: [f(eq[c]), f(eq[c + 1]), f(eq[c + 2])], u: [f(U[c]), f(U[X])], v: [f(U[c + 1]), f(U[Y + 1])], w: [f(U[c + 2]), f(U[Z + 2])], shift: [f(Sh[c]), f(Sh[X]), f(Sh[c + 1]), f(Sh[Y + 1]), f(Sh[c + 2]), f(Sh[Z + 2])], flags: [U[c + 3], U[X + 3], U[Y + 3], U[Z + 3]] }) }
  w.dispose(); return out
}

import { plan, push, at } from '../src/motion/move.js'
import { foresee, beat } from '../src/motion/slosh.js'
/** A planned move in the real water, beside what the quick model said it would do. */
window.move = async ({ tank = {}, recipe, after = 3, dt = 1 / 120 }) => {
  const K = { L: 0.4, H: 0.2, D: 0.16, depth: 0.12, ...tank }, m = plan({ T: beat(K.L, K.depth), zeta: 0.011, ...recipe }), w = new Water(gl, K), rows = []
  const say = foresee({ L: K.L, depth: K.depth, rim: K.H }, (t) => push(m, t, dt), m.T, after)
  const n = Math.round((m.T + after) / dt), take = (y, t) => { const N = y.length; let a = 0, q = 0; for (let i = 0; i < N; i++) { a += y[i] / N; q += (2 / N) * y[i] * Math.cos((Math.PI * (i + 0.5)) / N) } rows.push([t, y[0] - a, y[N - 1] - a, q, a]) }
  let c = null
  for (let i = 0; i < n; i++) {
    const t = i * dt; w.step(dt, -push(m, t + dt / 2, dt)); w.measure(t + dt)
    for (let k = 0; k < 2000; k++) { w.back.poll((b, tag) => { const y = new Float32Array(w.nx); for (let i = 0; i < w.nx; i++) y[i] = b[i * 4] * w.h; take(y, tag) }); if (w.back.ring.length < 3) break; await new Promise((r) => setTimeout(r, 0)) }
  }
  w.measureCount(0); for (let k = 0; k < 500 && !c; k++) { w.poll(() => {}, (x) => (c = x)); await new Promise((r) => setTimeout(r, 1)) }
  w.dispose()
  const late = rows.filter((r) => r[0] > m.T + 0.05), peak = Math.max(...rows.map((r) => Math.max(r[1], r[2]))), left = Math.max(...late.map((r) => Math.max(Math.abs(r[1]), Math.abs(r[2])))), q = Math.max(...late.map((r) => Math.abs(r[3])))
  let sayLate = 0; for (let i = Math.ceil(m.T / say.dt); i < say.rear.length; i++) sayLate = Math.max(sayLate, Math.abs(say.rear[i]), Math.abs(say.front[i]))
  return { T: m.T, peak, left, q, say: { peak: say.peak, left: sayLate }, spilt: c && c.spilt }
}
