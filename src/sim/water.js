// Water in a tank that is being moved, solved on the graphics card in the tank's own frame.
// Particles carry the water, a staggered grid makes it incompressible (APIC with a little of FLIP's memory).
import { Program, texture, target, bind, upload, Readback, QUAD } from '../gl/gl.js'
import * as S from './shaders.js'
import { ZETA } from '../motion/slosh.js'

export const G = 9.80665
const SIDE = 512 // particles live in a SIDE x rows picture

/** Cells along the tank, so that every tank costs about the same: eight particles to a cell, `budget` of them in all. */
export function resolution({ L, D, depth }, budget = 250000) {
  return Math.max(36, Math.min(96, 2 * Math.round(Math.cbrt((budget * L * L) / (8 * D * depth)) / 2)))
}

/**
 * How many sweeps the pressure needs. Each solve starts from the last one's answer. That only stays calm while a solve leaves less than a third
 * of any error behind (more, and errors that change sign from sweep to sweep feed themselves from step to step); here a sixth is asked for.
 */
export function sweeps(cells) {
  const deep = Math.max(6, cells * 1.15),
    rho = 1 - (Math.PI * Math.PI) / (24 * deep * deep)
  return { rho, n: 2 * Math.ceil(Math.acosh(6) / Math.acosh(1 / rho) / 2) }
}

/** How much of a wave the solver itself loses, by the number of steps in a second (measured with tools/bench.mjs, DT=). */
const own = (steps) => 0.0029 + Math.max(0, steps - 43) * 9.1e-5

export class Water {
  /** Lengths in metres: L along the travel, H to the rim, D across, depth of the water. */
  constructor(gl, { L = 0.4, H = 0.2, D = 0.16, depth = 0.12, n = 0, budget = 250000, head = 0.35, thick = 0, floor = [0.012, 0.048, 0.03, 0.01] } = {}) {
    this.gl = gl
    this.prog = programs(gl)
    this.iterations = 0 // 0: as many as the depth asks for
    this.keep = 0.3 // how much of its own motion a particle keeps (1: loses nothing, 0: only what the grid says)
    this.thick = thick // how thick it is: kinematic viscosity, m^2/s
    this.damping = ZETA // how fast waves die: made the same whatever the step, so that the water takes the same time on every machine
    this.push = [0.15, 0, 1] // how much of an error in density is made good in one step; how much is let pass; how much of a thinning
    this.budget = budget
    this.shape({ L, H, D, depth, n, head, floor })
  }

  shape({ L, H, D, depth, n, head, floor }) {
    const { gl } = this
    this.dispose()
    n ||= resolution({ L, D, depth }, this.budget)
    const h = L / n,
      nz = Math.max(4, 2 * Math.round(D / h / 2)), // even, because the picture is drawn four half-layers at a time
      rim = Math.max(4, Math.round(H / h)),
      ny = rim + Math.max(8, Math.round(rim * head)),
      TX = n + 3,
      TY = ny + 3,
      tiles = nz + 2,
      cols = Math.max(1, Math.min(tiles, Math.round(Math.sqrt((tiles * TY) / TX)))),
      rows = Math.ceil(tiles / cols)
    Object.assign(this, { L, H: rim * h, D: nz * h, depth, h, nx: n, ny, nz, rim, cols, rows })
    this.floor = [floor[0] / h, floor[1] / h, floor[2] / h, floor[3] / h]
    const w = (this.w = cols * TX),
      a = (this.a = rows * TY)
    this.G = { uG: [n, ny, nz, cols], uT: [TX, TY], uRim: rim, uAtlas: [w, a] }
    const T = (f, o) => this._keep(texture(gl, w, a, f, o))
    this.sheets = [T('rgba16f'), T('rgba16f'), T('rgba16f'), T('rgba16f')]
    this.splat = [T('rgba16f'), T('rgba16f')]
    this.u0 = T('rgba16f', { linear: true })
    this.ua = T('rgba16f', { linear: true })
    this.ub = T('rgba16f', { linear: true })
    this.u1 = T('rgba16f', { linear: true })
    this.du = T('rgba16f', { linear: true })
    this.u2 = T('rgba16f', { linear: true })
    this.d2 = T('rgba16f', { linear: true })
    this.s1 = T('rgba16f', { linear: true })
    this.s2 = T('rgba16f', { linear: true })
    this.phi = T('r16f', { linear: true })
    this.eq = T('rgba32f')
    this.q = [T('rgba32f'), T('rgba32f')]
    this.col = this._keep(texture(gl, n, nz, 'rgba16f', { linear: true }))
    this.row = this._keep(texture(gl, n, 1, 'rgba32f'))
    this.cnt = this._keep(texture(gl, 256, 1, 'rgba16f'))
    const F = (...t) => this._keep(target(gl, t))
    this.f = { sheets: F(...this.sheets), splat: F(...this.splat), u0: F(this.u0), ua: F(this.ua), ub: F(this.ub), u1: F(this.u1, this.du, this.s1), u2: F(this.u2, this.d2, this.s2), phi: F(this.phi), eq: F(this.eq), q: [F(this.q[0]), F(this.q[1])], col: F(this.col), row: F(this.row), cnt: F(this.cnt) }
    for (const f of [this.f.splat, this.f.u0, this.f.u1, this.f.u2, this.f.phi, this.f.eq, ...this.f.q]) {
      bind(gl, f)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    // particles: eight to a cell, on a lattice with a little disorder
    const layers = Math.max(1, Math.round((depth / h) * 2)),
      dy = depth / h / layers,
      N = (this.count = 4 * n * nz * layers)
    this.pw = SIDE
    this.ph = Math.ceil(N / SIDE)
    this.rho = (4 * n * nz * layers) / (n * nz * (depth / h)) // particles per cell
    this.layers = layers
    this.dy = dy
    const P = (f) => this._keep(texture(gl, this.pw, this.ph, f))
    this.p = [0, 1].map(() => [P('rgba32f'), P('rgba16f'), P('rgba16f'), P('rgba16f')])
    this.f.p = this.p.map((t) => F(...t))
    this.now = 0
    this.back = new Readback(gl, n, 1)
    this.backCount = new Readback(gl, 256, 1)
    this.fill()
  }

  _keep(x) {
    ;(this._all ||= []).push(x)
    return x
  }
  dispose() {
    const { gl } = this
    for (const x of this._all || []) x.t ? gl.deleteTexture(x.t) : gl.deleteFramebuffer(x.f)
    this._all = []
  }

  /** Calm water to the mark. */
  fill(seed = 1) {
    const { nx, nz, layers, dy, count, pw, ph } = this,
      a = new Float32Array(pw * ph * 4)
    let s = seed >>> 0 || 1
    const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5) * 0.16
    // in an order that is spread over the tank, so that neighbours in memory are neighbours in the water
    let i = 0
    for (let k = 0; k < nz * 2; k++)
      for (let j = 0; j < layers; j++)
        for (let x = 0; x < nx * 2; x++, i++) {
          a[i * 4] = Math.min(nx - 0.03, Math.max(0.03, x / 2 + 0.25 + r()))
          a[i * 4 + 1] = Math.max(0.03, (j + 0.5) * dy + r())
          a[i * 4 + 2] = Math.min(nz - 0.03, Math.max(0.03, k / 2 + 0.25 + r()))
        }
    for (; i < pw * ph; i++) a[i * 4 + 3] = 9
    upload(this.gl, this.p[this.now][0], a)
    const { gl } = this
    bind(gl, this.f.p[this.now])
    gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2, gl.COLOR_ATTACHMENT3])
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawBuffers([0, 1, 2, 3].map((k) => gl.COLOR_ATTACHMENT0 + k))
    for (const f of this.f.q) {
      bind(gl, f)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    this.lastDt = 0
  }

  /** Draws one quad per slice; faces: over the faces of the cells, of which there is one more each way. */
  _slices(prog, out, set, faces = 0, rim = 0) {
    const { gl } = this
    bind(gl, out)
    prog.use(this.G).set({ uSpan: [this.nx + faces, this.ny + faces], uFrom: rim }).set(set)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nz + faces)
  }

  /** What the particles say, on the grid. */
  gather() {
    const { gl, prog, f } = this,
      [P, A, B, C] = this.p[this.now]
    bind(gl, f.sheets)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    const how = this.how || prog.how
    prog[how].use(this.G).set({ uP: P, uA: A, uB: B, uC: C })
    if (how === 'tiles') gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count)
    else gl.drawArrays(gl.POINTS, 0, this.count)
    gl.disable(gl.BLEND)
    // the border of a tile counts too: water within half a cell of a wall belongs partly to it, and the faces there want to know
    this._slices(prog.merge, f.splat, { uA0: this.sheets[0], uA1: this.sheets[1], uB0: this.sheets[2], uB1: this.sheets[3] }, 1, 1)
    this._slices(prog.normalise, f.u0, { uS0: this.splat[0], uS1: this.splat[1] }, 1)
    this._slices(prog.surface, f.phi, { uS0: this.splat[0], uS1: this.splat[1], uRho: 1 / this.rho })
  }

  /** One step of dt seconds while the tank's frame feels the acceleration (fx, fy, fz), weight included. shift: how far the tank moved meanwhile, in metres. */
  step(dt, fx, fy = -G, fz = 0, shift = 0) {
    const { gl, prog, f, G: g } = this,
      F = [fx * dt, fy * dt, fz * dt]
    this.gather()
    const U = this._thicken(dt)
    this._slices(prog.equations, f.eq, { uU: U, uPhi: this.phi, uS0: this.splat[0], uF: F, uRho: 1 / this.rho, uPush: [this.push[0] * Math.min(2.2, dt * 120), this.push[1], this.push[2]] })
    // pressure
    const S = sweeps(this.depth / this.h),
      r2 = S.rho * S.rho,
      N = (this.iterations || S.n) * (this.lastDt ? 1 : 3)
    let w = 1,
      a = this.qNow || 0,
      b = 1 - a
    prog.pressure.use(g).set({ uSpan: [this.nx, this.ny], uE: this.eq, uKeep: [this.lastDt ? dt / this.lastDt : 0, 0, 0, 0] })
    for (let i = 0; i < N; i++) {
      bind(gl, f.q[b])
      prog.pressure.set({ uQ: this.q[a], uW: w })
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nz)
      if (i === 0) prog.pressure.set({ uKeep: [1, 1, 1, 1] })
      w = i === 0 ? 2 / (2 - r2) : 4 / (4 - r2 * w)
      ;[a, b] = [b, a]
    }
    this.qNow = a
    this.lastDt = dt
    this._slices(prog.project, f.u1, { uU: U, uPhi: this.phi, uQ: this.q[a], uS0: this.splat[0], uRho: 1 / this.rho, uF: F }, 1)
    this._slices(prog.extend, f.u2, { uU: this.u1, uD: this.du, uS: this.s1 }, 1)
    this._slices(prog.extend, f.u1, { uU: this.u2, uD: this.d2, uS: this.s2 }, 1)
    const k = Math.PI / this.L,
      w1 = Math.sqrt(G * k * Math.tanh(k * this.depth)),
      slow = Math.exp(-2 * w1 * Math.max(0, this.damping - own(1 / dt)) * dt)
    const [P, A, B, C] = this.p[this.now]
    bind(gl, f.p[1 - this.now])
    prog.move.use(g).set({ uP: P, uA: A, uB: B, uC: C, uU: this.u1, uD: this.du, uS: this.s1, uF: F, uDt: dt, uSeed: (this.seed = ((this.seed || 0) + 1) & 0xffff), uH: this.h, uSlow: slow, uKeep: this.thick > 1e-4 ? 0 : this.keep, uShift: shift / this.h, uFloor: this.floor })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    this.now = 1 - this.now
  }

  /** Honey and oil: motion spreads from cell to cell before anything else. Water is too thin for that to show. */
  _thicken(dt) {
    const k = (this.thick * dt) / (this.h * this.h)
    if (k < 1e-3) return this.u0
    let a = this.u0
    const n = Math.min(24, 2 * Math.ceil(2 + 4 * k))
    for (let i = 0; i < n; i++) {
      const b = i % 2 ? this.ua : this.ub
      this._slices(this.prog.thick, i % 2 ? this.f.ua : this.f.ub, { uU: this.u0, uV: a, uPhi: this.phi, uK: k }, 1)
      a = b
    }
    return a
  }

  /** Asks for the water's height along the tank and for the count of particles in it, in the air and spilt. Answers come through poll(). */
  measure(tag) {
    const { gl, prog, f } = this
    bind(gl, f.col)
    prog.columns.use(this.G).set({ uS0: this.splat[0], uRho: 1 / this.rho })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    bind(gl, f.row)
    prog.profile.use({ uCol: this.col, uNz: this.nz })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    this.back.request(f.row, tag)
  }
  measureCount(tag) {
    const { gl, prog, f } = this
    bind(gl, f.cnt)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    prog.count.use({ uP: this.p[this.now][0] })
    gl.drawArrays(gl.POINTS, 0, this.count)
    gl.disable(gl.BLEND)
    this.backCount.request(f.cnt, tag)
  }
  poll(onRow, onCount) {
    this.back.poll((a, tag) => {
      const n = this.nx,
        y = new Float32Array(n)
      for (let i = 0; i < n; i++) y[i] = a[i * 4] * this.h
      onRow(y, tag)
    })
    this.backCount.poll((a, tag) => {
      const c = [0, 0, 0]
      for (let i = 0; i < 256; i++) for (let k = 0; k < 3; k++) c[k] += a[i * 4 + k]
      onCount && onCount({ tank: c[0] / this.count, air: c[1] / this.count, spilt: c[2] / this.count }, tag)
    })
  }
}

let cache = new WeakMap()
function programs(gl) {
  if (cache.has(gl)) return cache.get(gl)
  const P = (v, f, n) => new Program(gl, v, f, n),
    p = {
      how: /Direct3D/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER)) ? 'tiles' : 'splat',
      splat: P(S.SPLAT_V, S.SPLAT_F, 'splat'),
      tiles: P(S.TILES_V, S.SPLAT_F, 'tiles'),
      merge: P(S.SLICES, S.MERGE, 'merge'),
      normalise: P(S.SLICES, S.NORMALISE, 'normalise'),
      thick: P(S.SLICES, S.THICK, 'thick'),
      surface: P(S.SLICES, S.SURFACE, 'surface'),
      equations: P(S.SLICES, S.EQUATIONS, 'equations'),
      pressure: P(S.SLICES, S.PRESSURE, 'pressure'),
      project: P(S.SLICES, S.PROJECT, 'project'),
      extend: P(S.SLICES, S.EXTEND, 'extend'),
      move: P(QUAD, S.MOVE, 'move'),
      columns: P(QUAD, S.COLUMNS, 'columns'),
      profile: P(QUAD, S.PROFILE, 'profile'),
      count: P(S.COUNT_V, S.COUNT_F, 'count')
    }
  cache.set(gl, p)
  return p
}
