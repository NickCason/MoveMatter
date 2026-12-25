import { browser, watchdog, quiet } from './browser.mjs'
const dog = watchdog(150), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
for (const r of await p.evaluate(async (o) => [await window.census(o)], JSON.parse(process.argv[2] || '{}'))) { for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toPrecision(3); console.log(JSON.stringify(r)) }
await b.close(); clearTimeout(dog)
