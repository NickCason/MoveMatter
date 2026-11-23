# MoveMatter

A browser simulator that shows how liquid or granular material moves inside a container riding on a motion-controlled axis.

## What it is

MoveMatter lets you write a motion program (a list of moves and delays), choose a container and a material, and watch what the material does when the container follows that program: slosh, lag, agitation and settling. Next to the animation it plots the container's position, velocity and acceleration against time. The design spec names engineers and operators as the audience. It is entirely client-side. There is no backend.

## What it does

- **Motion program editor.** An ordered list of moves and delays. Rows can be added, removed and reordered by dragging.
- **Move parameters.** Signed displacement (negative reverses), max velocity, acceleration, deceleration, accel jerk and decel jerk. The profile type is trapezoidal, S-curve (jerk-limited) or constant velocity. Jerk fields are only active for S-curve.
- **Short moves.** A move too short to reach full speed falls back to a triangle (trapezoidal) or a reduced peak velocity (S-curve). For S-curve rows the editor shows the velocity and acceleration values that are actually achievable.
- **Track awareness.** Each row shows where the move starts and how much travel remains, and flags a move that overflows the axis (axis length minus container width).
- **Validation.** Run is blocked by a max velocity or delay duration of zero or less, by acceleration or deceleration of zero or less (except on constant-velocity moves), and by jerk of zero or less on S-curve moves. A zero displacement gives a warning only, and net travel beyond the axis length shows an over-travel banner.
- **Container and material.** Width, height, fill percent and wall thickness. Material presets: water, oil (with a viscosity slider), dry powder and granular.
- **Run, replay and plots.** Run computes the whole simulation first ("Computing..."), then replays it. Play, pause, stop, a time scrubber, speed from 0.25x to 4x, and loop. When a run ends the material animates to rest.
- **Profile plots.** Position, velocity and acceleration charts (Recharts) with a playhead line.
- **Files.** New, Open, Save and Save As, using a `.movematter.json` file (format version 1) through the browser's download and file-input APIs.
- **Display.** Light and dark theme (remembered), and a Presentation mode that hides the editor and enlarges the viewport and plots.

## How it works

- `src/sim/motionInterpolator.ts` builds a position, velocity and acceleration function of time for each move (trapezoidal, constant, and a seven-phase S-curve) and chains moves and delays into one compiled program.
- `src/sim/pbdSolver.ts` steps the particles. Despite the file name it uses SPH-style kernels (poly6 density, spiky pressure, viscosity Laplacian), gravity, an inertial force opposite to the container's acceleration, wall restitution and friction, and a hard-sphere overlap correction. It runs three sub-steps per 1/60 s frame.
- `src/sim/simLoop.ts` runs the solver over the full program once on Run, stores every frame in a packed `Float32Array`, derives the plot data (about 300 points), then replays frames by playhead time. A 120-tick settling pass draws the idle state, and a separate settling loop runs after playback ends.
- `src/sim/renderer.ts` and `src/components/SimViewport.tsx` draw the track, container and particles with PixiJS. Liquids are blurred and alpha-thresholded to look like a continuous fluid. Granular materials are drawn as separate circles.
- `src/store/` is a Zustand store split into program, playback, sim and UI slices, plus container and material.

## How to run it

```bash
npm install
npm run dev          # Vite dev server (http://localhost:5173)
npm run build        # tsc -b && vite build
npm run preview      # serve the production build
npm run lint         # eslint
npm test             # vitest unit tests (watch mode in a terminal)
npm run test:e2e     # Playwright; starts the dev server itself
```

Playwright needs its Chromium browser installed first.

## Configuration

- `src/sim/materialPresets.ts`: the six solver parameters per material (rest density, pressure stiffness, viscosity, restitution, friction, particle radius).
- Defaults in `src/store/`: axis length 600 mm, container 200 x 100 mm, 60% fill, 5 mm wall, water.
- Solver constants in `src/sim/pbdSolver.ts` and `src/sim/simLoop.ts`: gravity (4000 mm/s2, raised so the slosh is visible), sub-steps, frame rate, settling thresholds.
- Browser `localStorage` key `movematter-theme`.
- The GitHub Pages workflow builds with `--base=/MoveMatter/`.

## Layout

```
src/App.tsx, main.tsx      app entry
src/components/            AppShell, Header, FileMenu, ProgramEditorPanel,
                           MoveList/MoveRow/DelayRow, ContainerConfigPanel,
                           MaterialSelector, SimViewport, ProfilePlots, PlaybackBar
src/sim/                   motionInterpolator, pbdSolver, simLoop, renderer, materialPresets
src/store/                 Zustand slices
src/types/index.ts         data model (including the saved file shape)
src/utils/validation.ts    program validation
src/__tests__/             vitest unit tests (42)
e2e/basic-flow.spec.ts     Playwright tests (11)
docs/superpowers/          design specs and implementation plans
.github/workflows/         GitHub Pages deploy
```

## Status

A working first version. The repo has 66 commits, all between 2026-04-14 and 2026-04-15; the last is "fix: address 3 important issues from final review" on 2026-04-15. A workflow deploys the build to GitHub Pages on each push to `main`; the repo does not state the resulting URL.

Not built, though present in the code or the design spec: a `custom` material type exists in the data model with no editor, the active-step highlight is computed during playback but no component shows it, and the spec's stretch features (second axis, cam-profile input, comparison mode, export of plots or video) are absent. `index.html` points at a `/favicon.svg` that is not in the repo.
