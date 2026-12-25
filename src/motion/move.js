// Moves. A move is a handful of steps: at time t the acceleration (order 2) or how fast it changes (order 3) jumps by c. Everything else is their sum, exactly.
// Metres and seconds.

/** Full push, steady, full brake. Too short to reach full speed: it brakes as soon as it is half way. */
export function trapezoid(d, v, a) {
  const s = Math.sign(d) || 1,
    D = Math.abs(d)
  if (D < 1e-9) return { order: 2, steps: [], T: 0, d: 0, v: 0, a: 0 }
  if (D < (v * v) / a) v = Math.sqrt(D * a)
  const r = v / a,
    T = D / v + r
  return { order: 2, steps: [[0, s * a], [r, -s * a], [T - r, -s * a], [T, s * a]], T, d, v, a }
}

/** The same move with every change of push spread over e seconds. */
export function ease(m, e) {
  if (!(e > 1e-4) || m.order > 2) return m
  return { ...m, order: 3, steps: m.steps.flatMap(([t, c]) => [[t, c / e], [t + e, -c / e]]).sort((a, b) => a[0] - b[0]), T: m.T + e, ease: e }
}

/** Several smaller copies of a move, one after the other: impulses [[delay, share], ...] whose shares add up to one. That is all a shaper is. */
export function copies(m, imp) {
  return { ...m, steps: m.steps.flatMap(([t, c]) => imp.map(([dt, k]) => [t + dt, c * k])).sort((a, b) => a[0] - b[0]), T: m.T + imp.at(-1)[0], imp }
}

/**
 * The shares and delays that leave no wave of period T behind. n = 2: two pushes half a beat apart. n = 3: three, which forgive more.
 * The later ones are a little smaller, because the wave they have to meet has already lost some of its height (zeta).
 */
export function shaper(T, zeta = 0, n = 2) {
  const r = Math.sqrt(1 - zeta * zeta),
    K = Math.exp((-zeta * Math.PI) / r),
    h = T / 2 / r
  if (n === 1) return [[0, 1]]
  if (n === 2) return [[0, 1 / (1 + K)], [h, K / (1 + K)]]
  const s = 1 + 2 * K + K * K
  return [[0, 1 / s], [h, (2 * K) / s], [2 * h, (K * K) / s]]
}

/** Place, speed and push at time t. */
export function at(m, t, out = {}) {
  let x = 0,
    v = 0,
    a = 0
  if (m.track) return follow(m, t, out)
  if (t >= m.T) x = m.d
  else
    for (const [t0, c] of m.steps) {
      const u = t - t0
      if (u <= 0) break
      if (m.order === 2) ((x += (c * u * u) / 2), (v += c * u), (a += c))
      else ((x += (c * u * u * u) / 6), (v += (c * u * u) / 2), (a += c * u))
    }
  out.x = x
  out.v = v
  out.a = a
  return out
}

/** A move made by hand: places taken down every dt seconds. */
export function recorded(track, dt) {
  return { track, dt, T: (track.length - 1) * dt, d: track.at(-1) - track[0], order: 0, steps: [] }
}
function follow(m, t, out) {
  const { track: p, dt } = m,
    n = p.length - 1,
    imp = m.imp || [[0, 1]]
  let x = 0,
    v = 0,
    a = 0
  for (const [d, k] of imp) {
    const u = Math.max(0, Math.min(n, (t - d) / dt)),
      i = Math.min(n - 1, Math.floor(u)),
      f = u - i,
      g = (j) => p[Math.max(0, Math.min(n, j))],
      s0 = (g(i + 1) - g(i - 1)) / 2,
      s1 = (g(i + 2) - g(i)) / 2,
      in_ = (t - d) / dt > 0 && (t - d) / dt < n
    // a smooth curve through the places
    const A = 2 * g(i) - 2 * g(i + 1) + s0 + s1,
      B = -3 * g(i) + 3 * g(i + 1) - 2 * s0 - s1
    x += k * (((A * f + B) * f + s0) * f + g(i) - p[0])
    if (in_) {
      v += (k * ((3 * A * f + 2 * B) * f + s0)) / dt
      a += (k * (6 * A * f + 2 * B)) / (dt * dt)
    }
  }
  out.x = x
  out.v = v
  out.a = a
  return out
}

/** The whole recipe: how far, how fast, how hard, how gently, how many pushes. */
export function plan({ d, v, a, soft = 0, pushes = 1, T = 1, zeta = 0 }) {
  const m = ease(trapezoid(d, v, a), soft)
  return pushes > 1 ? copies(m, shaper(T, zeta, pushes)) : m
}

/** The push as the machine really gives it: from the places it is at every h seconds. Holds for moves made by hand as well. */
export function push(m, t, h = 1 / 240) {
  const a = at(m, t - h).x,
    b = at(m, t).x,
    c = at(m, t + h).x
  return (a - 2 * b + c) / (h * h)
}

/** The strongest push in a move. */
export function hardest(m, n = 400) {
  let k = 0
  const o = {}
  for (let i = 0; i <= n; i++) k = Math.max(k, Math.abs(at(m, (m.T * i) / n, o).a))
  return k
}
