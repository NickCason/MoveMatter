// The nine ideas. Each is an experiment first; the reason comes after something has happened, in the visitor's own numbers; the engineers' word for it comes last.
// A page is { h, p: [paragraphs], from, wait }. Pages are written when they are shown, from what really happened, and never tell of anything that did not.
import { dial, pick, button, hold, frac, mm, sec, pct } from './ui/parts.js'
import { plan, push, copies, shaper, recorded } from './motion/move.js'
import { foresee, beat, lean, modes, ZETA, G } from './motion/slosh.js'
import { MATTER } from './matter.js'

const deg = (r) => `${((r * 180) / Math.PI).toFixed(r < 0.17 ? 1 : 0)}°`
/** The house move: pushing for exactly one beat of the tank's second wave leaves none of that one, so only the first is left to talk about. */
export const house = (A, more = {}) => {
  const T3 = modes(A.rig.water.L, A.rig.tank.depth)[1].T
  return { d: 0.8, v: 0.72, a: 0.72 / T3, zeta: ZETA, T: A.T1(), ...more }
}
const clumsy = () => recorded(Array.from({ length: 190 }, (_, i) => { const s = i / 189, e = s * s * (3 - 2 * s); return 0.8 * (0.82 * e + 0.18 * Math.min(1, s * 1.5) ** 1.6) + 0.012 * Math.sin(s * 17) * s * (1 - s) * 4 }).map((x, i, a) => (i < 8 ? x * (i / 8) ** 2 : i > 181 ? 0.8 - (0.8 - x) * ((189 - i) / 8) ** 2 : x)), 1 / 120)

export const IDEAS = [
  // ------------------------------------------------------------------ 1
  {
    id: 'carry', title: 'Carry it', wall: 'Don’t spill it.', flag: true, notes: { level: 1, crest: 1 }, hand: true, clock: true,
    controls: (A) => [button('Start again', () => { if (A.page === 1) A.turn(0); A.fresh() })],
    strip: (A) => (A.rig.run ? { t0: A.rig.run.t0 - 0.15, span: A.span(), stop: A.rig.run.stop } : { scroll: 5 }),
    pages: [
      (A) => ({ h: 'Carry the water to the flag.', p: ['Take hold of the yellow grip and move the tank. Be quick about it, but the clock only stops when the water does.'], wait: 'run' }),
      (A) => {
        const r = A.rig.run
        if (!r) return { ...A.idea.pages[0](A), stay: true }                      // the tank stands at the start again
        const still = A.rig.t - r.stop, w = A.rig.size
        return {
          live: true,
          h: A.rig.spilt > 0.005 ? `You spilled ${pct(A.rig.spilt)} of it.` : r.calm != null ? 'And now it’s over.' : 'You stopped. The water didn’t.',
          p: [
            `The tank got there in {speed|${sec(r.T, 1)}}.` + (r.calm != null ? ` The water needed another {wave|${sec(Math.max(0.1, r.calm), 0)}} to lie flat.` : still < 1 ? ` It stands. The water is still swinging {wave|${mm(w)}} up and down the glass.` : ` It has stood still for {speed|${still.toFixed(0)} s} now, and the water still swings {wave|${mm(w)}} up and down the glass.`),
            r.calm != null ? 'So how long did your move take? As long as the water says it did. And this water is in a hurry: in a real tank of this size it would swing for a minute or two.' : 'Nobody is pushing it any more. But swinging water has almost nothing to stop it, so it goes on and on.'
          ]
        }
      },
      (A) => ({
        h: 'The wait is part of the move.',
        p: ['A machine that fills trays with soup meets this all day. The tray stops in a blink. Then everything waits until the soup lies flat enough for the lid.', 'Engineers call that wait the {term|settling time}. The rest of this page is about getting rid of it.']
      }),
      (A) => ({
        h: 'It pushes back, too.',
        p: ['New York’s manual for truck drivers warns of tanks that are only part full. After a stop, the wave runs to the end of the tank and pushes the truck along. On ice it “can shove a stopped truck out into an intersection.”'],
        from: 'From the [Commercial Driver’s Manual, section 8.2.2](https://dmv.ny.gov/brochure/cdl10sec08.pdf)'
      })
    ]
  },
  // ------------------------------------------------------------------ 2
  {
    id: 'down', title: 'Which way is down', wall: 'Which way is down?', endless: true, notes: { level: 1, lean: 1, down: 1, push: 1 },
    enter: (A) => (A.how = 1.6),
    controls: (A) => [
      hold('Hold to push', () => A.pushOn(A.how), () => A.pushOff()),
      dial({ name: 'How hard', min: 0.5, max: 3, step: 0.1, value: A.how, colour: 'push', show: (v) => `${v.toFixed(1)} m/s²`, oninput: (v) => { A.how = v; if (A.rig.mode === 'push' && A.held) A.pushOn(v) } }),
      button('Stop the tank', () => A.pushStop())
    ],
    strip: () => ({ scroll: 7 }),
    pages: [
      () => ({ h: 'Push, and keep pushing.', p: ['Hold the button. This track has no end, so you can push for as long as you like.', 'Watch the water, and the arrow that hangs in the tank.'], wait: 'held' }),
      (A) => ({
        live: true, h: 'The water leans.',
        p: ['The tank goes. The water would rather stay where it is, so it piles up at the back, until the slope is steep enough to take it along.', `At {push|${A.how.toFixed(1)} m/s²} that is {wave|${deg(Math.atan(A.how / G))}}. Push harder and it leans more. Now let go.`], wait: 'let go'
      }),
      (A) => ({
        live: true, h: 'Fast, and level again.',
        p: [`You’re doing {speed|${(A.rig.v * 3.6).toFixed(0)} km/h} now, and the water lies flat. Speed does nothing to it. Only a *change* of speed does.`, 'That’s why coffee sits level in an airliner at 900 km/h, and lands in your lap when the bus pulls away.']
      }),
      () => ({
        h: 'For the water, down has moved.',
        p: ['Down is the way things fall. In a tank that is speeding up, they fall down and a little backwards, as the arrow shows. The water lies flat to *that*, the way it always does.', 'How quickly your speed changes is called {term|acceleration}. The lean is a gauge for it: no wires, no battery.']
      })
    ],
    sum: (A) => [`steepness of the lean = ${frac('push', 'pull of the earth')} = ${frac(`{push|${A.how.toFixed(1)}}`, '9.81')} = {wave|${(A.how / G).toFixed(3)}}`, `an angle of {wave|${deg(Math.atan(A.how / G))}}, and at the end of a tank ${mm(A.rig.water.L)} long the water stands {wave|${mm(lean(A.rig.water.L, A.how))}} higher than at rest`]
  },
  // ------------------------------------------------------------------ 3
  {
    id: 'lurch', title: 'The lurch', wall: 'How did it start?', endless: true, notes: { level: 1, crest: 1, push: 1 },
    enter: (A) => { A.soft = 0; A.first = null; A.gentle = null },
    recipe: (A) => ({ d: 3.6, v: 1.8, a: 1.3, soft: A.soft }),
    controls: (A) => [
      button('Go', () => A.launch(plan(A.idea.recipe(A)), 'lurch'), 'go'),
      (A.softDial = dial({ name: 'The push comes on', min: 0, max: 1, step: 0.02, value: A.soft, wide: true, colour: 'push', show: (v) => (v < 0.02 ? 'all at once' : `over ${sec(v)}`), oninput: (v) => (A.soft = v) }))
    ],
    strip: (A) => A.planned(plan(A.idea.recipe(A))),
    told: (A, r) => { const e = r.move.ease || 0; if (e < 0.1) A.first = r; else A.gentle = r },
    pages: [
      () => ({ h: 'First, push all at once.', p: ['The machine will speed the tank up, let it run, and brake it again. For now the push comes on in an instant, and it stops in an instant. Press Go and watch the glass.'], wait: 'told' }),
      (A) => {
        const r = A.first || A.run, l = lean(A.rig.water.L, 1.3)
        return {
          h: 'It got flung.',
          p: [`Held steady, a push like this keeps the water {wave|${mm(l)}} up the glass. It went {wave|${mm(r.peak)}}. The push came out of nowhere, the water was late, and then it overshot.`, 'You know it from a car: it brakes, it stands, and your head snaps back. That isn’t the braking. It’s the braking *ending*, all at once.', 'Now let the push come on over about 0.8 s, and go again.'], wait: 'gentle'
        }
      },
      (A) => {
        const a = A.first, b = A.gentle || A.run, e = b.move.ease || 0
        return {
          h: b.peak < (a ? a.peak * 0.8 : 1) ? 'Now it only leans.' : 'A little better.',
          p: [
            `Same tank, same top speed. All you changed is how the push comes on: ${sec(e)} instead of an instant. ` + (a ? `The water went up {wave|${mm(b.peak)}} instead of {wave|${mm(a.peak)}}, and when the tank stood still it had {wave|${mm(b.left)}} of swing left instead of {wave|${mm(a.left)}}.` : `The water went up {wave|${mm(b.peak)}}.`),
            e > 0.6 ? 'It had time to follow.' : 'Give it a little longer still, about 0.8 s, and see what is left then.'
          ]
        }
      },
      () => ({
        h: 'There’s a word for that lurch.',
        p: ['A steady push you can lean into. It’s when the push *changes* that you get thrown. How quickly it changes is called {term|jerk}.', 'A good driver keeps it small and eases off the brake just before the car stands still. So does a good lift: you can’t quite say when it began to move.']
      })
    ],
    sum: (A) => { const e = Math.max(A.soft, 0.001); return [`jerk = ${frac('how much the push changes', 'how long that takes')} = ${A.soft < 0.02 ? `${frac('{push|1.3 m/s²}', 'no time at all')}, more than anything can follow` : `${frac('{push|1.3 m/s²}', sec(e))} = {push|${(1.3 / e).toFixed(1)} m/s³}`}`, 'metres per second, per second, per second. That is why nobody explains it by its units.'] }
  },
  // ------------------------------------------------------------------ 4
  {
    id: 'beat', title: 'It keeps time', wall: 'It keeps time.', notes: { level: 1, crest: 1, tick: 1 }, start: 0,
    enter: (A) => { A.nudges = new Set(); A.changed = null },
    controls: (A) => {
      const L = dial({ name: 'Tank length', min: 200, max: 700, step: 20, value: A.rig.tank.L * 1000, colour: 'wave', show: (v) => `${v} mm`, onchange: (v) => A.refit('length', { L: v / 1000 }) }),
        D = dial({ name: 'Water in it', min: 30, max: 160, step: 5, value: A.rig.tank.depth * 1000, colour: 'wave', show: (v) => `${v} mm`, onchange: (v) => A.refit('depth', { depth: v / 1000 }) })
      return [button('Small nudge', () => A.nudge(0.35), 'go'), button('Big nudge', () => A.nudge(0.95), 'go'), L, D, pick('Filled with', Object.entries(MATTER).map(([k, m]) => [k, m.name]), A.rig.matter, (m) => A.refit('matter', { matter: m }))]
    },
    strip: () => ({ scroll: 6, marks: true }),
    pages: [
      () => ({ h: 'Give it a nudge.', p: ['Then a bigger one. Each time the wave comes back to the front, the time it took appears above the tank.'], wait: 'beats' }),
      (A) => ({
        live: true, h: `${sec(A.felt || A.T1())}, there and back.`,
        p: [A.nudges.size > 1 ? 'A small nudge or a big one, it takes the same time. Hit it harder and the wave gets taller, but not faster.' : 'Every time. Now nudge it the other way: harder, or more gently. Does it get faster?'], wait: A.nudges.size > 1 ? null : 'both'
      }),
      (A) => {
        const c = A.changed, now = A.T1(), T = (x) => `{beat|${sec(x)}}`
        if (!c) return { h: 'What would change it?', p: ['Take a guess before you try. A longer tank? Less water? Coffee instead? Mercury, which weighs more than thirteen times as much?', 'Change one thing, then nudge it again.'], wait: 'refit', stay: true }
        const was = c.was, far = Math.abs(now - was) > 0.012
        const say = {
          length: now > was ? [`Slower: ${T(was)} became ${T(now)}.`, 'A longer tank gives the wave further to travel. It’s the biggest lever you have.'] : [`Quicker: ${T(was)} became ${T(now)}.`, 'In a shorter tank the wave has less far to go. That’s why a cup is so nervous and a bathtub so slow.'],
          depth: !far ? [`Hardly any different: ${T(now)}.`, 'Once the water is deep enough, more of it changes little. The wave lives near the top and barely feels the floor.'] : now > was ? [`Slower: ${T(was)} became ${T(now)}.`, 'In shallow water the floor is in the way. Waves crawl there, which is also why they pile up at a beach.'] : [`Quicker: ${T(was)} became ${T(now)}.`, 'With more water under it, the floor holds the wave back less.'],
          matter: A.rig.matter === 'honey' ? ['Honey can’t be bothered.', 'It leans once and lies down again. It’s so thick that every layer holds on to the next, and the swing is used up before it has begun.'] : [`Still ${T(now)}.`, A.rig.matter === 'mercury' ? 'Thirteen times the weight and not a hair slower. Heavy stuff is harder to shove, but the earth pulls on it harder, too. The two cancel out exactly.' : 'What it is hardly matters, as long as it’s thin. Whatever is harder to shove is pulled down harder as well, and the two cancel out.']
        }[c.what]
        return { live: true, h: say[0], p: [say[1], 'Try something else, or go on.'] }
      },
      () => ({
        h: 'Whatever swings has a beat.',
        p: ['A mug of coffee takes about a third of a second, a bathtub two. Lake Geneva sloshes from end to end and back in 73 minutes: a scientist named Forel sat on its shore and timed it.', 'Engineers call it the {term|natural frequency}, and it’s the first thing they want to know about anything that has to move.'],
        from: 'The lake: [Seiche](https://en.wikipedia.org/wiki/Seiche). Mug and bathtub: the same sum as for this tank.'
      })
    ],
    sum: (A) => { const L = A.rig.water.L, h = A.rig.tank.depth, k = Math.PI / L; return [`k = ${frac('π', 'length')} = ${frac('3.142', `{wave|${L.toFixed(2)} m}`)} = ${k.toFixed(2)}`, `beat = ${frac('2π', '√( 9.81 × k × tanh(k × depth) )')} = ${frac('6.283', `√( 9.81 × ${k.toFixed(2)} × tanh(${k.toFixed(2)} × {wave|${h.toFixed(3)}}) )`)} = {beat|${sec(beat(L, h))}}`, 'Length and depth are in it. What the stuff weighs is not.'] }
  },
  // ------------------------------------------------------------------ 5
  {
    id: 'time', title: 'In time', wall: 'Push in time.', notes: { level: 1, crest: 1 }, start: 0,
    enter: (A) => { A.rhythm = 1.4; A.tries = []; A.rocking = false; A.found = false },
    controls: (A) => [
      (A.rockButton = button('Rock it', () => A.rock(!A.rocking), 'go', { 'aria-pressed': 'false' })),
      dial({ name: 'Rhythm', min: 0.5, max: 1.5, step: 0.01, value: A.rhythm, wide: true, colour: 'beat', show: (v) => `every ${sec(v)}`, oninput: (v) => A.setRhythm(v) })
    ],
    strip: (A) => ({ sweep: true, tries: A.tries, now: A.rocking ? [A.rhythm, A.rig.size] : null, beat: A.found ? A.T1() : null }),
    pages: [
      () => ({ h: 'Rock it, five millimetres.', p: ['The tank will only shuffle a little, to and fro. Change the rhythm and give the water a few seconds each time. Somewhere there is one it can’t resist.'], wait: 'found' }),
      (A) => ({ live: true, h: 'There it is.', p: [`Five millimetres of rocking, and {wave|${mm(Math.max(A.rig.size, A.best || 0))}} of wave. You never pushed any harder. You pushed in time: every {beat|${sec(A.rhythm)}}, just when the wave was going that way anyway.`, 'Go a little faster or slower and watch it die.'] }),
      () => ({
        h: 'Small pushes add up.',
        p: ['It’s how you get a child high on a swing, and how a cup of coffee gets you. Every step is a small push, and a mug’s own beat is close enough to be fed by it.', 'Engineers call it {term|resonance}. Soldiers break step on bridges for it.'],
        from: 'On the coffee: H. C. Mayer and R. Krechetnikov, [Walking with coffee: Why does it spill?](https://doi.org/10.1103/PhysRevE.85.046117), 2012'
      })
    ]
  },
  // ------------------------------------------------------------------ 6
  {
    id: 'twice', title: 'Push twice', wall: 'Push twice.', flag: true, notes: { level: 1, crest: 1, push: 1 },
    enter: (A) => { A.gap = 0.12; A.one = null; A.tried = 0 },
    move: (A) => copies(plan(house(A)), [[0, 0.5], [A.gap, 0.5]]),
    controls: (A) => [
      button('Go', () => { A.went = A.gap; A.launch(A.idea.move(A), 'twice') }, 'go'),
      dial({ name: 'The second half comes', min: 0, max: 0.84, step: 0.01, value: A.gap, wide: true, colour: 'beat', show: (v) => (v < 0.01 ? 'with the first' : `${sec(v)} later`), oninput: (v) => (A.gap = v) })
    ],
    strip: (A) => { const m = A.idea.move(A), one = plan({ ...house(A) }), f = (g) => foresee(A.tankNow(), (t) => push(one, t - g) * 0.5, m.T, 2.4); return { ...A.planned(m), halves: A.memo(`h${A.gap}|${A.T1()}`, () => [f(0), f(A.gap)]) } },
    told: (A, r) => { A.tried++; r.gap = A.went; A.hit = r.left < 0.013 },
    pages: [
      () => ({ h: 'Fight a wave with a wave.', p: ['One push makes one wave. Cut the push in two halves, and each makes a smaller wave of its own: the two thin lines. The thick line is both together.', 'Pull the yellow handle until the thick line goes flat after the stop. Then press Go and see if the water agrees.'], wait: 'told' }),
      (A) => {
        const r = A.run, half = A.T1() / 2, one = A.memo('one' + A.T1(), () => plan(house(A)))
        return A.hit
          ? { h: 'Flat.', p: [`The first half started a wave. {beat|${sec(r.gap)}} later, just as that wave had turned over, the second half started the same wave the other way up. They met, and this is what was left: {wave|${mm(r.left)}}.`, `In one piece this move takes ${sec(one.T)}, and then you wait. In two halves it takes ${sec(r.T)}, and you’re done.`] }
          : { h: `Still ${mm(r.left)} of wave.`, p: [`Your second half came ${r.gap < half ? 'too early' : 'too late'}. It has to arrive when the first wave stands exactly upside down. A whole swing takes {beat|${sec(half * 2)}}, so that is after half of it.`, 'Move the handle and go again.'], wait: 'hit' }
      },
      () => ({
        h: 'Cranes do this. So do 3D printers.',
        p: ['A load on a crane swings just like your water. Push the trolley in two halves, and it hangs still on arrival. Many 3D printers do it on every line they draw, or their corners would come out rippled.', 'It’s called {term|input shaping}. Nothing was added to the machine, not even a sensor. Only the timing changed.'],
        from: 'More in [Input shaping](https://en.wikipedia.org/wiki/Input_shaping), and for printers in [Klipper’s manual](https://www.klipper3d.org/Resonance_Compensation.html)'
      })
    ],
    sum: (A) => [`second push after half a beat = ${frac(`{beat|${sec(A.T1())}}`, '2')} = {beat|${sec(A.T1() / 2)}}`, 'each half as strong as the whole']
  },
  // ------------------------------------------------------------------ 7
  {
    id: 'hand', title: 'Your own hand', wall: 'Same hand.', flag: true, notes: { level: 1, crest: 1 },
    enter: (A) => { A.mine = A.taken || clumsy(); A.raw = null; A.echo = null },
    controls: (A) => [button('As it was', () => A.launch(A.mine, 'raw'), 'go'), button('With an echo', () => A.launch(copies(A.mine, shaper(A.T1(), ZETA, 2)), 'echo'), 'go')],
    strip: (A) => (A.rig.run ? { t0: A.rig.run.t0 - 0.1, span: A.mine.T + 3.2, stop: A.rig.run.stop } : A.planned(A.mine)),
    told: (A, r) => (r.name === 'raw' ? (A.raw = r) : (A.echo = r)),
    pages: [
      (A) => ({ h: A.taken ? 'This move is yours.' : 'This move was made by hand.', p: [A.taken ? `The machine wrote down how you carried the tank to the flag, all {speed|${sec(A.mine.T, 1)}} of it, wobbles and all. Let it play that back as it was.` : 'It’s an ordinary human one, wobbles and all. (Carry the tank to the flag in the first idea and yours will be here instead.) Let the machine play it back as it was.'], wait: 'told' }),
      (A) => (A.echo && !A.raw ? A.idea.pages[2](A) : { h: `${mm((A.raw || A.run).left)} of wave.`, p: [A.taken ? 'That’s you, faithfully copied.' : 'Faithfully copied.', 'Now give it an echo: the same move at half strength, and the same again half a beat later.'], wait: 'echo' }),
      (A) => {
        const e = A.echo || A.run, r = A.raw
        return { h: `Same hand. ${mm(e.left)}.`, p: [(r ? `It was {wave|${mm(r.left)}} before. ` : '') + 'Every wobble is still in there, twice. But each one now comes with its own opposite, half a beat behind.', 'The echo doesn’t know what your move was for, and it doesn’t have to. That’s the beauty of it: it mends *any* move, as long as the beat is right.'] }
      }
    ]
  },
  // ------------------------------------------------------------------ 8
  {
    id: 'fool', title: 'Fool it', wall: 'It believes you.', flag: true, notes: { level: 1, crest: 1 },
    enter: (A) => { A.believes = A.rig.tank.depth; A.pushes = 2 },
    move: (A) => { const T3 = modes(A.rig.water.L, A.believes)[1].T; return plan({ d: 0.8, v: 0.9, a: 0.9 / T3, pushes: A.pushes, T: beat(A.rig.water.L, A.believes), zeta: ZETA }) },
    controls: (A) => [
      button('Go', () => A.launch(A.idea.move(A), 'fool'), 'go'),
      dial({ name: 'Water in the tank', min: 40, max: 150, step: 5, value: A.rig.tank.depth * 1000, colour: 'wave', show: (v) => `${v} mm`, onchange: (v) => A.refit('depth', { depth: v / 1000 }) }),
      pick('Pushes', [[2, 'two'], [3, 'three']], 2, (v) => (A.pushes = +v)),
      button('Tell the machine', () => { A.believes = A.rig.tank.depth; A.toast('Now it knows') })
    ],
    strip: (A) => A.planned(A.idea.move(A)),
    told: (A, r) => { r.lie = Math.abs(A.believes - A.rig.tank.depth) > 0.004; r.pushes = A.pushes },
    pages: [
      (A) => ({ live: true, h: 'Now lie to the machine.', p: [`It thinks there are {wave|${mm(A.believes)}} of water in the tank, and times its two pushes for that. Take half of it out, don’t tell it, and press Go.`], wait: 'told' }),
      (A) => {
        const r = A.rig.run, T = A.T1(), B = beat(A.rig.water.L, A.believes)
        if (!r || !r.told) return { h: 'Press Go.', p: ['Then we’ll see who was right.'], wait: 'told' }
        if (!r.lie) return { h: r.left < 0.009 ? 'Flat. It knew.' : `It knew: ${mm(r.left)}.`, p: ['The machine had the right depth, so its timing was right.' + (r.left < 0.009 ? '' : ' What is left comes from the water being so shallow: a big wave in a thin layer doesn’t keep time as neatly.'), 'Change the water without telling it, and go again.'] }
        if (r.pushes == 3) return { h: `Three pushes: ${mm(r.left)}.`, p: [`Still wrong about the beat, but much less bothered by it. A third push covers for the other two, and costs another half beat: {speed|${sec(r.T)}} in all.`] }
        return { h: `${mm(r.left)} of wave.`, p: [`This water swings in {beat|${sec(T)}}. The machine still counts to {beat|${sec(B)}}, so its second push comes ${B < T ? 'early' : 'late'} and only cancels part of the first.`, 'You could tell the machine the truth. Or let it push three times.'] }
      },
      () => ({
        h: 'Be right, or be forgiving.',
        p: ['Every clever trick rests on knowing something, and the world drifts. No two trays are filled alike. A tanker leaves full and comes home half empty.', 'How wrong you may be before it stops working is called {term|robustness}, and it’s usually worth a little speed.']
      })
    ]
  },
  // ------------------------------------------------------------------ 9
  { id: 'bench', title: 'The bench', wall: 'Move matter.', flag: true, bench: true, notes: { level: 1, crest: 1, push: 1 }, pages: [] }
]

/** Not one of the nine: for whoever has the thing in their hand. */
export const HELD = {
  id: 'held', title: 'In your hand', wall: '', notes: {}, start: 0, held: true,
  controls: (A) => [button('Fill it up again', () => A.fresh(() => A.rig.hold(A.sensed || [0, -9.80665, 0])), 'go')],
  strip: () => ({ scroll: 6 }),
  pages: [
    (A) => ({
      live: true,
      h: A.rig.lost > 0.004 ? `You spilled ${pct(A.rig.lost)}.` : 'Your phone is the tank.',
      p: A.rig.lost > 0.004
        ? ['What did it? A jolt when you set off, a hard stop, or did you walk in time with the wave? Fill it up and try to carry it differently.']
        : ['Tilt it. The water stays level, because it knows better than your hand which way is down.', 'Now walk across the room without spilling any. Set off gently, stop gently, and try not to walk in time with the wave.']
    })
  ]
}
