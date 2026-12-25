import { browser, watchdog, quiet } from './browser.mjs'
const dog = watchdog(100), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
const o = JSON.parse(process.argv[2] || '{}')
for (const r of await p.evaluate((o) => window.probe(o), o)) { const { col, ...x } = r; console.log(JSON.stringify(x)); if (process.env.COL) for (const c of col) console.log('   y,phi,p,v,rho', c.join('  ')) }
await b.close(); clearTimeout(dog)
