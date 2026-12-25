// The few things the page is built from: text with coloured numbers, a button, a handle on a line, a choice.
export const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const k in props) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), props[k])
    else if (k in e && k !== 'list') e[k] = props[k]
    else e.setAttribute(k, props[k])
  }
  e.append(...kids.filter((x) => x != null))
  return e
}
const safe = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
/**
 * {push|2 m/s²} {wave|38 mm} {beat|0.84 s} {speed|0.8 m/s} colour a number, {term|jerk} sets a word on its own sign, [text](address) is a link, *word* leans on a word.
 */
export const rich = (s) =>
  safe(s)
    .replace(/\{(push|wave|beat|speed)\|([^}]*)\}/g, '<span class="n $1">$2</span>')
    .replace(/\{term\|([^}]*)\}/g, '<dfn class="term" style="font-style:normal">$1</dfn>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
export const frac = (a, b) => `<span class="f"><span>${rich(a)}</span><span>${rich(b)}</span></span>`

export const button = (text, onclick, cls = 'plain', props = {}) => el('button', { className: cls, onclick, ...props }, text)

/** A line with a yellow handle. show(v) says the value in words, colour names what it is. */
export function dial({ name, min, max, step = 0.001, value, show = (v) => v, colour = '', wide = false, oninput = () => {}, onchange = () => {} }) {
  const out = el('output', { 'data-c': colour }),
    inp = el('input', { type: 'range', min, max, step, value, 'aria-label': name }),
    box = el('div', { className: 'dial' + (wide ? ' wide' : '') }, el('span', {}, name), out, inp),
    put = () => {
      const v = +inp.value
      inp.style.setProperty('--at', ((v - min) / (max - min)) * 100 + '%')
      out.textContent = show(v)
      inp.setAttribute('aria-valuetext', show(v))
      return v
    }
  inp.addEventListener('input', () => oninput(put()))
  inp.addEventListener('change', () => onchange(+inp.value))
  box.set = (v) => ((inp.value = v), put())
  box.get = () => +inp.value
  put()
  return box
}
/** One of several. */
export function pick(name, options, value, onpick) {
  const box = el('div', { className: 'pick', role: 'group', 'aria-label': name }, name ? el('b', {}, name) : null),
    b = {}
  for (const [k, t] of options) box.append((b[k] = button(t, () => (box.set(k), onpick(k)))))
  box.set = (v) => {
    value = v
    for (const k in b) b[k].setAttribute('aria-pressed', String(k === String(v)))
  }
  box.get = () => value
  box.set(value)
  return box
}
/** Pressed for as long as it is held, by finger, mouse or key. */
export function hold(text, down, up) {
  let on = false
  const start = (e) => {
      if (on || (e.key && e.key !== ' ' && e.key !== 'Enter')) return
      e.preventDefault()
      on = true
      down()
    },
    end = () => {
      if (!on) return
      on = false
      up()
    }
  const b = el('button', { className: 'go', onpointerdown: (e) => (b.setPointerCapture?.(e.pointerId), start(e)), onpointerup: end, onpointercancel: end, onlostpointercapture: end, onkeydown: start, onkeyup: end, onblur: end, oncontextmenu: (e) => e.preventDefault() }, text)
  b.style.touchAction = 'none'
  return b
}

export const mm = (m) => `${Math.round(Math.abs(m) * 1000)} mm`
export const sec = (t, d = 2) => `${t.toFixed(d)} s`
export const pct = (x) => (x < 0.095 ? `${(x * 100).toFixed(1)}%` : `${Math.round(x * 100)}%`)
