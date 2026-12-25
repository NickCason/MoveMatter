// Puts it together: the picture, the rig, the ideas, and whoever is looking.
import { context } from './gl/gl.js'
import { Stage, BASE } from './render/stage.js'
import { Rig } from './rig.js'
import { Strip } from './ui/strip.js'
import { Notes } from './ui/notes.js'
import { el, rich, button } from './ui/parts.js'
import { trapezoid, push as pushOf } from './motion/move.js'
import { foresee, beat, ZETA } from './motion/slosh.js'
import { MATTER } from './matter.js'
import { IDEAS, HELD } from './ideas.js'
import { bench } from './bench.js'
import { Pace, EARLY } from './pace.js'

const $ = (id) => document.getElementById(id),
  canvas = $('gl'),
  stageBox = $('stage')

class App {
  constructor(gl) {
    this.stage = new Stage(gl, canvas)
    let known
    try { known = JSON.parse(sessionStorage.getItem('mm-pace')) } catch {}
    this.tempo = new Pace(known)                                                // what this machine could do a moment ago
    this.rig = new Rig(gl, this.stage, this.tempo)
    this.heed()
    this.strip = new Strip($('strip'))
    this.notes = new Notes($('notes'), this.stage)
    this.memory = new Map()
    this.seen = new Set(JSON.parse(store('seen') || '[]'))
    Object.assign(IDEAS.at(-1), bench)
    this.menu()
    this.hands()
    new ResizeObserver(() => this.layout()).observe(stageBox)
    this.layout()
    if (location.search.includes('stats')) stageBox.append((this.stats = el('div', { id: 'stats' })))
    const at = location.hash.slice(1)
    this.open(IDEAS.some((i) => i.id === at) ? at : 'carry')
    if (this.idea.hand && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(() => this.arrive(), 420)
    addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== this.idea.id && IDEAS.some((i) => i.id === h)) this.open(h) })
  }

  // -------------------------------------------------- what the ideas use

  /** The run to talk about: the last one that is over, even when the tank has been filled anew since. */
  get run() { const r = this.rig.run; return r && r.told ? r : this.had || r }
  T1() { return beat(this.rig.water.L, this.rig.tank.depth) }
  tankNow() { return { L: this.rig.water.L, depth: this.rig.tank.depth, rim: this.rig.water.H } }
  memo(key, make) {
    if (!this.memory.has(key)) {
      if (this.memory.size > 60) this.memory.clear()
      this.memory.set(key, make())
    }
    return this.memory.get(key)
  }
  span() { const r = this.rig.run; return Math.max(5, (r ? r.T : 2) + 3) }
  /** What the strip shows for a move: the plan, what the quick model expects of it, and, once it has run, what happened. */
  planned(m) {
    const r = this.rig.run, sig = sign(m), T = this.tankNow(), span = Math.max(m.T + 2.2, 3.4)
    const say = this.memo('say' + sig + JSON.stringify(T), () => foresee(T, (t) => pushOf(m, t), m.T, 2.6))
    const mine = r && r.move && sign(r.move) === sig
    return { t0: mine ? r.t0 : this.rig.t + 1e-3, span, plan: { push: (t) => pushOf(m, t), T: m.T }, say, stop: mine ? r.stop : null }
  }
  /** Calm water at the start of the track. The light blinks, as between two takes. */
  fresh(then) {
    clearTimeout(this._f)
    canvas.style.transition = 'opacity .09s'
    canvas.style.opacity = 0
    $('notes').style.opacity = 0
    this._f = setTimeout(() => {
      this.rig.endless = !!this.idea.endless
      if (this.rig.water.budget !== this.rig.budget) this.rig.build()
      this.rig.clear(this.idea.endless ? 0 : (this.idea.start ?? this.rig.start))
      this.stage.wetF.forEach((f) => this.stage.wipe(f))
      this.cam = null
      this.handRun = null
      this.shown = 0
      this.clock(null)
      canvas.style.opacity = 1
      $('notes').style.opacity = 1
      if (then) this._f = setTimeout(then, 260)
    }, 100)
  }
  /** On opening the page the tank rolls the last few centimetres to its place, so that the water is alive before anyone has touched it. */
  arrive() {
    if (this.touched || !this.idea.hand || this.rig.mode !== 'rest') return
    this.rig.clear(this.rig.start - 0.03)
    this.rig.go(trapezoid(0.03, 0.14, 0.55), 'arrive')
  }
  launch(move, name) {
    this.busy = true
    const g = () => { this.busy = false; this.rig.go(move, name); this.told = false }
    const r = this.rig, start = this.idea.endless ? r.s : (this.idea.start ?? r.start)
    if (r.size > 0.0025 || r.mode !== 'rest' || r.lost > 0.002 || Math.abs(r.s - start) > 1e-4 || r.log.t.length > 5000) this.fresh(g)
    else g()
  }
  nudge(k) {
    const go = () => { this.dir = -(this.dir || -1); this.rig.go(trapezoid(this.dir * 0.047 * k, 0.6, 6), 'nudge'); this.nudges.add(k > 0.6 ? 'big' : 'small'); this.rig.marks.length = 0; this.felt = null }
    if (this.rig.size > 0.004 || Math.abs(this.rig.x) > 0.2) this.fresh(go)
    else go()
  }
  refit(what, patch) {
    const was = this.T1()
    if (patch.matter) this.rig.matter = patch.matter
    else Object.assign(this.rig.tank, patch)
    if (this.rig.tank.depth > this.rig.tank.H - 0.02) this.rig.tank.H = this.rig.tank.depth + 0.04
    this.memory.clear()
    this.rig.build()
    this.fresh()
    this.changed = { what, was }
    this.felt = null
    this.event('refit')
  }
  rock(on) {
    this.rocking = on
    this.rockButton.textContent = on ? 'Stop' : 'Rock it'
    this.rockButton.setAttribute('aria-pressed', String(on))
    this.since = this.rig.t
    if (on) this.rig.rock(0.005, this.rhythm)
    else this.rig.rest()
  }
  setRhythm(v) {
    this.rhythm = v
    this.since = this.rig.t
    if (this.rocking) this.rig.beat = v
  }
  pushOn(a) { this.held = true; this.heldAt ??= this.rig.t; this.rig.push(a) }
  pushOff() { this.held = false; this.heldAt = null; this.rig.push(0); this.event('let go') }
  pushStop() { this.held = false; this.rig.stand() }
  toast(t) {
    const h = $('hint')
    h.textContent = t
    h.style.transform = `translate(${stageBox.clientWidth / 2 - h.offsetWidth / 2}px, 62px)`
    h.classList.add('on')
    clearTimeout(this._t)
    this._t = setTimeout(() => h.classList.remove('on'), 1900)
  }
  clock(text, word = '') {
    if (!this._clock) stageBox.append((this._clock = el('div', { id: 'clock' }, el('b'), el('span'))))
    this._clock.firstChild.textContent = text || ''
    this._clock.lastChild.textContent = text ? word : ''
  }

  // -------------------------------------------------- ideas and their pages

  menu() {
    $('tools').append(
      (this.slowButton = button('Slow motion', () => { this.rig.rate = this.rig.rate < 1 ? 1 : 0.2; this.slowButton.setAttribute('aria-pressed', String(this.rig.rate < 1)) }, '', { 'aria-pressed': 'false' }))
    )
    if (navigator.maxTouchPoints > 0 && typeof DeviceMotionEvent !== 'undefined') {
      this.heldButton = button('In your hand', () => (this.idea === HELD ? this.open(this.before || 'carry') : this.inHand()), '', { 'aria-pressed': 'false' })
      $('tools').prepend(this.heldButton)
    }
    this.tabs = IDEAS.map((i) => button(i.title, () => this.open(i.id), '', { 'data-id': i.id }))
    $('ideas').append(...this.tabs)
  }
  /** Asks for the phone's own sense of motion (an iPhone wants to be asked by a tap), and lets the water feel it. */
  async inHand() {
    const ask = DeviceMotionEvent.requestPermission
    try {
      if (ask && (await ask.call(DeviceMotionEvent)) !== 'granted') return this.toast('Without that permission it can’t feel you')
    } catch { return this.toast('This browser keeps its motion sensor to itself') }
    if (!this._sense) {
      // What the sensor reports at rest points up on most phones and down on an iPhone; the water wants to know what pulls on it.
      const way = ask ? 1 : -1
      this._sense = (e) => {
        const g = e.accelerationIncludingGravity
        if (!g || g.x == null) return
        const t = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180, x = way * g.x, y = way * g.y
        this.sensed = [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t), way * g.z]
        if (this.idea === HELD && !this.busy && this.rig.t > 0.05) this.rig.hold(this.sensed)
      }
      addEventListener('devicemotion', this._sense)
    }
    this.before = this.idea.id
    this.open('held')
    setTimeout(() => { if (this.idea === HELD && !this.sensed) { this.open(this.before); this.toast('No motion sensor in here') } }, 1800)
  }
  open(id) {
    const idea = (this.idea = id === 'held' ? HELD : IDEAS.find((i) => i.id === id)), r = this.rig
    if (this.heldButton) this.heldButton.setAttribute('aria-pressed', String(idea === HELD))
    if (idea !== HELD) history.replaceState(null, '', '#' + id)
    this.tabs.forEach((b, i) => { const on = IDEAS[i] === idea; b.setAttribute('aria-current', on ? 'step' : 'false'); b.classList.toggle('seen', this.seen.has(IDEAS[i].id) && !on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }) })
    this.rocking = false
    this.held = false
    this.heldAt = null
    this.changed = null
    this.felt = null
    this.coach = this.had = null
    r.goal = 0.4
    document.body.classList.toggle('bench', !!idea.bench)
    const std = { L: 0.4, H: 0.2, D: 0.16, depth: 0.12 }
    if (r.matter !== 'water' || Object.keys(std).some((k) => Math.abs(r.tank[k] - std[k]) > 1e-6)) { r.matter = 'water'; r.tank = { ...std }; this.memory.clear(); r.build() }
    idea.enter && idea.enter(this)
    this.paper()
    $('controls').replaceChildren(...(idea.controls ? idea.controls(this) : []))
    this.strip._a = this.strip._h = 0
    this.fresh()
    this.touched = false
    this.turn(0)
    stageBox.classList.toggle('can-grab', !idea.endless)
  }
  /** What stands on the wall: the idea in a few words, and the flag. */
  print(k, m, idea) {
    const s = m.s
    k.textAlign = 'center'
    k.textBaseline = 'alphabetic'
    let size = 0.15
    k.font = `850 ${size * s}px Overpass`
    const most = idea.endless ? 2.2 : idea.flag ? 0.98 : 1.36, w = k.measureText(idea.wall).width / s
    if (w > most) k.font = `850 ${(size *= most / w) * s}px Overpass`
    k.letterSpacing = `${-0.012 * size * s}px`
    k.fillText(idea.wall, ...m(idea.flag ? -0.15 : 0, 0.112))
    if (idea.flag) {
      const x = (this.flag = this.flagX()), [a, b] = m(x, 0.052), [, t] = m(x, (this.flagTop = this.flagY()))
      k.fillRect(a - 0.0012 * s, t, 0.0024 * s, b - t)
      k.beginPath(); k.moveTo(a, t); k.lineTo(a + 0.062 * s, t + 0.021 * s); k.lineTo(a, t + 0.042 * s); k.closePath(); k.fill()
    }
  }
  turn(n) {
    const { idea } = this
    if (n >= idea.pages.length) {
      const next = IDEAS[IDEAS.indexOf(idea) + 1]
      this.seen.add(idea.id)
      store('seen', JSON.stringify([...this.seen]))
      return next && this.open(next.id)
    }
    this.page = Math.max(0, n)
    this.sumOpen = false
    this.say()
  }
  say() {
    const { idea, page } = this, P = idea.pages[page](this), last = page === idea.pages.length - 1, i = IDEAS.indexOf(idea)
    this.P = P
    const text = el('div', { className: 'text' })
    this.fill(text, P)
    const steps = el('div', { className: 'steps' })
    if (page) steps.append(button('Back', () => this.turn(page - 1)))
    if (!P.wait && !idea.bench && idea !== HELD) steps.append(button(last ? `Next: ${IDEAS[i + 1].title}` : 'Go on', () => this.turn(page + 1), 'go'))
    if (idea.sum && (page > 0 || this.coach)) steps.append((this.sumB = button(this.sumOpen ? 'Hide the sum' : 'Show the sum', () => { this.sumOpen = !this.sumOpen; this.say() })))
    $('talk').setAttribute('aria-live', 'polite')
    $('talk').replaceChildren(text, steps)
    this.textBox = text
  }
  fill(text, P) {
    text.replaceChildren(el('h2', { innerHTML: rich(P.h) }))
    if (this.sumOpen && this.idea.sum) for (const s of this.idea.sum(this)) text.append(el('p', { className: 'sum', innerHTML: s.includes('<span') ? s.replace(/\{(push|wave|beat|speed)\|([^}]*)\}/g, '<span class="n $1">$2</span>') : rich(s) }))
    else {
      for (const p of P.p) text.append(el('p', { innerHTML: rich(p) }))
      if (P.ifs && P.ifs.length) text.append(el('div', { className: 'ifs' }, ...P.ifs.map((f) => el('button', { innerHTML: rich(f.text).replace(/^(.*?):/, '<u>$1</u>:'), onclick: f.go }))))
      if (P.from) text.append(el('p', { className: 'from', innerHTML: rich(P.from) }))
    }
  }
  /** Something has happened: a page that waited for it gives way to the next. */
  event(name) {
    if (name === 'run' || name === 'told') this.had = this.rig.run
    if (this.P && this.P.wait === name && this.P.stay) this.say()
    else if (this.P && this.P.wait === name) this.turn(this.page + 1)
    else if (this.P && this.P.live !== undefined) this.refreshText()
  }
  refreshText() {
    if (!this.textBox || this.sumOpen) return
    const P = this.idea.pages[this.page](this)
    if (P.wait !== this.P.wait) return this.say()
    const sig = P.h + P.p.join()
    if (sig !== this._sig) {
      const top = this.textBox.scrollTop
      $('talk').setAttribute('aria-live', 'off') // running numbers are for the eye
      this.fill(this.textBox, P)
      this.textBox.scrollTop = top
      this._sig = sig
    }
  }

  // -------------------------------------------------- the flag

  /** How the stage is seen: how many metres fit across (W), how far away the eye is (d), and how much of the tank's way the camera goes along (k). */
  lens() {
    const { idea } = this, { L, H } = this.rig.water, tall = this.w < 700 ? 0.46 : 0.53, asp = this.w / this.h, wide = tall * asp,
      zoom = Math.max(idea.held ? 0.8 : 1, (H + 0.30) / 0.5, idea.held ? (L + 0.03) / wide : idea.start === 0 ? (L + 0.24) / wide : 1), W = wide * zoom,
      k = idea.endless ? 0 : Math.max(0, Math.min(1, 1 - (W / 2 - L / 2 - 0.09) / 0.4))
    return { W, zoom, k, d: W / (2 * Math.tan(0.18)) / asp }
  }
  /** The flag is printed on the wall, 30 cm behind the tank. This is where it has to stand there to be seen right behind the middle of a tank that has arrived. */
  flagX() {
    const { k, d } = this.lens(), g = this.rig.goal, cam = g * k, z = d * 0.9945
    return cam + ((g - cam) * (z + 0.30)) / z
  }
  /** How high it hangs: over the tank, and where the stage is low, below the line with the buttons. */
  flagY() {
    const { W, zoom } = this.lens(), s = this.stage.look(0, 0.148 * zoom, W, 0.105, this.w, this.h), a = s.see(0, 0.1, -0.30)[1], b = s.see(0, 0.3, -0.30)[1]
    return Math.max(0.292, Math.min(0.345, 0.1 + ((44 / this.h - a) / (b - a)) * 0.2))
  }
  /** Where in the tank the flag is seen just now: 0 at the rear wall, 1 at the front one. What counts is what one sees, not a number behind it. */
  flagIn() {
    const s = this.stage, x = this.rig.x, X = this.rig.water.L / 2, f = s.see(this.flag, 0.2, -0.30)[0], a = s.see(x - X, 0.2, 0)[0], b = s.see(x + X, 0.2, 0)[0]
    return (f - a) / (b - a)
  }

  // -------------------------------------------------- hands

  hands() {
    let on = null
    const box = stageBox, r = this.rig
    const px = () => { const a = this.stage.see(0, BASE, 0.1)[0], b = this.stage.see(0.1, BASE, 0.1)[0]; return ((b - a) * box.clientWidth) / 0.1 }
    box.addEventListener('pointerdown', (e) => {
      if (this.idea.endless || this.idea.held || e.target.closest('button') || this.busy) return
      const q = box.getBoundingClientRect(), [cx] = this.stage.see(r.x, BASE), [hx] = this.stage.see(r.x + r.water.L / 2 + 0.05, BASE), near = Math.abs((e.clientX - q.left) / q.width - cx) < Math.abs(hx - cx) + 0.02
      if (!near && e.pointerType === 'mouse') return
      if (this.handRun && this.handRun.done) return this.toast('Press “Start again” for another go')
      if (r.run && r.run.name === 'arrive') r.run = null
      // Where the track is longer than the screen the tank goes further than the finger: just so far that what is left of the way fits into what is left of the screen.
      const left = r.goal - r.s, room = Math.max(90, (left > 0 ? q.right - e.clientX : e.clientX - q.left) - 26)
      on = { id: e.pointerId, x: e.clientX, s: r.s, k: Math.max(1 / px(), (Math.abs(left) * 1.06) / room) }
      box.setPointerCapture(e.pointerId)
      box.classList.add('grabbing')
      r.grab()
      this.touched = true
      this.stage.grab = 1
      this.handRun ||= { t0: null }
    })
    box.addEventListener('pointermove', (e) => { if (on && e.pointerId === on.id) r.drag(Math.max(-0.56, Math.min(0.56, on.s + (e.clientX - on.x) * on.k))) })
    const off = (e) => { if (!on || e.pointerId !== on.id) return; on = null; box.classList.remove('grabbing'); this.stage.grab = 0; r.release() }
    box.addEventListener('pointerup', off)
    box.addEventListener('pointercancel', off)
    box.tabIndex = 0
    box.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!d || this.idea.endless) return
      e.preventDefault()
      this.touched = true
      this.handRun ||= { t0: null }
      if (r.mode !== 'hand') r.grab()
      r.drag(Math.max(-0.56, Math.min(0.56, r.want + d * 0.05)))
      clearTimeout(this._k)
      this._k = setTimeout(() => r.release(), 450)
    })
  }
  /**
   * Has the hand brought the tank to the flag, and let it stand? Anywhere will do as long as the flag is over the tank. Whoever has let go is taken at their word
   * sooner than whoever still holds on, and whoever stops too early is told so.
   */
  watchHand() {
    const h = this.handRun, r = this.rig
    if (!h || h.done || !this.idea.hand) return
    if (h.t0 === null) { if (r.moved) h.t0 = r.t; return }
    this.clock((r.t - h.t0).toFixed(1))
    if (Math.abs(r.v) > 0.025) { h.since = null; h.told = false; return }
    h.since ??= r.t
    const still = r.t - h.since, f = this.flagIn(), held = r.mode === 'hand'
    if (held ? f > 0.14 && f < 0.86 && still > 0.7 : f > 0.01 && f < 0.99 && still > 0.2) {
      h.done = true
      r.release()
      this.stage.grab = 0
      this.taken = r.taken() || this.taken
      const from = r.log.w.findIndex((t) => t >= h.t0), top = (a) => a.slice(Math.max(0, from)).reduce((m, x) => Math.max(m, x), 0)
      r.run = { name: 'hand', move: null, t0: h.t0, T: h.since - h.t0, stop: h.since, peak: Math.max(top(r.log.front), top(r.log.rear)), left: 0, calm: null, spilt0: 0, told: true }
      this.event('run')
    } else if (!held && still > 0.6 && !h.told) {
      h.told = true
      this.toast(f >= 0.99 ? 'A little further: the flag has to stand over the tank' : 'Too far: back until the flag stands over the tank')
    }
  }

  // -------------------------------------------------- every frame

  layout() {
    const w = stageBox.clientWidth, h = stageBox.clientHeight
    if (!w || !h) return
    const d = Math.min(devicePixelRatio || 1, 2.2) * this.tempo.scale, k = Math.min(1, Math.sqrt(3.4e6 / (w * h * d * d)))
    canvas.width = Math.round(w * d * k)
    canvas.height = Math.round(h * d * k)
    this.stage.ratio = d * k
    this.notes.fit(w, h)
    this.w = w
    this.h = h
    if (this.idea && this.idea.flag && Math.abs(this.flagX() - this.flag) + Math.abs(this.flagY() - this.flagTop) > 0.002) { clearTimeout(this._w); this._w = setTimeout(() => this.paper(), 90) } // another window, another line of sight
  }
  paper() { this.stage.write((k, m) => this.print(k, m, this.idea)) }
  frame(real) {
    const r = this.rig, { idea } = this, now = performance.now()
    r.tick(real)
    // camera: as still as the window allows; where the whole track does not fit it goes along
    const { W, zoom, k } = this.lens(), want = idea.endless ? 0 : r.x * k
    this.cam = this.cam == null ? want : this.cam + (want - this.cam) * Math.min(1, real * 11)
    this.stage.glow = this.cam
    this.stage.look(this.cam, 0.148 * zoom, W, 0.105, canvas.width, canvas.height)
    if (!r.asleep || !this._still) this.stage.refine()
    this._still = r.asleep
    this.stage.draw(r.x, { drops: r.airborne || r.size > 0.03 })
    // beats
    const show = { ...idea.notes }
    if (show.tick) {
      const m = r.marks
      if (m.length > 1) { const t = m.at(-1) - m.at(-2); show.tick = r.t - m.at(-1); show.tickText = `${t.toFixed(2)} s`; const n = Math.min(4, m.length - 1); this.felt = (m.at(-1) - m.at(-1 - n)) / n; if (m.length > 3 && !this._b) { this._b = true; this.event('beats') } } else { show.tick = null; this._b = false }
      if (this.nudges && this.nudges.size > 1 && m.length > 2) this.event('both')
    }
    if (idea.hand && !(this.handRun && this.handRun.done)) show.flag = this.flag
    this.notes.draw(r, show, real)
    this.watchHand()
    if (r.run && r.run.name === 'arrive' && (this.touched || r.mode === 'rest')) r.run = null
    const run = r.run
    if (run) {
      if (run.move && !run.told && r.t > run.stop + 1.15) { run.told = true; idea.told && idea.told(this, run); this.event('told'); if (run.name === 'echo') this.event('echo'); if ((run.move.ease || 0) > 0.25) this.event('gentle'); if (this.hit) this.event('hit'); if (!this.P.wait) this.refreshText() }
      if (run.name === 'hand') this.clock((run.calm != null ? run.T + run.calm : r.t - run.t0).toFixed(1), run.calm != null ? 'Calm. That was your whole move.' : 'The tank is there. The water isn’t done.')
    }
    if (this.held && r.t - this.heldAt > 1.9) this.event('held')
    if (this.rocking && r.t - this.since > 4) { this.since = r.t; this.tries.push([this.rhythm, r.size]); this.best = Math.max(this.best || 0, r.size) }
    if (this.rocking && !this.found && r.size > 0.04) { this.found = true; this.best = r.size; this.event('found') }
    if (this.stats && now - (this._s || 0) > 500) { this._s = now; this.stats.textContent = `${this.tempo.ms.toFixed(1)} ms a picture, ${r.brisk ? 'long' : 'short'} steps, ${this.stage.looks} ${this.stage.looks > 1 ? 'looks' : 'look'}, ${r.water.count.toLocaleString('en')} particles, ${canvas.width} x ${canvas.height}, early ${Math.round(this.tempo.spare * 100)}%` }
    if (!this._live || now - this._live > 260) { this._live = now; if (this.P && this.P.live) this.refreshText() }
    this.draw()
    this.nudgeHint()
  }
  draw() {
    const c = this.idea.strip ? this.idea.strip(this) : { scroll: 6 }, r = this.rig, ink = MATTER[r.matter].ink, free = r.water.H - r.tank.depth
    if (c.sweep) return this.strip.sweep({ ...c, lo: 0.5, hi: 1.5, ink, free })
    const t0 = c.scroll ? Math.max(0, r.t - c.scroll) : c.t0
    this.strip.time({ log: r.log, now: r.t, free, ink, ...c, t0, span: c.scroll || c.span, most: c.most || 1.2 })
  }
  /** Points at the yellow grip until someone has taken it. */
  nudgeHint() {
    const h = $('hint')
    if (this._t && h.classList.contains('on') && this.touched) return
    if (this.idea.hand && !this.touched && this.page === 0) {
      const [a, b] = this.stage.see(this.rig.x, 0, 0.14)
      h.textContent = 'Take hold here'
      h.style.color = '#ffc800'
      h.style.transform = `translate(${a * this.w - h.offsetWidth / 2}px, ${b * this.h + 3}px)`
      h.classList.add('on')
    } else if (!this._t || this.touched) { if (h.textContent === 'Take hold here') { h.classList.remove('on'); h.style.color = '' } }
  }
  /** Is the card still busy with the last three pictures? Then it gets no fourth: better every second picture in time than all of them late. */
  behind() {
    const { gl } = this.stage
    this.fences ||= []
    while (this.fences.length && gl.getSyncParameter(this.fences[0], gl.SYNC_STATUS) === gl.SIGNALED) gl.deleteSync(this.fences.shift())
    return this.fences.length > 2
  }
  sent() {
    const { gl } = this.stage, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    this.fences.push(f)
    gl.flush()
    if (!this.rig.asleep) setTimeout(() => this.tempo.early(!this.fences.includes(f) || gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED), EARLY)
  }
  /** Tells the pace control how long the picture took, and does as it says. */
  pace(ms) {
    const r = this.rig, P = this.tempo
    if (r.asleep) return
    P.most = this.stage.ratio < 1.6 ? 4 : 2                                 // a fine screen needs fewer looks at each pixel
    const what = P.tell(ms, r.water.budget !== r.budget)
    if (!what) return
    this.heed()
    if (what === 'scale') this.layout()
    if (what === 'budget' && P.ms > 110 && r.mode === 'rest') this.fresh()       // otherwise from the next fresh tank on
    try { sessionStorage.setItem('mm-pace', JSON.stringify(P.kept)) } catch {}
  }
  heed() { const { tempo: P, rig: r } = this; r.brisk = P.brisk; r.budget = P.budget; this.stage.looks = P.looks }
}
const sign = (m) => (m.track ? 'h' + m.track.length + (m.imp || []).map((i) => i[0].toFixed(3)) : m.steps.map((s) => s[0].toFixed(3) + ',' + s[1].toFixed(2)).join())
function store(k, v) {
  try {
    if (v === undefined) return localStorage.getItem('movematter-' + k)
    localStorage.setItem('movematter-' + k, v)
  } catch { return null }
}

const mark = (n) => globalThis.__marks && globalThis.__marks.push([n, Math.round(performance.now())])

async function start() {
  mark('start')
  const gl = context(canvas, { antialias: true, depth: true })
  if (!gl) {
    document.body.append(el('div', { id: 'sorry' }, el('h2', {}, 'This water needs a graphics card.'), el('p', {}, 'Your browser can’t reach one right now (WebGL 2 with float textures). Another browser on this device, or another device, will do.')))
    return
  }
  mark('gl')
  await Promise.race([document.fonts.load('850 40px Overpass'), new Promise((r) => setTimeout(r, 2500))])
  mark('font')
  const app = (window.app = new App(gl))
  mark('built')
  let last = performance.now()
  // A phone short of memory may take the graphics away. Then start afresh, but not for ever.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    const n = +(sessionStorage.getItem('mm-lost') || 0)
    if (n < 3) { sessionStorage.setItem('mm-lost', n + 1); setTimeout(() => location.reload(), 700) }
  })
  const loop = (now) => {
    requestAnimationFrame(loop)
    if (document.hidden) return (last = now)
    if (app.behind()) return
    const ms = now - last
    if (ms < 1) return
    last = now
    app.frame(Math.min(ms, 60) / 1000)
    app.sent()
    if (globalThis.__marks && globalThis.__marks.length < 14) mark('frame')
    app.pace(ms)
  }
  requestAnimationFrame(loop)
}
start()
