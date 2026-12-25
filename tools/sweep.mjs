// Several settings, the same three trials: ring (small wave), slam then rest, and how much is left of the energy.
import { browser, watchdog, quiet } from './browser.mjs'
import { ring } from './ringfit.mjs'
const sets = JSON.parse(process.argv[2]), dog = watchdog(+(process.env.CAP || 600)), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
for (const set of sets) {
  const r = await p.evaluate((o) => window.run(o), { set, dt: 1 / 120, T: 6, accel: 't<.2?.8:0' }), o = ring(r.rows.filter((q) => q[0] > 0.35).map((q) => [q[0], q[2]]))
  const e = await p.evaluate((o) => window.energy(o), { set, T: 10, every: 120, accel: 't<2?6*Math.sign(Math.sin(t*7.5)):0' })
  console.log(JSON.stringify(set), `| ring ${(100 * (o.T / r.info.modes[0].T - 1)).toFixed(2)} % off, damping ${(100 * o.zeta).toFixed(2)} % | after a slam, mJ/kg at 3..10 s: ${e.slice(2).map((x) => ((x[4] + x[5]) * 1000).toFixed(0)).join(' ')}`)
}
await b.close(); clearTimeout(dog)
