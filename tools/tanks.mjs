// Every tank against the textbook: how long its wave takes, how it dies down, whether it leans as it should.
import { browser, watchdog, quiet } from './browser.mjs'
import { ring } from './ringfit.mjs'
const dog = watchdog(+(process.env.CAP || 600)), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
const tanks = JSON.parse(process.argv[2] || 'null') || [
  { L: 0.4, H: 0.2, D: 0.16, depth: 0.12 }, { L: 0.4, H: 0.2, D: 0.16, depth: 0.06 }, { L: 0.4, H: 0.2, D: 0.16, depth: 0.03 }, { L: 0.4, H: 0.2, D: 0.16, depth: 0.16 },
  { L: 0.2, H: 0.12, D: 0.1, depth: 0.07 }, { L: 0.3, H: 0.2, D: 0.16, depth: 0.12 }, { L: 0.6, H: 0.2, D: 0.16, depth: 0.12 }, { L: 0.8, H: 0.2, D: 0.2, depth: 0.12 }]
const set = JSON.parse(process.env.SET || '{}')
for (const tank of tanks) {
  const T1 = (2 * Math.PI) / Math.sqrt(9.80665 * (Math.PI / tank.L) * Math.tanh((Math.PI / tank.L) * tank.depth))
  const r = await p.evaluate((o) => window.run(o), { tank, set, T: 0.3 + T1 * 7, accel: `t<${T1 / 4}?${process.env.A || 0.6}:0` }), o = ring(r.rows.filter((q) => q[0] > T1 * 0.45).map((q) => [q[0], q[2]])), i = r.info
  console.log(`${tank.L * 1000} x ${tank.H * 1000} x ${tank.D * 1000}, ${tank.depth * 1000} deep: ${o.T.toFixed(4)} s, textbook ${i.modes[0].T.toFixed(4)} (${(100 * (o.T / i.modes[0].T - 1)).toFixed(2)} %)  damping ${(100 * o.zeta).toFixed(2)} %  first ${(o.first * 1000).toFixed(1)} mm  ${i.count} particles, grid ${i.grid}, ${i.ms.toFixed(1)} ms`)
}
await b.close(); clearTimeout(dog)
