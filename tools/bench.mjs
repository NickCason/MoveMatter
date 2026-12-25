// node tools/bench.mjs [rest|ring|tilt|all]: the water against the textbook, on the real graphics card, without a picture.
import { browser, watchdog, quiet } from './browser.mjs'
import { ring } from './ringfit.mjs'
const which = process.argv[2] || 'all', set = JSON.parse(process.env.SET || '{}'), tank = JSON.parse(process.env.TANK || '{}'), DT = +(process.env.DT || 1 / 120)
const dog = watchdog(+(process.env.CAP || 170))
const b = await browser(), p = await b.newPage()
quiet(p)
await p.goto((process.env.URL || 'http://127.0.0.1:5330') + '/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
console.log(await p.evaluate('gpu'))
const run = (o) => p.evaluate((o) => window.run(o), { tank, set, dt: DT, ...o })
const mm = (x) => (x * 1000).toFixed(2)
if (which === 'rest' || which === 'all') {
  const r = await run({ T: 4 }), i = r.info
  console.log(`rest   ${i.count} particles, grid ${i.grid}, atlas ${i.atlas}, ${i.ms.toFixed(1)} ms/step here`)
  for (const t of [0, 0.5, 1, 2, 3.99]) { const x = r.rows.find((q) => q[0] >= t); console.log(`  t ${t.toFixed(1)}  mean ${mm(x[1])} mm  lowest ${mm(x[6])}  highest ${mm(x[7])}`) }
  console.log('  counts', JSON.stringify(r.counts))
}
if (which === 'ring' || which === 'all') {
  const r = await run({ T: +(process.env.T || 7), accel: `t<.2?${process.env.A || 0.8}:0` }), m = r.info.modes[0]
  const s = r.rows.filter((q) => q[0] > 0.35).map((q) => [q[0], q[2]]), o = ring(s)
  console.log(`ring   period ${o.T.toFixed(4)} s, textbook ${m.T.toFixed(4)} s (${(100 * (o.T / m.T - 1)).toFixed(2)} %), damping ${(100 * o.zeta).toFixed(2)} %, first peak ${mm(o.first)} mm, last ${mm(o.last)}, mean height ${mm(r.rows.at(-1)[1])}`)
}
if (which === 'tilt' || which === 'all') {
  const r = await run({ T: 8, accel: `1*Math.min(1,t/3)` }), L = (tank.L ?? 0.4), last = r.rows.slice(-120)
  const q1 = last.reduce((s, q) => s + q[2], 0) / last.length
  console.log(`tilt   at 1 m/s2 the surface leans: first mode ${mm(q1)} mm, textbook ${mm((4 * L) / (Math.PI ** 2) / 9.80665)} mm`)
}
console.log('gl error', await p.evaluate('err()'))
await b.close(); clearTimeout(dog)
