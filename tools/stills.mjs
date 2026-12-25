// Pictures of the page for a catalogue: node tools/stills.mjs <folder> [url]. The page is stepped by hand, so every picture is the same each time.
// It takes a breath after each step: what the card has measured arrives only between tasks.
import { browser, watchdog, quiet } from './browser.mjs'
const [out = 'shots', url = 'https://nickcason.github.io/MoveMatter/'] = process.argv.slice(2), dog = watchdog(110), b = await browser()
const page = async (hash, w = 1280, h = 800, dpr = 1.25) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), p = await c.newPage(); quiet(p); await p.goto(url + '#' + hash, { waitUntil: 'load' }); await p.waitForFunction('window.app && app.rig.t > .3', null, { timeout: 30000 }); await p.evaluate(() => { app.pace = () => {}; app.stage.looks = 4 }); await p.evaluate(() => { app.touched = true; app.behind = () => true; window.go = async (s, each) => { for (let i = 0; i < s * 60; i++) { each && each(i / 60); app.frame(1 / 60); await new Promise((r) => setTimeout(r, 1)) } } }); return p }
const shot = async (p, n) => { await p.waitForTimeout(150); await p.screenshot({ path: `${out}/${n}.png` }); console.log(n); await p.context().close() }
const click = (p, t) => p.evaluate((t) => [...document.querySelectorAll('button')].find((b) => b.textContent === t).click(), t), slide = (p, n, v) => p.evaluate(([n, v]) => { const e = document.querySelector(`input[aria-label="${n}"]`); e.value = v; for (const k of ['input', 'change']) e.dispatchEvent(new Event(k, { bubbles: true })) }, [n, v])
/** Carries the tank to the flag the way a hurried hand does, in T seconds, and then waits. */
const carry = (p, T, wait) => p.evaluate(([T, wait]) => { const r = app.rig; app.fresh(); return new Promise((d) => setTimeout(async () => { await go(0.3); r.grab(); app.handRun = { t0: null }; await go(T, (t) => { const s = Math.min(1, t / T); r.drag(r.start + 0.8 * s * s * (3 - 2 * s)) }); await go(wait); d() }, 500)) }, [T, wait])
let p
p = await page('carry'); await carry(p, 0.92, 0.13); await shot(p, 'movematter')
p = await page('carry'); await carry(p, 1.0, 2.2); await shot(p, 'page-carry')
const run = async (p, s, t = 'Go') => { await click(p, t); await p.waitForTimeout(500); await p.evaluate((s) => go(s), s) }
p = await page('lurch'); await run(p, 6.2); await slide(p, 'The push comes on', 0.84); await run(p, 6.4); await shot(p, 'page-lurch')
p = await page('beat'); await run(p, 5, 'Small nudge'); await run(p, 5, 'Big nudge'); await click(p, 'Go on'); await click(p, 'Mercury'); await p.waitForTimeout(500); await run(p, 1.42, 'Big nudge'); await shot(p, 'page-mercury')
p = await page('twice'); await slide(p, 'The second half comes', 0.42); await run(p, 3.6); await shot(p, 'page-twice')
p = await page('bench'); await run(p, 2.9); await shot(p, 'page-bench')
p = await page('carry', 430, 860, 2); await carry(p, 1.0, 1.3); await shot(p, 'page-phone')
await b.close(); clearTimeout(dog)
