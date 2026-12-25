# Move Matter

Nine small experiments with a tank of water that show why things slosh, spill and lurch when they are moved, and how machines move them so that they don't. It runs in the browser, on a phone too: https://nickcason.github.io/MoveMatter/

## What it is

A glass tank of water stands on a rail in front of a wall of light. You carry it, push it, nudge it and rock it. Each experiment works the same way: something happens first, then the page says what happened and why, in plain words and with the numbers of *your* run, and only at the end comes the word engineers use for it, and where you have met it in real life.

1. **Carry it.** The clock stops when the water does, not when you do. (Settling time.)
2. **Which way is down.** Push steadily and the water leans. Speed does nothing to it, only a change of speed does. (Acceleration.)
3. **The lurch.** The same push, all at once or little by little. (Jerk.)
4. **It keeps time.** Big wave or small, water or mercury: the same beat. (Natural frequency.)
5. **In time.** Five millimetres of rocking make an eighty millimetre wave. (Resonance.)
6. **Push twice.** Two half pushes, half a beat apart, and the waves cancel. (Input shaping.)
7. **Your own hand.** The move you made by hand, played again with an echo, lands flat.
8. **Fool it.** What happens when the machine believes the wrong thing about the tank. (Robustness.)
9. **The bench.** Every handle at once. After each run it says what happened, why, and what else you could change; each suggestion has just been worked out for your tank and your move, and is a button that tries it. It can also look for the quickest move that arrives calm, and hand you the move as a table.

On a phone there is one more: **In your hand**, where the phone itself is the tank.

## How it works

- **The water is simulated**, in three dimensions, on the graphics card, in plain WebGL 2: about 250,000 particles and a staggered grid (APIC/FLIP), a pressure solve with Chebyshev acceleration, a free surface placed to a fraction of a cell, and a second solve that keeps the volume. It knows nothing about the lessons. `src/sim/`
- **It is checked against the textbook.** The beat of a tank follows from its length and depth, `T = 2π / √(g k tanh(k h))` with `k = π / L`. In tanks from 200 to 800 mm long, filled 40 mm and deeper, the simulated water keeps to that within 2 %, mostly within 1 %; small waves in the smallest tank are 4 % off, and so is anything where the wave is no longer small beside the depth, which the formula does not cover. The lean under a steady push is within 3 %. `tools/bench.mjs`, `tools/tanks.mjs`
- **A quick model runs beside it**: the first three waves of a rectangular tank as damped oscillators. It draws the dotted forecasts and answers every "what if" in a fraction of a millisecond. It is good for small and middling waves; big ones climb higher than it says, and the page shows both. `src/motion/slosh.js`
- **Moves are exact.** A move is a list of steps in acceleration or in how fast that changes; easing and shaping are operations on that list. `src/motion/move.js`
- **The picture** is drawn by following paths of light through glass and water to the printed wall behind them, up to four for each pixel, so that edges are smooth. `src/render/`
- **It keeps pace with the machine.** The page watches how long its pictures take and whether the graphics card has time to spare, and asks for more or less: sharpness, particles, paths of light, steps in time. What it had to give up it takes back when it can. None of it changes when the water does what. `src/pace.js`
- No libraries, no server, nothing is sent anywhere. The page is about 50 kB of code and one font.

### What is not real

The simulated water is in a hurry to lie still: a wave of 50 mm is down to 5 mm after about 13 seconds. In a real glass tank of this size that takes one to two minutes (friction at the glass alone gives a damping ratio of 0.25 %; here it is set to 2.4 % and comes out between 2.2 and 3.3 %, depending on the tank and the machine). The first page says so. Apart from that, spray is coarser than in life, and there is no surface tension. Honey is as thick as honey; coffee and mercury differ from water in looks only, which for sloshing is very nearly true.

## Running it

```
npm install
npm run dev        # http://127.0.0.1:5330
npm test           # the moves, the quick model, the coach, the pace
npm run build      # into dist/
```

With a graphics card and a server on the source folder (`node tools/serve.mjs . 5330`):

```
node tools/bench.mjs all     # calm, ringing, leaning, against the textbook
node tools/tanks.mjs         # eight different tanks
node tools/moves.mjs         # planned moves in the water, beside the forecast
node tools/pace.mjs          # time to the first picture, frame times
node tools/visit.mjs         # a visitor goes through all nine
node tools/byeye.mjs         # the first one, played by sight
node tools/monkey.mjs        # presses everything in any order and tells of errors
```

## Sources

- Tank trucks: [New York State Commercial Driver's Manual, section 8](https://dmv.ny.gov/brochure/cdl10sec08.pdf)
- Lake Geneva's 73 minutes: F.-A. Forel, in [Seiche](https://en.wikipedia.org/wiki/Seiche)
- Coffee: H. C. Mayer and R. Krechetnikov, [Walking with coffee: Why does it spill?](https://doi.org/10.1103/PhysRevE.85.046117), Phys. Rev. E 85, 046117 (2012)
- Pushing twice: [Input shaping](https://en.wikipedia.org/wiki/Input_shaping); in printers, [Klipper's manual](https://www.klipper3d.org/Resonance_Compensation.html)
- The solver leans on published methods: APIC (Jiang et al. 2015), the ghost fluid method for free surfaces (Enright et al. 2003), particle surfaces after Zhu and Bridson (2005)
- Typeface: [Overpass](https://github.com/RedHatOfficial/Overpass), SIL Open Font License
