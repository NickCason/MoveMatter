/** Period and damping of a ringing series [[t, x]...] from its zero crossings and peaks. */
export function ring(s) {
  const z = [], pk = []
  for (let i = 1; i < s.length - 1; i++) {
    if (s[i - 1][1] <= 0 && s[i][1] > 0) z.push(s[i - 1][0] + ((s[i][0] - s[i - 1][0]) * -s[i - 1][1]) / (s[i][1] - s[i - 1][1]))
    if (Math.abs(s[i][1]) > Math.abs(s[i - 1][1]) && Math.abs(s[i][1]) >= Math.abs(s[i + 1][1]) && Math.abs(s[i][1]) > 2e-4) pk.push([s[i][0], Math.abs(s[i][1])])
  }
  const T = (z.at(-1) - z[0]) / (z.length - 1)
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0
  for (const [t, a] of pk) { const y = Math.log(a); n++; sx += t; sy += y; sxx += t * t; sxy += t * y }
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx)
  return { T, zeta: (-slope * T) / (2 * Math.PI), first: pk[0]?.[1], last: pk.at(-1)?.[1], n: z.length }
}
