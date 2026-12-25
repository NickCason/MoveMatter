// The first experiment, played by sight: looks for the flag and the yellow grip in the picture on the screen, carries the tank until they line up, lets go.
// Steering to a number inside the page is not a test: the number was right and what one saw was not. node tools/byeye.mjs [url]
import { createRequire } from 'node:module'
import { browser, watchdog, quiet } from './browser.mjs'
const { PNG } = createRequire(import.meta.url)('playwright-core/lib/utilsBundle'), url = process.argv[2] || 'http://127.0.0.1:5330/', dog = watchdog(+(process.env.CAP || 170))
const sizes = JSON.parse(process.env.SIZES || '[[2560,985],[1440,820],[1280,640],[430,775]]'), b = await browser()
let bad = 0
for (const [w, h] of sizes) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); quiet(p); await p.goto(url + '#carry'); await p.waitForFunction('window.app && app.rig.t > .3', null, { timeout: 30000 }); await p.waitForTimeout(1500)
  const box = await p.locator('#stage').boundingBox()
  const look = async () => {
    const g = PNG.sync.read(await p.screenshot({ clip: box })), s = g.width / box.width, dark = [], yellow = []
    for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) {
      const i = (y * g.width + x) * 4, [r, gr, bl] = [g.data[i], g.data[i + 1], g.data[i + 2]]
      if ((w < 700 ? y > 36 * s && y < 50 * s : y > 44 * s && y < g.height * 0.27 && x > g.width * 0.3) && r + gr + bl < 150) dark.push(x)
      if (r > 190 && gr > 140 && bl < 70 && y > g.height * 0.5) yellow.push(x)
    }
    dark.sort((a, c) => a - c); yellow.sort((a, c) => a - c)
    return { flag: dark.length > 40 ? dark[Math.floor(dark.length * 0.02)] / s : null, grip: yellow.length ? (yellow[0] + yellow.at(-1)) / 2 / s : null }
  }
  const says = () => p.locator('#talk h2').innerText(), again = async () => { await p.getByRole('button', { name: 'Start again' }).click(); await p.waitForTimeout(700); if ((await p.evaluate('app.page')) !== 0) { bad++; console.log('“Start again” does not lead back to the task') } }
  /** off: how far beside the flag one lets go, in pixels. */
  const carry = async (off) => {
    let e = await look(), x = e.grip; const y = box.y + box.height * 0.70
    await p.mouse.move(box.x + x, y); await p.mouse.down()
    let was = null, gain = 1 // on a phone the tank goes further than the finger: how much further is learned on the way
    for (let i = 0; i < 16; i++) {
      e = await look(); const gap = e.flag == null ? null : e.flag + off - e.grip
      if (gap != null && was && Math.abs(was.step) > 15) gain = Math.max(0.5, Math.min(3, (was.gap - gap) / was.step))
      if (gap != null && Math.abs(gap) < 4) break
      if (process.env.TALK) console.log("     ", i, "flag", e.flag, "grip", e.grip, "gap", gap, "gain", gain.toFixed(2), await p.evaluate("app.rig.x.toFixed(3) + \" in \" + app.flagIn().toFixed(2) + \" page \" + app.page"))
      const n = 7, step = gap == null ? 60 : Math.max(-160, Math.min(160, gap / Math.max(gain, i < 2 ? 2 : 0)))
      for (let k = 1; k <= n; k++) await p.mouse.move(box.x + (x += step / n), y)
      was = gap == null ? null : { gap, step }; await p.waitForTimeout(330)
    }
    await p.mouse.up(); const t = Date.now(); let seen = false, hint = ''
    while (Date.now() - t < 2500 && !(seen = (await p.evaluate('app.page')) === 1)) { hint ||= await p.evaluate(() => { const h = document.getElementById('hint'); return h.classList.contains('on') && h.textContent !== 'Take hold here' ? h.textContent : '' }); await p.waitForTimeout(100) }   // a hint stays for two seconds only
    return { seen, after: ((Date.now() - t) / 1000).toFixed(1), says: await says(), hint }
  }
  const tank = await p.evaluate(() => { const s = app.stage, X = app.rig.water.L / 2; return (s.see(X, 0.1)[0] - s.see(-X, 0.1)[0]) * document.getElementById('stage').clientWidth })
  for (const [name, off, want] of [['lined up', 0, true], ['a good bit short', -tank * 0.36, true], ['a good bit too far', tank * 0.33, true], ['clearly too short', -tank * 0.5 - 45, false]]) {
    if (!want && w < 380) continue // so narrow that the flag only comes into sight when the tank is almost there
    const r = await carry(off), ok = r.seen === want && (want || /further/.test(r.hint)); if (!ok) bad++
    console.log(`${w} x ${h}  ${name.padEnd(20)} ${ok ? 'ok ' : 'BAD'}  ${r.seen ? `noticed ${r.after} s after letting go: "${r.says}"` : `not counted, hint: "${r.hint}"`}`); await again()
  }
  await p.close()
}
console.log(bad ? `${bad} bad` : 'all as a person would expect'); await b.close(); clearTimeout(dog); process.exitCode = bad ? 1 : 0
