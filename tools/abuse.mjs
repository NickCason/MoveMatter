// Violence, then rest: does the water survive it, is it all still there, does it come to rest?
import { browser, watchdog, quiet } from './browser.mjs'
const set = JSON.parse(process.env.SET || '{}'), tank = JSON.parse(process.env.TANK || '{}'), dog = watchdog(170), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
const A = process.env.A || 6, T = +(process.env.T || 9)
const r = await p.evaluate((o) => window.run(o), { tank, set, T, dt: 1 / 120, accel: `t<2?${A}*Math.sign(Math.sin(t*7.5)):0`, every: 4 })
console.log(await p.evaluate('gpu'), r.info.ms.toFixed(1), 'ms/step', JSON.stringify(r.counts[0]))
const tankShare = r.counts[0].tank
for (const t of [0.5, 1, 2, 3, 5, 7, 9, 12]) { const x = r.rows.find((q) => q[0] >= t - 0.02); if (x && t <= T) console.log(`  t ${t}  mean ${(x[1] * 1000).toFixed(1)}  low ${(x[6] * 1000).toFixed(1)}  high ${(x[7] * 1000).toFixed(1)}  mode1 ${(x[2] * 1000).toFixed(1)}`) }
await b.close(); clearTimeout(dog)
