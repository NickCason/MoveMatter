// What each pass costs on the card, in the running page: node tools/cost.mjs [w] [h] [dpr] [hash]
import { browser, watchdog, quiet } from './browser.mjs'
const [w = 1440, h = 820, dpr = 1, hash = 'bench'] = process.argv.slice(2), dog = watchdog(100), b = await browser(), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr }), p = await c.newPage(); quiet(p)
await p.goto((process.env.URL || 'http://127.0.0.1:5330') + '/#' + hash); await p.waitForFunction('window.app && app.rig.t > 0', null, { timeout: 90000 }); await p.waitForTimeout(900)
if (hash === 'bench') await p.getByRole('button', { name: 'Go', exact: true }).click()
await p.waitForTimeout(1300)
const r = await p.evaluate(async () => {
  const gl = app.stage.gl, q = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!q) return null
  const names = new Map([...Object.entries(app.rig.water.prog), ...Object.entries(app.stage.prog)].map(([k, v]) => [v.p, k])), sum = {}, open = []
  const a = gl.drawArrays.bind(gl), i = gl.drawArraysInstanced.bind(gl), e = gl.drawElementsInstanced.bind(gl), u = gl.useProgram.bind(gl); let cur = null, act = null
  const begin = (k) => { if (act === k) return; if (act) gl.endQuery(q.TIME_ELAPSED_EXT); act = k; if (k) { const z = gl.createQuery(); gl.beginQuery(q.TIME_ELAPSED_EXT, z); open.push([k, z]) } }
  gl.useProgram = (x) => { cur = names.get(x); u(x) }; gl.drawArrays = (...x) => { begin(cur); a(...x) }; gl.drawArraysInstanced = (...x) => { begin(cur); i(...x) }; gl.drawElementsInstanced = (...x) => { begin(cur); e(...x) }
  const f = app.frame.bind(app); let n = 0; app.frame = (d) => { f(1 / 60); begin(null); n++ }
  while (n < 24) await new Promise((r) => setTimeout(r, 5))
  app.frame = f; delete gl.drawArrays; delete gl.drawArraysInstanced; delete gl.drawElementsInstanced; delete gl.useProgram
  for (const [k, z] of open) { for (let j = 0; j < 800 && !gl.getQueryParameter(z, gl.QUERY_RESULT_AVAILABLE); j++) await new Promise((r) => setTimeout(r, 2)); sum[k] = (sum[k] || 0) + gl.getQueryParameter(z, gl.QUERY_RESULT) / 1e6 / n }
  return sum
})
if (!r) console.log('no clock'); else console.log(Object.entries(r).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  '), '| all', Object.values(r).reduce((x, y) => x + y, 0).toFixed(1), 'ms a frame')
await b.close(); clearTimeout(dog)
