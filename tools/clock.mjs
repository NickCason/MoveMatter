import { browser, watchdog, quiet } from './browser.mjs'
const dog = watchdog(100), b = await browser(), p = await b.newPage()
quiet(p)
await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
const r = await p.evaluate((o) => window.clock(o), JSON.parse(process.argv[2] || '{}'))
console.log(await p.evaluate('gpu')); if (typeof r === 'string') console.log(r); else { console.log(Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '), ' total', Object.values(r).reduce((a, b) => a + b, 0).toFixed(2), 'ms per step') }
await b.close(); clearTimeout(dog)
