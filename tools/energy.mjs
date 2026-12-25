import { browser, watchdog, quiet } from './browser.mjs'
const dog = watchdog(150), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
for (const r of await p.evaluate((o) => window.energy(o), JSON.parse(process.argv[2] || '{}'))) console.log(`t ${r[0].toFixed(1)}  in tank ${(r[1] * 100).toFixed(1)}%  centre ${r[2].toFixed(1)} mm (flat ${r[3].toFixed(1)})  height ${(r[4] * 1000).toFixed(1)}  motion ${(r[5] * 1000).toFixed(1)}  sum ${((r[4] + r[5]) * 1000).toFixed(1)} mJ/kg`)
await b.close(); clearTimeout(dog)
