// The textbook: waves in a rectangular tank, mode by mode. Metres and seconds.
//   w_n^2 = g k_n tanh(k_n h),  k_n = n pi / L,  height(x, t) = sum q_n(t) cos(k_n x)
// A tank pushed with a drives the odd modes only:  q_n'' + 2 z w_n q_n' + w_n^2 q_n = (4 / (n pi)) tanh(k_n h) a
// (x from the rear wall, a forwards: the water climbs the rear wall.)
export const G = 9.80665
/** How fast waves die down in here: from 50 mm to 5 mm in 13 s. In a real tank of this size it would take one to two minutes (friction at the glass alone gives 0.0025),
 *  and nobody wants to wait that long. */
export const ZETA = 0.024

export function modes(L, depth, N = 5) {
  const m = []
  for (let n = 1; n <= N; n += 2) {
    const k = (n * Math.PI) / L,
      t = Math.tanh(k * depth),
      w = Math.sqrt(G * k * t)
    m.push({ n, k, w, T: (2 * Math.PI) / w, c: (4 / (n * Math.PI)) * t })
  }
  return m
}
/** The beat of a tank: how long its longest wave takes there and back. */
export const beat = (L, depth) => modes(L, depth, 1)[0].T
/** How high the water stands at the wall when the push goes on and on. */
export const lean = (L, a) => (Math.abs(a) * L) / 2 / G

/**
 * What the water will do during a move, without solving the water: a fraction of a millisecond, so that every handle can be dragged and every "what if" answered.
 * accel(t) in m/s^2, for T seconds and `after` seconds more. Heights are at the rear and the front wall.
 */
export function foresee({ L, depth, rim = Infinity, zeta = ZETA }, accel, T, after = 2, dt = 1 / 240) {
  const m = modes(L, depth),
    q = m.map(() => 0),
    v = m.map(() => 0),
    n = Math.ceil((T + after) / dt),
    rear = new Float32Array(n + 1),
    front = new Float32Array(n + 1),
    free = rim - depth
  let peak = 0,
    left = 0,
    B = (0.5 * m[0].k) / Math.tanh(m[0].k * depth)
  for (let i = 1; i <= n; i++) {
    const a = accel((i - 0.5) * dt),
      steep = Math.min(1, Math.abs(q[0]) / Math.max(free, 1e-3)),
      z = zeta + 0.05 * steep * steep * steep // tall waves break and lose themselves faster
    let r = 0,
      f = 0
    for (let j = 0; j < m.length; j++) {
      const o = m[j]
      v[j] += (o.c * a - o.w * o.w * q[j] - 2 * z * o.w * v[j]) * dt
      q[j] += v[j] * dt
      r += q[j]
      f -= q[j]
    }
    const s = Math.min(B * q[0] * q[0], 0.35 * Math.abs(q[0])) // crests are higher than troughs are deep
    rear[i] = r + s
    front[i] = f + s
    peak = Math.max(peak, rear[i], front[i])
    if (Math.abs(i * dt - T) < dt / 2 || (T < dt && i === 1)) left = size(m, q, v)
  }
  return { rear, front, dt, peak, left, T, after, spills: peak > free, end: size(m, q, v) }
}
/** How tall the waves are whatever moment one looks: height and motion taken together. */
export const size = (m, q, v) => m.reduce((s, o, i) => s + Math.hypot(q[i], v[i] / o.w), 0)
/** How long a wave of height A needs to shrink to `calm`. */
export const patience = (A, calm, w, zeta = ZETA) => (A <= calm ? 0 : Math.log(A / calm) / (zeta * w))
