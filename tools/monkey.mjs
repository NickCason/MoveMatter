// Presses, pulls and drags whatever there is, in any order, on every page, and tells of each error and of what led to it. node tools/monkey.mjs [seed] [actions for each idea]
import { browser, watchdog } from './browser.mjs'
const [seed = 1, count = 45] = process.argv.slice(2).map(Number), dog = watchdog(+(process.env.CAP || 170)), url = process.env.URL || 'http://127.0.0.1:5330/'
let s = seed; const rnd = (n) => ((s = (s * 48271) % 2147483647), n ? s % n : s / 2147483647), pickOne = (a) => a[rnd(a.length)]
const b = await browser(), p = await b.newPage({ viewport: { width: +(process.env.W || 1000), height: +(process.env.H || 640) } }), did = [], seen = new Map()
p.on('pageerror', (e) => { const k = String(e.stack || e).split('\n').slice(0, 2).join(' ').replace(/\?t=\d+/g, ''); if (!seen.has(k)) seen.set(k, did.slice(-5)) }); p.on('console', (m) => m.type() === 'error' && !seen.has(m.text()) && seen.set(m.text(), did.slice(-5)))
await p.addInitScript(() => { try { sessionStorage.setItem('mm-pace', JSON.stringify({ budget: 45000 })) } catch {} }) // few particles: here it is the page that is being tested
await p.goto(url); await p.waitForFunction('window.app && app.rig.t > 0', null, { timeout: 60000 })
const ids = await p.$$eval('#ideas button', (a) => a.map((x) => x.dataset.id)), pages = new Set()
for (const id of ids) {
  await p.evaluate((id) => app.open(id), id); did.push('open ' + id)
  for (let i = 0; i < count; i++) {
    pages.add(await p.evaluate('app.idea.id + app.page'))
    const what = rnd(10)
    if (what < 6) {
      const all = await p.$$('#controls button, #talk button, #tools button'), e = all.length ? pickOne(all) : null; if (!e) continue
      const t = await e.textContent().catch(() => ''); did.push(`${id}: “${t}”`)
      if (/^Next: /.test(t)) continue                                                             // stay with this idea until its turn is over
      if (/^Hold/.test(t)) { const q = await e.boundingBox(); if (q) { await p.mouse.move(q.x + 9, q.y + 9); await p.mouse.down(); await p.waitForTimeout(100 + rnd(1500)); await p.mouse.up() } } else await e.click({ timeout: 1500, force: true }).catch(() => {})
    } else if (what < 8) {
      const all = await p.$$('#controls input[type=range]'); if (!all.length) continue
      const e = pickOne(all), v = rnd(); did.push(`${id}: a handle to ${(v * 100) | 0}%`)
      await e.evaluate((e, v) => { e.value = +e.min + v * (e.max - e.min); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })) }, v).catch(() => {})
    } else {
      const q = await p.locator('#stage').boundingBox(), x = await p.evaluate(() => app.stage.see(app.rig.x, 0.05)[0]), y = q.y + q.height * 0.72, to = q.x + q.width * rnd(); did.push(`${id}: drag to ${(to | 0)}`)
      await p.mouse.move(q.x + q.width * x, y); await p.mouse.down(); await p.mouse.move(to, y, { steps: 6 }); await p.waitForTimeout(rnd(300)); await p.mouse.up()
    }
    await p.waitForTimeout(rnd(3) ? 40 + rnd(500) : 2500 + rnd(3500))                             // sometimes it even waits to see what happens
  }
}
console.log(`seed ${seed}: ${did.length} actions, ${pages.size} pages seen, ${seen.size} errors`)
for (const [e, before] of seen) console.log('\n' + e.slice(0, 420) + '\n   after: ' + before.join('  >  '))
await b.close(); clearTimeout(dog); process.exitCode = seen.size ? 1 : 0
