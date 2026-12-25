// How long until the first picture, and how fluid it is while water flies. node tools/pace.mjs [w] [h] [dpr]
import { browser, watchdog, quiet } from './browser.mjs'
const [w = 1440, h = 820, dpr = 1] = process.argv.slice(2).map(Number), dog = watchdog(100), b = await browser(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr }), p = await c.newPage(); quiet(p)
await p.addInitScript(() => { window.__t0 = performance.now(); window.__f = []; let l = 0; const r = (t) => { if (l) __f.push(t - l); l = t; requestAnimationFrame(r) }; requestAnimationFrame(r) })
const t0 = Date.now(); await p.goto((process.env.URL || 'http://127.0.0.1:5330') + '/#bench'); await p.waitForFunction('window.app && app.rig.t > 0', null, { timeout: 90000 }); const first = Date.now() - t0
const med = (s) => p.evaluate(async (s) => { __f.length = 0; await new Promise((r) => setTimeout(r, s * 1000)); const a = __f.slice(3).sort((x, y) => x - y); return { median: +a[a.length >> 1].toFixed(1), worst5: +a[Math.floor(a.length * 0.95)].toFixed(1), n: a.length } }, s)
await p.waitForTimeout(700); const rest = await med(2.5)
await p.getByRole('button', { name: 'Go', exact: true }).click(); const run = await med(4)
const more = await p.evaluate(() => { const g = app.stage.gl, d = g.getExtension('WEBGL_debug_renderer_info'); return { gpu: g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER), size: [app.stage.canvas.width, app.stage.canvas.height], scale: +app.tempo.scale.toFixed(2), looks: app.stage.looks, steps: app.rig.brisk ? 'long' : 'short', simulated: +(app.rig.t).toFixed(1), particles: app.rig.water.count } })
console.log(`${b.browserType().name()} ${b.version()}  first picture ${(first / 1000).toFixed(1)} s | at rest ${JSON.stringify(rest)} | running ${JSON.stringify(run)} | ${JSON.stringify(more)}`)
await b.close(); clearTimeout(dog)
