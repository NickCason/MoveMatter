// node tools/look.mjs out.png '{"W":..,"H":..,"accel":"..","t":[..],"cam":{..}}'  one picture per moment
import { browser, watchdog, quiet } from './browser.mjs'
const out = process.argv[2], o = JSON.parse(process.argv[3] || '{}'), { W = 1600, H = 800, accel = '0', t = [0.05], cam = {}, set = {} } = o
const dog = watchdog(100), b = await browser(), p = await b.newPage({ viewport: { width: W, height: H } })
quiet(p); await p.goto('http://127.0.0.1:5330/lab/look.html'); await p.waitForFunction('window.READY', null, { timeout: 25000 })
await p.evaluate((o) => window.setup(o), { W, H, ...set }); let last = 0
for (const [i, s] of t.entries()) { const at = await p.evaluate(([a, d]) => window.go(a, d), [accel, s - last]); last = s; const e = await p.evaluate((c) => window.shoot(typeof c.cx === 'string' ? { ...c, cx: 0 } : c), cam); if (e) console.log('gl error', e); await p.locator('#c').screenshot({ path: t.length > 1 ? out.replace('.png', `-${i}.png`) : out }); console.log(s, JSON.stringify(at)) }
await b.close(); clearTimeout(dog)
