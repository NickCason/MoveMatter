// Planned moves in the real water, beside what the quick model promises.
import { browser, watchdog, quiet } from './browser.mjs'
const dog = watchdog(+(process.env.CAP || 170)), b = await browser(), p = await b.newPage()
quiet(p); await p.goto('http://127.0.0.1:5330/lab/'); await p.waitForFunction('window.READY', null, { timeout: 20000 })
const T3 = 0.4132, list = JSON.parse(process.argv[2] || 'null') || [
  ['one push', { d: 0.8, v: 0.8, a: 0.8 / T3 }], ['two pushes', { d: 0.8, v: 0.8, a: 0.8 / T3, pushes: 2 }], ['three pushes', { d: 0.8, v: 0.8, a: 0.8 / T3, pushes: 3 }], ['eased over a beat', { d: 0.8, v: 0.8, a: 0.8 / T3, soft: 0.834 }], ['one gentle push', { d: 0.8, v: 0.5, a: 0.5 / T3 }], ['two gentle pushes', { d: 0.8, v: 0.5, a: 0.5 / T3, pushes: 2 }]]
const mm = (x) => (x * 1000).toFixed(1).padStart(6)
for (const [name, recipe, tank] of list) { const r = await p.evaluate((o) => window.move(o), { recipe, tank, dt: +(process.env.DT || 1 / 120) }); console.log(`${name.padEnd(20)} ${r.T.toFixed(2)} s | highest ${mm(r.peak)} mm (said ${mm(r.say.peak)}) | after the stop ${mm(r.left)} mm (said ${mm(r.say.left)}) | spilt ${(100 * r.spilt).toFixed(2)} %`) }
await b.close(); clearTimeout(dog)
