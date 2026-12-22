// Motion helpers: things open out of what was clicked, and scroll areas bounce at their edges.
import { flushSync } from 'react-dom'

export const reduced = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The last clickable thing that was clicked, recorded before any click handler runs.
// The page is scaled up on wide screens with CSS zoom. Measured rects are in screen pixels,
// while transforms and origins are in the page's own pixels, so divide by this.
export const zf = () => {
  if (typeof document === 'undefined') return 1
  const z = parseFloat(getComputedStyle(document.documentElement).zoom)
  return z > 0 ? z : 1
}

export const origin = { el: null, rect: null, t: 0 }
const CLICKABLE = 'button, a, [role="button"]'

export function trackOrigins() {
  const on = (e) => {
    const el = e.target && e.target.closest ? e.target.closest(CLICKABLE) : null
    if (!el) return
    origin.el = el
    origin.rect = el.getBoundingClientRect()
    origin.t = performance.now()
  }
  document.addEventListener('click', on, true)
  return () => document.removeEventListener('click', on, true)
}

export const recentOrigin = () => (origin.el && performance.now() - origin.t < 800 ? origin : null)

// A name for a clickable thing that stays the same when the page is drawn again, so Back can find it.
export const keyOf = (el) =>
  !el ? '' : el.dataset.o || el.getAttribute('aria-label') || (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)

export function findByKey(key) {
  if (!key) return null
  const h = window.innerHeight
  let first = null
  for (const el of document.querySelectorAll(CLICKABLE)) {
    if (keyOf(el) !== key) continue
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    if (r.bottom > 0 && r.top < h) return el
    if (!first) first = el
  }
  return first
}

// The iPhone's own curve for folders and sheets: a quick start that settles slowly into place, both ways.
const EASE_OUT = 'cubic-bezier(0.32, 0.72, 0, 1)'
const EASE_IN = 'cubic-bezier(0.32, 0.72, 0, 1)'

// Moves and scales an element so it starts on top of a rectangle and grows into place
// (or, with back, shrinks into that rectangle). Transform and opacity only.
export function flipFrom(el, from, { back = false, duration = back ? 440 : 560 } = {}) {
  if (!el || !from || reduced() || !el.animate) return Promise.resolve()
  const to = el.getBoundingClientRect()
  if (!to.width || !to.height) return Promise.resolve()
  const s = Math.max(Math.max(from.width / to.width, from.height / to.height), 0.02)
  const z = zf()
  const dx = (from.left + from.width / 2 - (to.left + to.width / 2)) / z
  const dy = (from.top + from.height / 2 - (to.top + to.height / 2)) / z
  const small = { transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.25 }
  const full = { transform: 'translate(0px, 0px) scale(1)', opacity: 1 }
  const over = { transform: 'translate(0px, 0px) scale(1.015)', opacity: 1, offset: 0.72 }
  const a = el.animate(back ? [full, small] : [small, over, full], {
    duration, easing: back ? EASE_IN : EASE_OUT, fill: back ? 'forwards' : 'none',
  })
  return a.finished.catch(() => {})
}

// An enlarged picture morphs out of its thumbnail and back: it moves, scales and is cropped (clip-path) to the
// thumbnail's own crop and corner shape, so open and close are one continuous shape change. It only fades at the
// very start of opening and the very end of closing, when it sits right on top of the thumbnail, and it is fully
// gone when the animation ends, so nothing lingers. The backdrop fades on the same clock.
export function morphZoom(img, fromEl, { back = false, backdrop = null, extras = [] } = {}) {
  const dur = back ? 340 : 460
  const opts = { duration: dur, fill: back ? 'forwards' : 'none' }
  const curve = back ? [0.4, 0, 0.2, 1] : [0.2, 0.9, 0.25, 1]
  const runs = []
  if (backdrop && backdrop.animate && !reduced()) {
    const bg = [{ backgroundColor: 'rgba(0,0,0,0.86)' }, { backgroundColor: 'rgba(0,0,0,0)' }]
    const easing = `cubic-bezier(${curve.join(', ')})`
    runs.push(backdrop.animate(back ? bg : bg.slice().reverse(), { ...opts, easing }))
    extras.forEach((x) => x && x.animate && runs.push(x.animate([{ opacity: back ? 1 : 0 }, { opacity: back ? 0 : 1 }], { ...opts, easing, duration: back ? 160 : dur })))
  }
  const done = () => Promise.all(runs.map((a) => a.finished.catch(() => {})))
  if (!img || !img.animate || reduced() || !fromEl || !fromEl.isConnected) return done()
  const to = img.getBoundingClientRect()
  const nw = img.naturalWidth, nh = img.naturalHeight
  if (!to.width || !to.height || !nw || !nh) return done()
  const src = fromEl.tagName === 'IMG' ? fromEl : (fromEl.querySelector('img') || fromEl)
  const R = src.getBoundingClientRect()
  if (!R.width || !R.height) return done()
  const cs = getComputedStyle(src)
  const fit = src.tagName === 'IMG' ? cs.objectFit : 'cover'
  const pos = (src.tagName === 'IMG' ? cs.objectPosition : '50% 50%').split(' ')
  const pct = (v) => (v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? 1 : v === 'center' ? 0.5 : v.endsWith('%') ? parseFloat(v) / 100 : 0.5)
  const px = pct(pos[0] || '50%'), py = pct(pos[1] || pos[0] || '50%')
  const k = to.width / nw // big picture: screen px per natural px
  const c = fit === 'contain' ? Math.min(R.width / nw, R.height / nh) : Math.max(R.width / nw, R.height / nh)
  // The part of the picture the thumbnail shows, inside the big picture's own (unscaled) box, in screen px,
  // and where its centre sits on screen.
  const ox = (nw * c - R.width) * px, oy = (nh * c - R.height) * py
  const win = fit === 'contain'
    ? { l: 0, t: 0, w: to.width, h: to.height, cx: R.left - ox + (nw * c) / 2, cy: R.top - oy + (nh * c) / 2 }
    : { l: (ox * k) / c, t: (oy * k) / c, w: (R.width * k) / c, h: (R.height * k) / c, cx: R.left + R.width / 2, cy: R.top + R.height / 2 }
  const s = c / k
  const z = zf()
  const dx = (win.cx - (to.left + to.width / 2) - (win.l + win.w / 2 - to.width / 2) * s) / z
  const dy = (win.cy - (to.top + to.height / 2) - (win.t + win.h / 2 - to.height / 2) * s) / z
  let rad = 0
  for (const e of [src, fromEl]) {
    const r = getComputedStyle(e).borderTopLeftRadius
    const v = r.endsWith('%') ? (Math.min(R.width, R.height) * parseFloat(r)) / 100 : parseFloat(r) * z
    if (v > rad) rad = v
  }
  const bigRad = parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0
  const endRad = rad / s / z
  const inset = (l, t, w, h, r) => `inset(${t / z}px ${(to.width - l - w) / z}px ${(to.height - t - h) / z}px ${l / z}px round ${r}px)`
  const at = (e) => ({
    transform: `translate(${dx * e}px, ${dy * e}px) scale(${1 + (s - 1) * e})`,
    clipPath: inset(win.l * e, win.t * e, to.width + (win.w - to.width) * e, to.height + (win.h - to.height) * e, bigRad + (endRad - bigRad) * e),
  })
  // Sample the curve into keyframes and run them linearly in time, so the picture follows exactly the same
  // curve as the backdrop. e = 0 is the big picture, e = 1 is sitting on the thumbnail.
  const N = 18
  const frames = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const p = bez(...curve, t)
    const e = back ? p : 1 - p
    const opacity = back ? (t < 0.8 ? 1 : Math.max(0, (1 - t) / 0.2)) : Math.min(1, t / 0.12)
    frames.push({ ...at(e), opacity, offset: t })
  }
  img.style.willChange = 'transform, clip-path, opacity'
  runs.push(img.animate(frames, { ...opts, easing: 'linear' }))
  return done().then(() => { img.style.willChange = '' })
}

// Cubic-bezier easing value at time t (0..1), for keyframes that need a point on a curve.
function bez(x1, y1, x2, y2, t) {
  const cx = (u) => 3 * x1 * u * (1 - u) ** 2 + 3 * x2 * u * u * (1 - u) + u ** 3
  const cy = (u) => 3 * y1 * u * (1 - u) ** 2 + 3 * y2 * u * u * (1 - u) + u ** 3
  let lo = 0, hi = 1
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (cx(mid) < t) lo = mid; else hi = mid }
  return cy((lo + hi) / 2)
}

// A panel grows out of (or shrinks back into) the point that opened it.
export function growFrom(el, from, { back = false, duration = back ? 400 : 500 } = {}) {
  if (!el || !from || reduced() || !el.animate) return Promise.resolve()
  const r = el.getBoundingClientRect()
  const z = zf()
  const o = `${(from.left + from.width / 2 - r.left) / z}px ${(from.top + from.height / 2 - r.top) / z}px`
  const closed = { transform: 'scale(0.86)', opacity: 0, transformOrigin: o }
  const shown = { transform: 'scale(1)', opacity: 1, transformOrigin: o }
  const over = { transform: 'scale(1.015)', opacity: 1, transformOrigin: o, offset: 0.72 }
  const a = el.animate(back ? [shown, closed] : [closed, over, shown], {
    duration, easing: back ? EASE_IN : EASE_OUT, fill: back ? 'forwards' : 'none',
  })
  return a.finished.catch(() => {})
}

// Page changes inside the main panel: the new page grows out of what was clicked,
// and Back shrinks the page into the thing that opened it. Uses View Transitions where the
// browser has them; elsewhere the page simply changes.
export function pageTransition(update, from, dir) {
  const main = document.querySelector('main.page')
  const root = document.documentElement
  if (!from || !main || reduced() || typeof document.startViewTransition !== 'function') { update(); return }
  const place = (rect) => {
    const r = main.getBoundingClientRect()
    const clamp = (v, max) => Math.min(Math.max(v, 0), max)
    const x = rect ? clamp(rect.left + rect.width / 2 - r.left, r.width) : r.width / 2
    const y = rect ? clamp(rect.top + rect.height / 2 - r.top, r.height) : r.height / 3
    const z = zf()
    root.style.setProperty('--vt-x', x / z + 'px')
    root.style.setProperty('--vt-y', y / z + 'px')
  }
  place(from.rect || null)
  const kinds = ['vt-fwd', 'vt-back', 'vt-fade', 'vt-right', 'vt-left']
  const cls = { fade: 'vt-fade', back: 'vt-back', right: 'vt-right', left: 'vt-left' }[dir] || 'vt-fwd'
  // A quick second click ends the first transition early; only the newest one may clear the classes.
  const token = ++vtToken
  root.classList.remove(...kinds)
  root.classList.add(cls)
  let t
  try {
    t = document.startViewTransition(() => {
      flushSync(update)
      if (from.key) { const el = findByKey(from.key); place(el ? el.getBoundingClientRect() : null) }
    })
  } catch {
    root.classList.remove(...kinds)
    update()
    return
  }
  t.finished.catch(() => {}).finally(() => { if (token === vtToken) root.classList.remove(...kinds) })
}
let vtToken = 0

// Elastic edges: pulling past the top or bottom of the page (or the ends of a row) stretches
// the content a little and it springs back. Safari does this itself, so it is left alone there.
const SAFARI = typeof navigator !== 'undefined' &&
  (/^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent) || /iP(hone|ad|od)/.test(navigator.userAgent))

export function rubberBand() {
  if (SAFARI || reduced()) return () => {}
  const root = document.documentElement
  root.classList.add('rb-on')
  const live = new Map()
  const anims = new WeakMap()
  let touching = false
  const MAX = 72
  const pull = (acc) => MAX * (1 - Math.exp(-acc / 240))
  // Each scroll area moves what it holds: a row moves itself inside its section,
  // and a panel (the page, the sidebar, the chat) moves everything inside it.
  const partsOf = (el, axis) => (axis === 'y' ? [...el.children].filter((c) => !c.classList.contains('chat-handle')) : [el])
  const set = (st, off) => {
    const t = st.axis === 'y' ? `translate3d(0, ${off}px, 0)` : `translate3d(${off}px, 0, 0)`
    for (const p of st.parts) p.style.transform = t
  }
  const release = (el) => {
    const st = live.get(el)
    if (!st) return
    clearTimeout(st.timer)
    live.delete(el)
    const list = []
    for (const p of st.parts) {
      const fromT = p.style.transform
      p.style.transform = ''
      if (!fromT || !p.animate) continue
      list.push(p.animate(
        [{ transform: fromT }, { transform: 'translate3d(0, 0, 0)' }],
        { duration: 560, easing: 'cubic-bezier(0.17, 1.35, 0.4, 1)' },
      ))
    }
    anims.set(el, list)
  }
  // dir is +1 when pulling past the start (content moves down or right), -1 past the end.
  const band = (el, axis, dir, amount) => {
    if (!el) return
    const prev = anims.get(el)
    if (prev) { for (const a of prev) a.cancel(); anims.delete(el) }
    let st = live.get(el)
    if (!st) { st = { acc: 0, dir, axis, timer: 0, parts: partsOf(el, axis) }; live.set(el, st) }
    if (st.dir !== dir) {
      st.acc -= amount
      if (st.acc <= 0) { clearTimeout(st.timer); live.delete(el); for (const p of st.parts) p.style.transform = ''; return }
    } else {
      st.acc += amount
    }
    set(st, pull(st.acc) * st.dir)
    clearTimeout(st.timer)
    if (!touching) st.timer = setTimeout(() => release(el), 90)
  }
  const edgeY = (m, d) => (d < 0 ? m.scrollTop <= 0 : m.scrollTop + m.clientHeight >= m.scrollHeight - 1)
  const edgeX = (r, d) => (d < 0 ? r.scrollLeft <= 0 : r.scrollLeft + r.clientWidth >= r.scrollWidth - 1)
  const ROWS = '.scrollx, .chips, .strip'
  const PANELS = 'main, .side-left, .side-right'
  // A page that scrolls into its edge (a flick or a trackpad glide) hits it and springs back,
  // the same stretch and settle as a pull on a panel that doesn't scroll, like the chat.
  // The glide's leftover wheel events are ignored until it stops, so they don't hold the page stretched.
  const glide = new WeakMap()
  const hit = new WeakMap()
  const now = () => performance.now()
  const bump = (el, axis, dir, speed) => {
    if (live.get(el)) return
    const prev = anims.get(el)
    if (prev) for (const a of prev) a.cancel()
    const off = Math.min(MAX * 0.6, pull(speed * 90)) * dir
    const t = axis === 'y' ? (v) => `translate3d(0, ${v}px, 0)` : (v) => `translate3d(${v}px, 0, 0)`
    const list = []
    for (const p of partsOf(el, axis)) {
      if (!p.animate) continue
      list.push(p.animate([
        { transform: t(0), easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        { transform: t(off), offset: 0.22, easing: 'cubic-bezier(0.17, 1.35, 0.4, 1)' },
        { transform: t(0) },
      ], { duration: 640 }))
    }
    anims.set(el, list)
    hit.set(el, now())
  }
  const onScroll = (e) => {
    const el = e.target
    if (!el || el.nodeType !== 1 || !el.matches || !el.matches(PANELS + ', ' + ROWS)) return
    const axis = el.matches(ROWS) ? 'x' : 'y'
    const pos = axis === 'y' ? el.scrollTop : el.scrollLeft
    const max = axis === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
    const t = now()
    const g = glide.get(el)
    glide.set(el, { pos, t })
    if (!g || t - g.t > 80 || t - g.t <= 0) return
    const v = (pos - g.pos) / (t - g.t)
    if (Math.abs(v) < 0.4) return
    if (v < 0 && pos <= 0) bump(el, axis, 1, Math.abs(v))
    else if (v > 0 && pos >= max - 1) bump(el, axis, -1, Math.abs(v))
  }
  const gliding = (el) => {
    const h = hit.get(el)
    if (!h) return false
    if (now() - h < 220) { hit.set(el, now()); return true }
    hit.delete(el)
    return false
  }
  const tryBand = (target, axis, d) => {
    if (!d || !target || !target.closest) return
    const scroller = target.closest(axis === 'x' ? ROWS : PANELS)
    if (scroller && gliding(scroller)) return
    if (axis === 'x') {
      let row = target.closest(ROWS)
      // A row that fits without scrolling has nothing to pull past, so look further out.
      while (row && row.scrollWidth <= row.clientWidth + 1) row = row.parentElement && row.parentElement.closest(ROWS)
      if (!row) return
      if (live.get(row)) { band(row, 'x', d < 0 ? 1 : -1, Math.abs(d)); return }
      if (edgeX(row, d)) band(row, 'x', d < 0 ? 1 : -1, Math.abs(d))
    } else {
      const m = target.closest(PANELS)
      if (!m || !m.children.length) return
      if (live.get(m)) { band(m, 'y', d < 0 ? 1 : -1, Math.abs(d)); return }
      if (edgeY(m, d)) band(m, 'y', d < 0 ? 1 : -1, Math.abs(d))
    }
  }
  const onWheel = (e) => {
    if (e.ctrlKey) return
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
    const dx = e.deltaX * k
    const dy = e.deltaY * k
    if (Math.abs(dx) > Math.abs(dy)) tryBand(e.target, 'x', dx)
    else tryBand(e.target, 'y', dy)
  }
  let tp = null
  const onStart = (e) => {
    if (e.touches.length !== 1) { tp = null; return }
    touching = true
    tp = { x: e.touches[0].clientX, y: e.touches[0].clientY, axis: null, target: e.target }
  }
  const onMove = (e) => {
    if (!tp || e.touches.length !== 1) return
    const x = e.touches[0].clientX
    const y = e.touches[0].clientY
    if (!tp.axis) {
      if (Math.abs(x - tp.x) < 6 && Math.abs(y - tp.y) < 6) return
      tp.axis = Math.abs(x - tp.x) > Math.abs(y - tp.y) ? 'x' : 'y'
    }
    const d = tp.axis === 'x' ? tp.x - x : tp.y - y
    tp.x = x
    tp.y = y
    tryBand(tp.target, tp.axis, d * 1.6)
  }
  const onEnd = () => {
    touching = false
    tp = null
    for (const el of [...live.keys()]) release(el)
  }
  const opts = { passive: true }
  const cap = { passive: true, capture: true }
  window.addEventListener('scroll', onScroll, cap)
  window.addEventListener('wheel', onWheel, opts)
  window.addEventListener('touchstart', onStart, opts)
  window.addEventListener('touchmove', onMove, opts)
  window.addEventListener('touchend', onEnd, opts)
  window.addEventListener('touchcancel', onEnd, opts)
  return () => {
    root.classList.remove('rb-on')
    window.removeEventListener('scroll', onScroll, cap)
    window.removeEventListener('wheel', onWheel, opts)
    window.removeEventListener('touchstart', onStart, opts)
    window.removeEventListener('touchmove', onMove, opts)
    window.removeEventListener('touchend', onEnd, opts)
    window.removeEventListener('touchcancel', onEnd, opts)
  }
}

// The Ask my AI panel slides in from the right edge with a small springy overshoot,
// and slides back out to the right (a little pull left first) when folded.
export function slidePanel(el, { back = false, follow = null } = {}) {
  if (!el || reduced() || !el.animate) return Promise.resolve()
  // The panel grows out of the collapsed rail (48px wide) and the middle panel's right edge rides along with it.
  // Both move by the same pixel amounts with the same easing, so they stay stuck together the whole way.
  // The middle box's margin moves with the panel and its content reflows as it goes, so the cards stretch
  // and the rows recount live (his ask: the middle section stays elastic).
  const W = el.getBoundingClientRect().width / zf()
  const far = Math.max(0, W - 48)
  const steps = back
    ? [[0, 0, 'cubic-bezier(0.3, 0, 0.6, 1)'], [-0.02 * W, 0.2, 'cubic-bezier(0.55, 0, 0.85, 0.5)'], [far, 1]]
    : [[far, 0, 'cubic-bezier(0.22, 0.9, 0.32, 1)'], [-0.03 * W, 0.62, 'cubic-bezier(0.45, 0, 0.55, 1)'], [0.008 * W, 0.84, 'cubic-bezier(0.45, 0, 0.55, 1)'], [0, 1]]
  const frame = (k) => ([x, offset, easing]) => ({ ...k(x), offset, ...(easing ? { easing } : {}) })
  const opts = { duration: back ? 380 : 620, fill: back ? 'forwards' : 'none' }
  el.style.willChange = 'transform'
  const runs = [el.animate(steps.map(frame((x) => ({ transform: `translate3d(${x}px, 0, 0)` }))), opts)]
  if (follow) runs.push(follow.animate(steps.map(frame((x) => ({ marginRight: `${-x}px` }))), opts))
  return Promise.all(runs.map((a) => a.finished.catch(() => {}))).then(() => {
    el.style.willChange = ''
    return () => { runs.forEach((a) => a.cancel()) }
  })
}

// A list opens to its full height with a small springy overshoot, and folds shut with a slight lift first.
export function foldHeight(el, { back = false } = {}) {
  if (!el || reduced() || !el.animate) return Promise.resolve()
  const h = el.scrollHeight
  const px = (k) => Math.max(0, Math.round(h * k)) + 'px'
  const frames = back
    ? [
        { height: px(1), opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
        { height: px(1.04), opacity: 1, offset: 0.2, easing: 'cubic-bezier(0.5, 0, 0.85, 0.6)' },
        { height: '0px', opacity: 0 },
      ]
    : [
        { height: '0px', opacity: 0, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
        { height: px(1.06), opacity: 1, offset: 0.6, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
        { height: px(0.985), offset: 0.82, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' },
        { height: px(1), opacity: 1 },
      ]
  const a = el.animate(frames, { duration: back ? 420 : 620, fill: back ? 'forwards' : 'none' })
  return a.finished.catch(() => {})
}
