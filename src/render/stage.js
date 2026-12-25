// The stage: a wall of light, a black stone, a carriage on two rails and a glass tank on it.
import { Program, texture, target, bind, QUAD } from '../gl/gl.js'
import * as S from './shaders.js'
import { MATTER } from '../matter.js'

export const BASE = 0.048 // height of the inside of the tank over the stone
const PANE = 0.0045 // thickness of the glass
const WALL = { x: -1.4, y: 0, w: 2.8, h: 0.7, px: 4096 } // the printed part of the wall, repeated along it

const LOOKS = { 1: [[0, 0]], 2: [[-0.25, -0.25], [0.25, 0.25]], 4: [[-0.125, -0.375], [0.375, -0.125], [0.125, 0.375], [-0.375, 0.125]] } // parts of a pixel

export class Stage {
  constructor(gl, canvas) {
    Object.assign(this, { gl, canvas, eye: [0, 0.3, 2], vp: new Float32Array(16), dye: MATTER.water, grab: 0, scroll: 0, shutter: 1 / 90, looks: 1, ratio: 1 })
    const P = (v, f, n) => new Program(gl, v, f, n)
    this.prog = {
      wall: P(S.BACK_V, S.WALL_F, 'wall'),
      stone: P(S.BACK_V, S.STONE_F, 'stone'),
      part: P(S.PART_V, S.PART_F, 'part'),
      plane: P(S.PLANE_V, S.PLANE_F, 'plane'),
      fine: P(S.FINE_V, S.FINE_F, 'fine'),
      tank: P(S.TANK_V, S.TANK_F, 'tank'),
      drop: P(S.DROP_V, S.DROP_F, 'drop'),
      spray: P(QUAD, S.SPRAY_F, 'spray'),
      wet: P(S.WET_V, S.WET_F, 'wet'),
      dry: P(QUAD, S.DRY_F, 'dry')
    }
    this.sheet = document.createElement('canvas')
    this.sheet.width = WALL.px
    this.sheet.height = Math.round((WALL.px * WALL.h) / WALL.w)
    this.print = texture(gl, this.sheet.width, this.sheet.height, 'r8', { linear: true, mips: true, repeat: true })
    const an = gl.getExtension('EXT_texture_filter_anisotropic')
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    this.wetT = [0, 1].map(() => texture(gl, 1024, 256, 'r16f', { linear: true }))
    this.wetF = this.wetT.map((t) => target(gl, [t]))
    this.wetBox = [-1.1, -0.28, 1 / 2.2, 1 / 0.55]
    this.wetF.forEach((f) => (bind(gl, f), gl.clearColor(0, 0, 0, 0), gl.clear(gl.COLOR_BUFFER_BIT)))
    this.meshes()
  }

  // -------------------------------------------------- geometry

  meshes() {
    const { gl } = this,
      v = [],
      idx = [],
      A = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1]
      ],
      at = (c, f) => c * 3 + f,
      corner = (c) => [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]
    // a box with bevelled edges: each corner stands three times, once for each face
    for (let c = 0; c < 8; c++) for (let f = 0; f < 3; f++) v.push(...corner(c), ...A[f].map((a, i) => a * corner(c)[i]))
    const tri = (a, b, c) => {
      const p = (i) => [0, 1, 2].map((k) => v[i * 6 + k] * 2 + v[i * 6 + 3 + k]),
        [x, y, z] = [a, b, c].map(p),
        u = y.map((n, i) => n - x[i]),
        w = z.map((n, i) => n - x[i]),
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
      n[0] * x[0] + n[1] * x[1] + n[2] * x[2] > 0 ? idx.push(a, b, c) : idx.push(a, c, b)
    }
    for (let f = 0; f < 3; f++)
      for (const s of [0, 1]) {
        const [a, b] = [1 << (f + 1) % 3, 1 << (f + 2) % 3],
          o = s << f
        tri(at(o, f), at(o | a, f), at(o | b, f))
        tri(at(o | a, f), at(o | a | b, f), at(o | b, f))
      }
    for (let e = 0; e < 3; e++)
      for (let q = 0; q < 4; q++) {
        const f = (e + 1) % 3,
          g = (e + 2) % 3,
          o = ((q & 1) << f) | ((q >> 1) << g),
          p = o | (1 << e)
        tri(at(o, f), at(p, f), at(o, g))
        tri(at(p, f), at(p, g), at(o, g))
      }
    for (let c = 0; c < 8; c++) tri(at(c, 0), at(c, 1), at(c, 2))
    this.boxes = this._mesh(v, idx)
    const r = [],
      ri = [],
      n = 40
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 * Math.PI,
        c = Math.cos(t),
        s = Math.sin(t)
      for (const x of [-1, 1]) r.push(x, c, s, 0, c, s)
      for (const x of [-1, 1]) r.push(x, c, s, x, 0, 0)
      if (i < n) {
        const b = i * 4
        ri.push(b, b + 1, b + 4, b + 1, b + 5, b + 4)
        if (i) ri.push(2, b + 2, b + 6, 3, b + 7, b + 3)
      }
    }
    this.bars = this._mesh(r, ri)
  }

  _mesh(v, idx) {
    const { gl } = this,
      vao = gl.createVertexArray(),
      b = gl.createBuffer(),
      e = gl.createBuffer(),
      i = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, i)
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(2 + k)
      gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, 48, k * 16)
      gl.vertexAttribDivisor(2 + k, 1)
    }
    gl.bindVertexArray(this.vao0 || (this.vao0 = gl.createVertexArray()))
    return { vao, i, n: idx.length, count: 0 }
  }

  /** The machine around a tank of these inner measures. Rows: middle, bevel, half size, material, moves with the tank, round, -. */
  build({ L, H, D }) {
    const { gl } = this,
      X = L / 2,
      Z = D / 2,
      box = [],
      bar = [],
      B = (x, y, z, hx, hy, hz, bevel, mat, moves = 1) => box.push(x, y, z, bevel, hx, hy, hz, mat, moves, 0, 0, 0),
      R = (x, y, z, hx, r, mat, moves = 1) => bar.push(x, y, z, 0, hx, r, r, mat, moves, 1, 0, 0),
      rz = 0.052
    this.size = { L, H, D }
    for (const s of [-1, 1]) {
      B(0, 0.0095, s * rz, 6, 0.0095, 0.0095, 0.0012, 1, 0)
      for (const e of [-1, 1]) B(e * (X - 0.05), 0.0155, s * rz, 0.03, 0.0105, 0.017, 0.002, 2)
    }
    R(0, 0.011, 0, 6, 0.0065, 1, 0)
    B(0, 0.032, 0, X + 0.03, 0.006, 0.088, 0.0014, 0)
    B(0, 0.0405, 0, X + 0.012, 0.0025, Z + 0.012, 0.001, 6)
    // the grip
    B(0, 0.030, 0.1035, 0.085, 0.0105, 0.0125, 0.0045, 3)
    // edges of the glass
    const y0 = BASE - 0.0045,
      hy = (H + 0.0045) / 2
    for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * (X + PANE / 2), y0 + hy, b * (Z + PANE / 2), PANE / 2, hy, PANE / 2, 0.0008, 4)
    for (const b of [-1, 1]) B(0, BASE + H, b * (Z + PANE / 2), X, 0.0012, PANE / 2, 0.0008, 4)
    for (const a of [-1, 1]) B(a * (X + PANE / 2), BASE + H, 0, PANE / 2, 0.0012, Z, 0.0008, 4)
    for (const [m, d] of [
      [this.boxes, box],
      [this.bars, bar]
    ]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.i)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW)
      m.count = d.length / 12
    }
  }

  setWater(w) {
    const { gl } = this
    this.water = w
    if (this.fine) {
      gl.deleteTexture(this.fine.t)
      this.fineF.forEach((f) => gl.deleteFramebuffer(f.f))
      gl.deleteTexture(this.plane.t)
      gl.deleteFramebuffer(this.planeF.f)
    }
    const c = Math.max(1, Math.floor(2048 / (w.nx * 2)))
    this.pl = [w.nx * 2, w.ny * 2, c]
    this.plane = texture(gl, w.nx * 2 * Math.min(c, w.nz), w.ny * 2 * Math.ceil(w.nz / c), 'rg16f')
    this.planeF = target(gl, [this.plane])
    this.fine = texture(gl, w.nx * 2, w.ny * 2, 'rg16f', { d: w.nz * 2, linear: true })
    this.fineF = []
    for (let k = 0; k < w.nz * 2; k += 4) this.fineF.push(target(gl, [0, 1, 2, 3].map((i) => [this.fine, k + i])))
    this.build(w)
  }

  /** Dries the stone. */
  wipe(f) {
    const { gl } = this
    bind(gl, f)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  // -------------------------------------------------- print on the wall

  /** draw(ctx, m): m(x, y) gives the place of a point in metres, m.s the pixels to a metre. Ink is black. */
  write(draw) {
    const c = this.sheet.getContext('2d', { alpha: false }),
      { width: w, height: h } = this.sheet,
      s = w / WALL.w
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#fff'
    c.fillRect(0, 0, w, h)
    c.fillStyle = c.strokeStyle = '#000'
    const m = (x, y) => [(x - WALL.x) * s, h - (y - WALL.y) * s]
    m.s = s
    draw(c, m)
    const { gl } = this
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.bindTexture(gl.TEXTURE_2D, this.print.t)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, this.sheet)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  // -------------------------------------------------- camera

  /** Looks at (x, y) from in front. span: how many metres of the track fit across the picture at the tank. lift: how far the eye is above. */
  look(x, y, span, lift, w, h, off = 0) {
    const fov = 0.36,
      dist = span / (2 * Math.tan(fov / 2)) / Math.max(w / h, 0.01),
      eye = [x, y + lift * dist, dist * Math.sqrt(1 - lift * lift)],
      f = 1 / Math.tan(fov / 2),
      a = w / h,
      n = 0.05,
      far = 30,
      z = norm([eye[0] - x, eye[1] - y, eye[2]]),
      r = norm(cross([0, 1, 0], z)),
      u = cross(z, r),
      d = (q) => -(q[0] * eye[0] + q[1] * eye[1] + q[2] * eye[2]),
      V = [r[0], u[0], z[0], 0, r[1], u[1], z[1], 0, r[2], u[2], z[2], 0, d(r), d(u), d(z), 1],
      P = [f / a, 0, 0, 0, 0, f, 0, 0, off, 0, (far + n) / (n - far), -1, 0, 0, (2 * far * n) / (n - far), 0]
    this.eye = eye
    this.dist = dist
    this.pxm = (h * f) / 2 // pixels to a metre, one metre away
    this.vp = mul(P, V)
    this.inv = invert(this.vp)
    this.w = w
    this.h = h
    return this
  }
  /** Where a point of the stage is on the screen, 0..1 from the upper left. */
  see(x, y, z = 0) {
    const m = this.vp,
      w = m[3] * x + m[7] * y + m[11] * z + m[15]
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5]
  }
  /** Which x on the track lies under a place of the screen, at depth z and near height y. */
  under(sx, z = 0.1, y = 0.05) {
    const a = this.see(0, y, z)[0],
      b = this.see(0.1, y, z)[0]
    return ((sx - a) / (b - a)) * 0.1
  }

  // -------------------------------------------------- drawing

  refine() {
    const { gl, water: w, prog, pl } = this
    bind(gl, this.planeF)
    prog.plane.use({ uPhi: w.phi, uU: w.u0, uG: w.G.uG, uT: w.G.uT, uAtlas: w.G.uAtlas, uPl: pl, uSize: [this.plane.w, this.plane.h] })
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.nz)
    prog.fine.use({ uPlane: this.plane, uPl: pl, uG: w.G.uG })
    this.fineF.forEach((f, i) => {
      bind(gl, f)
      prog.fine.set({ uLayer: i * 4 })
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    })
  }

  /** Marks where drops have landed since the last call. */
  splash(tankX, keep = 1, land = 0) {
    const { gl, water: w, prog } = this,
      [a, b] = this.wetF
    bind(gl, b)
    prog.dry.use({ uWet: this.wetT[0], uStep: [1 / 1024, 1 / 256], uKeep: keep })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    this.wetT.reverse()
    this.wetF.reverse()
    if (land) this._land(tankX, land)
  }
  _land(tankX, time) {
    const { gl, water: w, prog } = this
    bind(gl, this.wetF[0])
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    prog.wet.use({ uP: w.p[w.now][0], uLo: [tankX - w.L / 2, BASE, -w.D / 2], uCell: w.h, uNew: 2 + time * 0.0999, uWetBox: this.wetBox })
    gl.drawArrays(gl.POINTS, 0, w.count)
    gl.disable(gl.BLEND)
  }

  draw(tankX, { drops = true } = {}) {
    const { gl, water: w, prog, canvas } = this,
      d = this.dye,
      lo = [tankX - w.L / 2, BASE, -w.D / 2],
      hi = [tankX + w.L / 2, BASE + w.ny * w.h, w.D / 2],
      world = { uWall: this.print, uWallBox: [WALL.x, WALL.y, WALL.w, WALL.h], uEye: this.eye, uVP: this.vp, uGlow: this.glow ?? 0, uScroll: [this.scroll, 0], uLod: Math.max(0, Math.log2(((this.dist + 0.3) / this.pxm) * (WALL.px / WALL.w))) },
      reach = this.dist * 2
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 1)
    gl.clearDepth(1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    const plane = [this.eye[0] - reach, this.eye[0] + reach, 6, 0.6]
    prog.wall.use(world).set({ uPlane: plane })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    prog.stone.use(world).set({ uPlane: plane, uWet: this.wetT[0], uWetBox: this.wetBox, uRow: w.col, uTankAt: [tankX, w.L / 2, w.D / 2, BASE], uDye: d.dye, uLevel: w.h })
    gl.drawArrays(gl.TRIANGLE_STRIP, 4, 4)
    prog.part.use(world).set({ uTankX: tankX, uGrab: this.grab })
    for (const m of [this.boxes, this.bars]) {
      gl.bindVertexArray(m.vao)
      gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, m.count)
    }
    gl.bindVertexArray(this.vao0)
    gl.enable(gl.CULL_FACE)
    prog.tank.use(world).set({ uLo: lo, uHi: hi, uN: [w.nx, w.ny, w.nz], uCell: w.h, uRimY: BASE + w.H, uFine: this.fine, uCol: w.col, uDye: d.dye, uBody: d.body, uMilk: d.milk, uMetal: d.metal, uDim: 1, uFroth: d.froth, uTurns: [6, 46] })
    // Edges of water are found by looking, not by drawing, so nothing smooths them: several looks from a fraction of a pixel aside do, each new one weighed into the mean.
    gl.depthMask(false)
    LOOKS[this.looks].forEach(([x, y], i) => {
      if (i === 1) gl.enable(gl.BLEND)
      if (i) (gl.blendColor(0, 0, 0, 1 / (i + 1)), gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA))
      prog.tank.set({ uAside: [(2 * x) / canvas.width, (2 * y) / canvas.height] })
      gl.drawArrays(gl.TRIANGLES, 0, 36)
    })
    gl.disable(gl.BLEND)
    gl.depthMask(true)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.DEPTH_TEST)
    if (drops) this.spray(world, lo, tankX)
  }

  /** Water in flight. Its picture covers only the surroundings of the tank; so on a coarse screen it can be finer than the screen, and drops smaller than a pixel still count.
   *  ratio: pixels of the picture to one of the page. */
  spray(world, lo, tankX) {
    const { gl, water: w, prog, canvas, dye: d } = this,
      { width: cw, height: H } = canvas,
      W = Math.min(cw, 2 * Math.round(((w.L / 2 + 0.8) * this.pxm) / this.dist)),
      x = Math.max(0, Math.min(cw - W, Math.round(this.see(tankX, BASE)[0] * cw - W / 2))),
      k = Math.min(this.ratio < 1.6 ? 2 : 1, Math.sqrt(1.5e6 / (W * H))),
      tw = Math.round(W * k),
      th = Math.round(H * k),
      uPart = [(2 * x + W) / cw - 1, 0, cw / W, 1]
    if (!this.thick || this.thick.w !== tw || this.thick.h !== th) {
      if (this.thick) (gl.deleteTexture(this.thick.t), gl.deleteFramebuffer(this.thickF.f))
      this.thick = texture(gl, tw, th, 'r16f', { linear: true, mips: true })
      this.thickF = target(gl, [this.thick])
    }
    bind(gl, this.thickF)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    prog.drop.use({ uVP: this.vp, uG: w.G.uG, uT: w.G.uT, uP: w.p[w.now][0], uA: w.p[w.now][1], uB: w.p[w.now][2], uBlur: this.shutter, uPhi: w.phi, uLo: lo, uEye: this.eye, uCell: w.h, uPx: this.pxm * k, uPart })
    gl.drawArrays(gl.POINTS, 0, w.count)
    gl.bindTexture(gl.TEXTURE_2D, this.thick.t)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(x, 0, W, H)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    prog.spray.use(world).set({ uThick: this.thick, uPix: [1 / tw, 1 / th], uInv: this.inv, uDye: d.dye, uBody: d.body, uMetal: d.metal, uMilk: d.milk, uSpan: (2 * this.dist) / (this.pxm * k), uPart, uFiner: Math.max(0, Math.log2(k)) })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.disable(gl.BLEND)
  }
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm = (a) => {
    const l = Math.hypot(...a)
    return a.map((x) => x / l)
  },
  mul = (a, b) => {
    const o = new Float32Array(16)
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]
    return o
  }

function invert(m) {
  // Gauss and Jordan, once a frame
  const a = Array.from({ length: 4 }, (_, r) => [0, 1, 2, 3].map((c) => m[c * 4 + r]).concat([0, 1, 2, 3].map((c) => +(c === r))))
  for (let i = 0; i < 4; i++) {
    let p = i
    for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r
    ;[a[i], a[p]] = [a[p], a[i]]
    const d = a[i][i]
    a[i] = a[i].map((x) => x / d)
    for (let r = 0; r < 4; r++) if (r !== i) {
      const f = a[r][i]
      a[r] = a[r].map((x, k) => x - f * a[i][k])
    }
  }
  const o = new Float32Array(16)
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c]
  return o
}
