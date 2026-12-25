import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as R from '../src/render/shaders.js'
import * as S from '../src/sim/shaders.js'
// Direct3D's compiler calls vec3(0, 0, x) ambiguous and draws nothing. It only shows on Windows, where the tank then stands empty.
test('no whole numbers among the parts of a vector', () => {
  for (const [name, src] of [...Object.entries(R), ...Object.entries(S)]) {
    if (typeof src !== 'string') continue
    for (const m of src.matchAll(/(?<![A-Za-z0-9_])vec[234]\(/g)) {
      let d = 1, j = m.index + m[0].length, from = j
      for (; d; j++) { const c = src[j]; if ('(['.includes(c)) d++; else if (')]'.includes(c)) d--; if ((c === ',' && d === 1) || !d) { assert.doesNotMatch(src.slice(from, j), /^\s*-?\d+\s*$/, `${name}: ${src.slice(m.index, j + 1)}`); from = j + 1 } }
    }
  }
})
// It also tries out every loop whose end it can see, round by round. Long ones have to end at a uniform.
test('no long loop with a visible end', () => {
  for (const [name, src] of [...Object.entries(R), ...Object.entries(S)]) if (typeof src === 'string') for (const m of src.matchAll(/for\(int \w+=0;\w+<(\d+);/g)) assert.ok(+m[1] <= 8, `${name}: ${m[0]}`)
})
