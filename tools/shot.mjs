// node tools/shot.mjs out.png '{"w":1600,"h":900,"hash":"carry","do":[["wait",1],["shot","a"],["drag",0.8,1.2],...]}'  uses the page the way a person does
import { devices } from 'playwright'
import { browser, watchdog, quiet } from './browser.mjs'
const [out, arg] = process.argv.slice(2), o = JSON.parse(arg || '{}'), dog = watchdog(+(process.env.CAP || 110)), b = await browser()
const c = await b.newContext(o.device ? { ...devices[o.device], defaultBrowserType: undefined } : { viewport: { width: o.w || 1600, height: o.h || 900 }, deviceScaleFactor: o.dpr || 1 }), p = await c.newPage(); quiet(p)
await p.goto((process.env.URL || 'http://127.0.0.1:5330') + '/' + (o.hash ? '#' + o.hash : '')); await p.waitForFunction('window.app && app.rig.t > 0.05', null, { timeout: 30000 })
for (const [what, ...a] of o.do || [['wait', 1], ['shot', '']]) {
  if (what === 'wait') await p.waitForTimeout(a[0] * 1000)
  else if (what === 'until') await p.waitForFunction(a[0], null, { timeout: (a[1] || 25) * 1000 }).catch(() => console.log('  never:', a[0]))
  else if (what === 'shot') { const f = out.replace('.png', (a[0] ? '-' + a[0] : '') + '.png'); await p.screenshot({ path: f }); console.log(f) }
  else if (what === 'click') await p.getByRole('button', { name: a[0], exact: a[1] !== false }).first().click({ timeout: 6000 }).catch((e) => console.log('  no button', a[0], e.message.split('\n')[0]))
  else if (what === 'down') { const q = await p.getByRole('button', { name: a[0] }).first().boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await p.mouse.down() }
  else if (what === 'up') await p.mouse.up()
  else if (what === 'set') await p.locator(`input[aria-label="${a[0]}"]`).first().evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }, a[1])
  else if (what === 'eval') console.log('  ', JSON.stringify(await p.evaluate(a[0])))
  else if (what === 'drag') {                                            // carry the tank: share of the way, seconds
    const [x, y, X] = await p.evaluate(() => { const q = document.getElementById('stage').getBoundingClientRect(), s = app.stage, f = (x) => s.see(x, 0.03, 0.105); const [a, b] = f(app.rig.x), [c] = f(app.rig.goal); return [q.left + a * q.width, q.top + b * q.height, q.left + c * q.width] })
    const full = await p.evaluate(() => { const q = document.getElementById('stage').getBoundingClientRect(), s = app.stage, k = ((s.see(0.1, 0.048, 0.1)[0] - s.see(0, 0.048, 0.1)[0]) * q.width) / 0.1; return 0.8 / Math.max(1 / k, 0.8 / (0.7 * q.width)) })
    await p.mouse.move(x, y); await p.mouse.down(); const n = Math.round(a[1] * 60)
    for (let i = 1; i <= n; i++) { const s = i / n, e = s * s * (3 - 2 * s); await p.mouse.move(x + full * a[0] * e, y); await p.waitForTimeout(12) }
    await p.waitForTimeout(350); await p.mouse.up()
  }
}
await b.close(); clearTimeout(dog)
