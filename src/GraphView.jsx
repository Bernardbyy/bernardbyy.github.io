// The knowledge graph view: a force-directed map of projects, the tools they use,
// where they were built and their tags. Built from the public ontology only.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import ONTO from './data/ontology.json'
import { PROJECTS, EXPERIENCE, stackTool } from './data/content.js'
import { LAYOUTS, ANCHOR, tick as layoutTick, labelWidth, columns } from './graphLayout.js'

// ?graph-v2 previews the roomier layout and the new chips (Dec 22).
const V2 = true
const CFG = V2 ? LAYOUTS.v2 : LAYOUTS.v1

const coverOf = (p) => (p ? (p.shots ? p.shots[0].src : p.img || p.cover || '') : '')
const R = CFG.R
const WIDE = new Set(['Recharts', 'spaCy'])
const SPREAD = CFG.SPREAD

function buildGraph(show) {
  const E = Object.fromEntries(ONTO.entities.map((e) => [e.id, e]))
  const nodes = new Map()
  const links = []
  const add = (id, n) => { if (!nodes.has(id)) nodes.set(id, { id, deg: 0, ...n }) }
  for (const e of ONTO.entities) {
    if (e.type !== 'Project') continue
    const key = e.id.replace('project:', '')
    const p = PROJECTS.find((x) => x.id === key)
    add(e.id, { type: 'project', name: e.name, key, img: coverOf(p), ini: p ? p.ini : e.name.slice(0, 2), pub: p ? p.pub : e.vis === 'public', sub: p ? (p.pub ? 'Public project' : 'Private project') : 'Project' })
  }
  for (const l of ONTO.links) {
    const from = nodes.get(l.from)
    if (!from || from.type !== 'project') continue
    let to = null; let kind = ''
    if (l.rel === 'uses' && show.tools && E[l.to]) {
      const t = stackTool(E[l.to].name)
      add(l.to, { type: 'tool', name: E[l.to].name, img: t.icon, bg: t.bg, ini: t.ini, sub: t.kind || E[l.to].kind || 'Tool' })
      to = l.to; kind = 'project_tool'
    } else if (l.rel === 'built_at' && show.orgs && E[l.to]) {
      const job = EXPERIENCE.find((x) => x.org === E[l.to].name)
      add(l.to, { type: 'org', name: E[l.to].aka ? E[l.to].aka[0] : E[l.to].name, full: E[l.to].name, sub: 'Employer', logo: job && job.logo, logoBg: job && job.bg, logoSize: job ? parseFloat(job.size) / 100 : 0.8 })
      to = l.to; kind = 'project_org'
    } else if (l.rel === 'built_as' && l.to === 'side' && show.orgs) {
      add('side', { type: 'side', name: 'Side projects', sub: 'Built on my own time' })
      to = 'side'; kind = 'project_side'
    } else if (l.rel === 'tagged' && show.tags && E[l.to]) {
      add(l.to, { type: 'tag', name: E[l.to].name, sub: 'Tag' })
      to = l.to; kind = 'project_tag'
    }
    if (to) { links.push({ s: l.from, t: to, kind }); from.deg++; nodes.get(to).deg++ }
  }
  return { nodes: [...nodes.values()], links }
}

// Kept between visits to the graph, so coming back is instant (v2).
const CACHE = { pos: {}, thumbs: {}, icons: {}, ready: false, built: false }
// Tool logos are drawn once into small pictures, because some are large vector files that the browser
// would otherwise redraw from scratch every frame the graph zooms (Dec 22 smoothness pass).
function makeIcon(url, wide, done) {
  const im = new Image()
  im.decoding = 'async'
  im.onload = () => {
    if (!im.naturalWidth || !im.naturalHeight) { done && done(); return } // no size of its own: keep the original
    const c = document.createElement('canvas'); const N = 128; c.width = c.height = N
    const w = im.naturalWidth; const h = im.naturalHeight; const f = Math.min(N / w, N / h)
    c.getContext('2d').drawImage(im, (N - w * f) / 2, (N - h * f) / 2, w * f, h * f)
    try { CACHE.icons[url] = c.toDataURL('image/png') } catch { /* keep the original file */ }
    done && done()
  }
  im.onerror = () => done && done()
  im.src = url
}
// The build-in (Dec 22): nodes appear left to right, then the links draw in, 1.5 s, every time the graph opens.
const BUILD = true // live Dec 22 (his word)
// Organize (his idea, Dec 22; preview behind ?graph-organize): the original graph shows first, and the Organize button
// glides it into fixed columns; pressing it again glides every node back to where it was. In columns, nodes can still
// be dragged, with neighbours leaning after them, and spring back to their exact spot when let go.
const ORGANIZE = V2 && typeof window !== 'undefined' && /[?&]graph-organize\b/.test(window.location.search)
const SPRING = { k: 0.055, damp: 0.8, lean: 0.16 } // return speed, how much it wobbles, how far neighbours follow
const lessMotion = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const idle = (fn) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 60))

// New node set: keep known nodes where they are, seed new ones near their workplace or neighbours.
function seedPositions(graph, old) {
  const P = {}
  const projects = graph.nodes.filter((n) => n.type === 'project')
  const home = (n) => { const l = ONTO.links.find((x) => x.from === n.id && (x.rel === 'built_at' || x.rel === 'built_as')); return l && ANCHOR[l.to] }
  projects.forEach((n, i) => {
    const an = home(n) || [0, 0]
    const ang = (i / projects.length) * Math.PI * 2
    P[n.id] = old[n.id] || { x: an[0] * SPREAD * 1.4 + Math.cos(ang) * 90, y: an[1] * SPREAD + Math.sin(ang) * 90, vx: 0, vy: 0 }
  })
  for (const n of graph.nodes) if (ANCHOR[n.id] && !P[n.id]) P[n.id] = old[n.id] || { x: ANCHOR[n.id][0] * SPREAD * 1.4, y: ANCHOR[n.id][1] * SPREAD, vx: 0, vy: 0 }
  for (const n of graph.nodes) {
    if (P[n.id]) continue
    if (old[n.id]) { P[n.id] = old[n.id]; continue }
    const ls = graph.links.filter((x) => x.t === n.id && P[x.s])
    const b = ls.length ? { x: ls.reduce((t, x) => t + P[x.s].x, 0) / ls.length, y: ls.reduce((t, x) => t + P[x.s].y, 0) / ls.length } : { x: 0, y: 0 }
    P[n.id] = { x: b.x + (Math.random() - 0.5) * 80, y: b.y + (Math.random() - 0.5) * 80, vx: 0, vy: 0 }
  }
  return P
}

// Lay the default graph out and shrink the project covers while the visitor reads the home page,
// a few steps at a time, so opening the graph later costs nothing.
let warming = false
export function warmGraph() {
  if (!V2 || warming) return
  warming = true
  const graph = buildGraph({ tools: true, orgs: true, tags: false })
  const main = document.querySelector('main.page')
  const S = { alpha: 1, w: main ? main.clientWidth : 1100, h: main ? main.clientHeight : 680, top: 190 }
  const P = seedPositions(graph, {})
  let i = 0
  const chunk = (d) => {
    const until = performance.now() + Math.min(8, d && d.timeRemaining ? d.timeRemaining() : 8)
    while (i < 500 && performance.now() < until) { layoutTick(graph.nodes, graph.links, P, S, CFG); S.alpha = Math.max(S.alpha, 0.05); i++ }
    if (i < 500) { idle(chunk); return }
    for (const k in P) { P[k].vx = 0; P[k].vy = 0 }
    CACHE.pos = P; CACHE.ready = true
    iconsNext(0)
  }
  const icons = [...new Set(graph.nodes.filter((n) => n.type === 'tool' && n.img).map((n) => n.img))]
  const iconsNext = (k) => {
    if (k >= icons.length) { thumbsNext(0); return }
    if (CACHE.icons[icons[k]]) { iconsNext(k + 1); return }
    idle(() => makeIcon(icons[k], false, () => iconsNext(k + 1)))
  }
  const thumbsNext = (k) => {
    const list = PROJECTS.filter((p) => coverOf(p) && !CACHE.thumbs[p.id])
    if (k >= list.length) return
    idle(() => makeThumb(list[k], () => thumbsNext(k + 1)))
  }
  idle(chunk)
}
function makeThumb(p, done) {
  const im = new Image()
  im.decoding = 'async'
  im.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const s = Math.min(im.naturalWidth, im.naturalHeight)
    c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 128, 128)
    try { CACHE.thumbs[p.id] = c.toDataURL('image/jpeg', 0.85) } catch { /* leave the full picture */ }
    done && done()
  }
  im.onerror = () => done && done()
  im.src = coverOf(p)
}

const ROWS = V2 ? [['tools', 'Tools'], ['orgs', 'Organization'], ['tags', 'Tags']] : [['tools', 'Tools'], ['orgs', 'Where I built them'], ['tags', 'Tags']]
const CHIP_TYPE = { tools: 'tool', orgs: 'org', tags: 'tag' }

// How many of each kind there are with everything shown, for the chip counts.
const TOTALS = (() => { const g = buildGraph({ tools: true, orgs: true, tags: true }); const c = (t) => g.nodes.filter((n) => t.includes(n.type)).length; return { tools: c(['tool']), orgs: c(['org', 'side']), tags: c(['tag']) } })()

export default function GraphView({ onOpen, onFind, onSide, toggle }) {
  const [show, setShow] = useState({ tools: true, orgs: true, tags: false })
  const [organized, setOrganized] = useState(false)
  const orgRef = useRef(false)
  const graph = useMemo(() => buildGraph(show), [show])
  const [focus, setFocus] = useState(null)
  const hot = useRef(null)
  const cardEl = useRef(null)
  const [thumbs, setThumbs] = useState(() => CACHE.thumbs)
  const [h, setH] = useState(560)
  const wrap = useRef(null)
  const svg = useRef(null)
  const world = useRef(null)
  const nodeEls = useRef({})
  const linkEls = useRef([])
  const sim = useRef({ pos: {}, alpha: 1, raf: 0, view: { x: 0, y: 0, k: 1 }, drag: null, w: 800, h: 560 })

  // Fill the middle section's height, and follow it when the window changes.
  useLayoutEffect(() => {
    const main = wrap.current && wrap.current.closest('main')
    if (!main) return
    const fit = () => setH(Math.max(420, main.clientHeight))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(main)
    return () => ro.disconnect()
  }, [])

  // v2: covers not shrunk yet are done one at a time when the browser is idle.
  useEffect(() => {
    if (!V2) return
    let live = true
    const list = PROJECTS.filter((p) => coverOf(p) && !CACHE.thumbs[p.id])
    const next = (k) => { if (!live || k >= list.length) return; idle(() => makeThumb(list[k], () => { if (live) { setThumbs({ ...CACHE.thumbs }); next(k + 1) } })) }
    next(0)
    return () => { live = false }
  }, [])

  const neighbours = useMemo(() => {
    const m = {}
    for (const n of graph.nodes) m[n.id] = new Set([n.id])
    for (const l of graph.links) { m[l.s].add(l.t); m[l.t].add(l.s) }
    return m
  }, [graph])

  const applyView = () => {
    const v = sim.current.view
    if (world.current) world.current.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`)
    if (svg.current) svg.current.classList.toggle('gv-near', v.k > 1.25)
  }
  const draw = () => {
    const P = sim.current.pos
    for (const n of graph.nodes) {
      const el = nodeEls.current[n.id]; const p = P[n.id]
      if (el && p) el.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
    }
    graph.links.forEach((l, i) => {
      const el = linkEls.current[i]; const a = P[l.s]; const b = P[l.t]
      if (!el || !a || !b) return
      el.setAttribute('x1', a.x.toFixed(1)); el.setAttribute('y1', a.y.toFixed(1))
      el.setAttribute('x2', b.x.toFixed(1)); el.setAttribute('y2', b.y.toFixed(1))
    })
  }
  const tick = () => { const S = sim.current; layoutTick(graph.nodes, graph.links, S.pos, S, CFG) }
  // Sizes are read only when asked (on open, resize and fit), never inside the animation loop,
  // so the browser never has to recalculate the page layout in the middle of a frame.
  const fitTarget = (measure) => {
    const S = sim.current; const P = S.pos
    if (measure && svg.current) { const el = svg.current; if (el.clientWidth) { S.w = el.clientWidth; S.h = el.clientHeight } const hd = wrap.current && wrap.current.querySelector('.gv-head'); if (hd) S.top = hd.offsetHeight + 16 }
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
    for (const n of graph.nodes) { const p = P[n.id]; if (!p) continue; const r = V2 ? Math.max(R[n.type] + 6, (n.type === 'tool' || n.type === 'tag' ? 0 : labelWidth(n) / 2) + 4) : Math.max(R[n.type] + 24, (n.type === 'tool' || n.type === 'tag' ? 0 : labelWidth(n) / 2) + 8); x0 = Math.min(x0, p.x - r); y0 = Math.min(y0, p.y - r); x1 = Math.max(x1, p.x + r); y1 = Math.max(y1, p.y + r + 14) }
    if (!isFinite(x0)) return null
    const top = S.top || 150; const pad = 24
    if (V2) { // fill about 80% of the space under the header, both ways
      const aw = S.w; const ah = S.h - top
      const k = Math.min(1.8, (aw * 0.8) / (x1 - x0), (ah * 0.8) / (y1 - y0))
      return { k, x: aw / 2 - ((x0 + x1) / 2) * k, y: top + ah / 2 - ((y0 + y1) / 2) * k }
    }
    const k = Math.min(1.6, Math.min((S.w - pad * 2) / (x1 - x0), (S.h - top - pad) / (y1 - y0)))
    return { k, x: S.w / 2 - ((x0 + x1) / 2) * k, y: top + (S.h - top - pad) / 2 - ((y0 + y1) / 2) * k }
  }
  // Fit to where the nodes are going, so the view and the nodes arrive together (columns preview).
  const fitViewTo = (to) => { const S = sim.current; const keep = S.pos; S.pos = to; fitView(true); S.pos = keep }
  const fitView = (animate) => {
    const S = sim.current
    const to = fitTarget(true)
    if (!to) return
    if (!animate) { S.view = to; applyView(); return }
    const from = { ...S.view }; const t0 = performance.now()
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (performance.now() - t0) / 420)); const e = 1 - Math.pow(1 - t, 3)
      S.view = { k: from.k + (to.k - from.k) * e, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e }
      applyView(); if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  const run = () => {
    const S = sim.current
    if (S.raf) return
    const loop = () => {
      tick(); draw()
      if (V2 && !S.touched) { const t = fitTarget(); if (t) { const v = S.view; const f = 0.18; S.view = { k: v.k + (t.k - v.k) * f, x: v.x + (t.x - v.x) * f, y: v.y + (t.y - v.y) * f }; applyView() } }
      if (S.alpha > 0.004 || S.drag) S.raf = requestAnimationFrame(loop)
      else {
        S.raf = 0
        if (S.touched) return
        const t = fitTarget(true); const v = S.view
        if (t && (Math.abs(t.k - v.k) / v.k > 0.03 || Math.abs(t.x - v.x) + Math.abs(t.y - v.y) > 12)) fitView(true)
      }
    }
    S.raf = requestAnimationFrame(loop)
  }

  // Move every node to its spot in `to` over `ms`, with the view fitting to where they end up. Starts from wherever the
  // nodes are now, so a second press mid-move just turns them around.
  const glide = (to, ms, done) => {
    const S = sim.current
    cancelAnimationFrame(S.raf); S.raf = 0; S.alpha = 0
    cancelAnimationFrame(S.glide); S.glide = 0
    cancelAnimationFrame(S.spring); S.spring = 0
    const fresh = !Object.keys(S.pos).length
    S.home = to
    const from = {}
    for (const id in to) from[id] = S.pos[id] ? { x: S.pos[id].x, y: S.pos[id].y } : { x: to[id].x, y: to[id].y }
    S.pos = {}; for (const id in to) S.pos[id] = { x: from[id].x, y: from[id].y, vx: 0, vy: 0 }
    S.touched = false
    if (fresh) { draw(); fitView(false); requestAnimationFrame(() => { if (!S.touched) fitView(false) }); if (done) done(); return }
    if (lessMotion()) { for (const id in to) { S.pos[id].x = to[id].x; S.pos[id].y = to[id].y } draw(); fitView(false); if (done) done(); return }
    draw()
    fitViewTo(to)
    const t0 = performance.now()
    const step = (now) => {
      const k = Math.max(0, Math.min(1, (performance.now() - t0) / ms)); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      for (const id in to) { S.pos[id].x = from[id].x + (to[id].x - from[id].x) * e; S.pos[id].y = from[id].y + (to[id].y - from[id].y) * e }
      draw()
      if (k < 1) S.glide = requestAnimationFrame(step)
      else { S.glide = 0; if (done) done() }
    }
    S.glide = requestAnimationFrame(step)
  }
  // Columns drag: the held node follows the pointer, the nodes linked to it lean a little after it, and on release
  // everything springs back to its own spot (a soft wobble, about a second), ending exactly where it started.
  const springRun = () => {
    const S = sim.current
    if (S.spring) return
    const loop = () => {
      const d = S.drag && S.drag.id && S.drag.moved ? S.drag : null
      const lean = {}
      if (d && S.home[d.id] && S.pos[d.id]) {
        const p = S.pos[d.id]; const hm = S.home[d.id]
        p.x += (d.wx - p.x) * 0.45; p.y += (d.wy - p.y) * 0.45; p.vx = 0; p.vy = 0
        const ox = p.x - hm.x; const oy = p.y - hm.y
        for (const l of graph.links) {
          const o = l.s === d.id ? l.t : l.t === d.id ? l.s : null
          if (o) lean[o] = { x: ox * SPRING.lean, y: oy * SPRING.lean }
        }
      }
      let busy = !!d
      for (const id in S.pos) {
        if (d && id === d.id) continue
        const p = S.pos[id]; const hm = S.home[id]
        if (!hm) continue
        const tx = hm.x + (lean[id] ? lean[id].x : 0); const ty = hm.y + (lean[id] ? lean[id].y : 0)
        p.vx = (p.vx + (tx - p.x) * SPRING.k) * SPRING.damp; p.vy = (p.vy + (ty - p.y) * SPRING.k) * SPRING.damp
        p.x += p.vx; p.y += p.vy
        if (Math.abs(tx - p.x) + Math.abs(ty - p.y) > 0.2 || Math.abs(p.vx) + Math.abs(p.vy) > 0.05) busy = true
        else if (!lean[id]) { p.x = hm.x; p.y = hm.y; p.vx = 0; p.vy = 0 }
      }
      draw()
      if (busy) S.spring = requestAnimationFrame(loop)
      else { S.spring = 0; for (const id in S.pos) if (S.home[id]) { S.pos[id].x = S.home[id].x; S.pos[id].y = S.home[id].y } draw() }
    }
    S.spring = requestAnimationFrame(loop)
  }

  // Organize: remember where every node sits in the graph, then glide into columns. Press again: glide back to exactly
  // those spots. Nodes a chip added while organized get a spot beside their neighbours and settle in gently.
  const toggleOrganize = () => {
    const S = sim.current
    paintFocus(null)
    if (!orgRef.current) {
      if (!S.glide) { S.freePos = {}; for (const id in S.pos) S.freePos[id] = { x: S.pos[id].x, y: S.pos[id].y } }
      orgRef.current = true; setOrganized(true)
      glide(columns(graph.nodes, graph.links), 650)
    } else {
      orgRef.current = false; setOrganized(false)
      const base = { ...CACHE.pos, ...(S.freePos || {}) }
      const known = graph.nodes.every((n) => base[n.id])
      const P = seedPositions(graph, base)
      const to = {}; for (const n of graph.nodes) to[n.id] = { x: P[n.id].x, y: P[n.id].y }
      glide(to, 650, () => { if (!known) { S.alpha = 0.3; run() } })
    }
  }

  // New node set: keep known nodes where they are, seed new ones near a neighbour.
  useEffect(() => {
    const S = sim.current
    if (orgRef.current) { // organized: chips glide the columns to their new spots, no physics
      if (V2) paintFocus(null)
      glide(columns(graph.nodes, graph.links), 450)
      return () => { cancelAnimationFrame(S.glide); S.glide = 0 }
    }
    const fresh = !Object.keys(S.pos).length
    const old = V2 && fresh ? CACHE.pos : S.pos
    const P = seedPositions(graph, old)
    S.pos = P
    if (V2) paintFocus(null)
    const first = !Object.keys(old).length
    const cached = V2 && fresh && CACHE.ready && graph.nodes.every((n) => CACHE.pos[n.id])
    if (svg.current && svg.current.clientWidth) { S.w = svg.current.clientWidth; S.h = svg.current.clientHeight; const hd = wrap.current.querySelector('.gv-head'); if (hd) S.top = hd.offsetHeight + 16 }
    if (first || (V2 && fresh)) S.ax = 0
    S.alpha = first ? 1 : 0.6
    if (cached) S.alpha = 0 // laid out already while the home page was open: shown as it is, nothing left to move
    else if (first && !V2) { for (let i = 0; i < 500; i++) { tick(); S.alpha = Math.max(S.alpha, 0.05) } S.alpha = 0.1 }
    // v2 with nothing prepared: no blocking warm-up; the graph settles on screen while the view follows it.
    S.touched = false
    draw()
    fitView(V2 ? !fresh : !first)
    if (!cached) run()
    else requestAnimationFrame(() => { if (!S.touched && !S.raf) fitView(false) })
    return () => { cancelAnimationFrame(S.raf); S.raf = 0; if (V2) { CACHE.pos = { ...CACHE.pos, ...(orgRef.current ? S.freePos || {} : S.pos) }; CACHE.ready = true } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph])

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const S = sim.current
    const size = () => { S.w = el.clientWidth; S.h = el.clientHeight; const hd = wrap.current && wrap.current.querySelector('.gv-head'); S.top = hd ? hd.offsetHeight + 16 : 150 }
    size()
    // The panel gets its real height a moment after opening: fit again to it, unless the visitor has moved the view.
    if (V2 && !S.touched && !S.raf) { const t = fitTarget(true); if (t) { S.view = t; applyView() } }
    const onWheel = (e) => {
      e.preventDefault()
      S.touched = true
      const r = el.getBoundingClientRect(); const z = el.clientWidth ? r.width / el.clientWidth : 1; const mx = (e.clientX - r.left) / z; const my = (e.clientY - r.top) / z
      const v = S.view; const k = Math.max(0.35, Math.min(3, v.k * Math.exp(-e.deltaY * 0.0015)))
      S.view = { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k }
      applyView()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [h])

  // The page scales itself with CSS zoom, so pointer positions are turned back into layout pixels.
  const local = (e) => { const el = svg.current; const r = el.getBoundingClientRect(); const z = el.clientWidth ? r.width / el.clientWidth : 1; return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z, z } }
  // One pointer handler for the whole picture: drag a node, or pan the background.
  const toWorld = (e) => { const m = local(e); const v = sim.current.view; return { x: (m.x - v.x) / v.k, y: (m.y - v.y) / v.k } }
  const down = (e) => {
    if (e.button !== undefined && e.button !== 0) return
    const S = sim.current
    const id = e.target.closest('[data-id]') ? e.target.closest('[data-id]').getAttribute('data-id') : null
    svg.current.setPointerCapture(e.pointerId)
    S.touched = true
    S.drag = { id, sx: e.clientX, sy: e.clientY, moved: false, vx: S.view.x, vy: S.view.y, z: local(e).z }
    if (id && !orgRef.current) { cancelAnimationFrame(S.glide); S.glide = 0; const p = S.pos[id]; p.fixed = true; S.alpha = Math.max(S.alpha, 0.25); run() }
  }
  const move = (e) => {
    const S = sim.current; const d = S.drag
    if (!d) return
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true
    if (d.id && orgRef.current) { if (d.moved && !S.glide) { const w = toWorld(e); d.wx = w.x; d.wy = w.y; if (lessMotion()) { const p = S.pos[d.id]; p.x = w.x; p.y = w.y; draw() } else springRun() } return }
    if (d.id) { const w = toWorld(e); const p = S.pos[d.id]; p.x = w.x; p.y = w.y; S.alpha = Math.max(S.alpha, 0.2) }
    else { S.view = { ...S.view, x: d.vx + (e.clientX - d.sx) / d.z, y: d.vy + (e.clientY - d.sy) / d.z }; applyView() }
  }
  const up = () => {
    const S = sim.current; const d = S.drag
    S.drag = null
    if (!d) return
    if (d.id && S.pos[d.id]) S.pos[d.id].fixed = false
    if (d.id && !d.moved) choose(graph.nodes.find((n) => n.id === d.id))
    else if (d.id && orgRef.current && S.home) { // let go: back to its own spot
      if (lessMotion()) { for (const id in S.pos) if (S.home[id]) { S.pos[id].x = S.home[id].x; S.pos[id].y = S.home[id].y } draw() } else springRun()
    }
  }
  const choose = (n) => {
    if (!n) return
    if (n.type === 'project') onOpen(n.key)
    else if (n.type === 'side') onSide()
    else onFind(n.type === 'org' ? n.full : n.name)
  }
  // Placed after the effect that sets positions, so the sweep can read where each node sits.
  // The build-in plays each time the graph opens. Only opacity and scale move, so the browser does no layout work during it.
  useEffect(() => {
    if (!V2 || !BUILD || lessMotion() || !svg.current) return // plays every time the graph opens (his call, Dec 22)
    const P = sim.current.pos
    const xs = graph.nodes.map((n) => (P[n.id] ? P[n.id].x : 0))
    const x0 = Math.min(...xs); const span = Math.max(1, Math.max(...xs) - x0)
    const at = (id) => ((P[id] ? P[id].x : x0) - x0) / span
    for (const n of graph.nodes) { const el = nodeEls.current[n.id]; if (el) el.style.setProperty('--d', (at(n.id) * 0.9).toFixed(3) + 's') }
    // pathLength only while drawing, so the dashed employer links keep their normal dashes afterwards.
    const lines = linkEls.current.filter(Boolean)
    graph.links.forEach((l, i) => { const el = linkEls.current[i]; if (el) { el.setAttribute('pathLength', '1'); el.style.setProperty('--d', (0.85 + Math.max(at(l.s), at(l.t)) * 0.35).toFixed(3) + 's') } })
    const el = svg.current
    el.classList.add('gv-build')
    const end = () => { el.classList.remove('gv-build'); for (const x of lines) x.removeAttribute('pathLength') }
    const t = setTimeout(end, 1550)
    return () => { clearTimeout(t); end() }
  }, [])

  const zoomBy = (f) => {
    const S = sim.current; S.touched = true; const v = S.view; const k = Math.max(0.35, Math.min(3, v.k * f))
    const cx = S.w / 2; const cy = S.h / 2
    S.view = { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k }
    applyView()
  }

  // v2: hover changes classes in place, so nothing re-renders while the pointer moves.
  const paintFocus = (id) => {
    hot.current = id
    const nb = id ? neighbours[id] : null
    if (svg.current) svg.current.classList.toggle('gv-focus', !!nb)
    for (const n of graph.nodes) {
      const el = nodeEls.current[n.id]; if (!el) continue
      el.classList.toggle('dim', !!nb && !nb.has(n.id)); el.classList.toggle('near', !!nb && nb.has(n.id)); el.classList.toggle('hot', !!nb && id === n.id)
    }
    graph.links.forEach((l, i) => { const el = linkEls.current[i]; if (el) el.classList.toggle('on', !!nb && (l.s === id || l.t === id)) })
    const c = cardEl.current; const n = nb && graph.nodes.find((x) => x.id === id)
    if (c) {
      c.classList.toggle('show', !!n)
      if (n) {
        c.firstChild.textContent = n.type === 'org' ? n.full : n.name
        c.lastChild.textContent = n.sub + (n.type === 'project' ? ` · ${n.deg} connection${n.deg === 1 ? '' : 's'}` : ` · ${n.deg} project${n.deg === 1 ? '' : 's'}`)
      }
    }
  }
  const enter = (id) => (V2 ? paintFocus(id) : setFocus(id))
  const leave = (id) => (V2 ? hot.current === id && paintFocus(null) : setFocus((f) => (f === id ? null : f)))
  const near = focus ? neighbours[focus] : null
  const hovered = focus ? graph.nodes.find((n) => n.id === focus) : null
  const counts = {
    project: graph.nodes.filter((n) => n.type === 'project').length,
    tool: graph.nodes.filter((n) => n.type === 'tool').length,
  }

  return (
    <div ref={wrap} className={'gv' + (V2 ? ' gv-v2' : '')} style={{ height: h }}>
      <svg ref={svg} className={'gv-svg' + (organized ? ' gv-cols' : '') + (focus ? ' gv-focus' : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        role="img" aria-label={`Knowledge graph of ${counts.project} projects and ${counts.tool} tools`}>
        <defs>
          <clipPath id="gv-round" clipPathUnits="objectBoundingBox"><circle cx="0.5" cy="0.5" r="0.5" /></clipPath>
          <radialGradient id="gv-sheen" cx="30%" cy="25%" r="70%"><stop offset="0" stopColor="#fff" stopOpacity="0.22" /><stop offset="0.6" stopColor="#fff" stopOpacity="0" /></radialGradient>
        </defs>
        <g ref={world}>
          <g className="gv-links">
            {graph.links.map((l, i) => (
              <line key={l.s + l.t} ref={(el) => { linkEls.current[i] = el }} className={'gv-link gv-' + l.kind + (near && near.has(l.s) && near.has(l.t) && (l.s === focus || l.t === focus) ? ' on' : '')} />
            ))}
          </g>
          <g>
            {graph.nodes.map((n) => {
              const r = R[n.type]
              const lit = !near || near.has(n.id)
              return (
                <g key={n.id} data-id={n.id} ref={(el) => { nodeEls.current[n.id] = el }}
                  className={'gv-node gv-' + n.type + (lit ? '' : ' dim') + (focus === n.id ? ' hot' : '') + (near && near.has(n.id) ? ' near' : '')}
                  tabIndex={0} role="button" aria-label={n.type === 'project' ? `Open ${n.name}` : `Search for ${n.name}`}
                  onPointerEnter={() => enter(n.id)} onPointerLeave={() => leave(n.id)}
                  onFocus={() => enter(n.id)} onBlur={() => leave(n.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(n) } }}>
                  <g className="gv-pop">
                  <circle r={r + 4} className="gv-ring" />
                  {n.type === 'project' && (n.img
                    ? <image href={(V2 && thumbs[n.key]) || n.img} x={-r} y={-r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath="url(#gv-round)" />
                    : <><circle r={r} className="gv-ini-bg" /><text className="gv-ini" dy="0.35em">{n.ini}</text></>)}
                  {n.type === 'project' && <circle r={r} className="gv-edge" />}
                  {n.type === 'tool' && <>
                    <circle r={r} fill={n.bg || '#2A2B30'} />
                    <circle r={r} fill="url(#gv-sheen)" />
                    {n.img
                      ? (() => { const s = r * (WIDE.has(n.name) ? 1.5 : 1.0); return <image href={(V2 && CACHE.icons[n.img]) || n.img} x={-s / 2} y={-s / 2} width={s} height={s} preserveAspectRatio="xMidYMid meet" /> })()
                      : <text className="gv-ini small" dy="0.35em">{n.ini}</text>}
                  </>}
                  {V2 && n.type === 'org' && n.logo ? <>
                    <circle r={r} fill={n.logoBg || '#FFFFFF'} />
                    {(() => { const s = r * 2 * Math.min(0.86, n.logoSize * 0.82); return <image href={n.logo} x={-s / 2} y={-s / 2} width={s} height={s} preserveAspectRatio="xMidYMid meet" /> })()}
                    <circle r={r} className="gv-org-ring" />
                  </> : (n.type === 'org' || n.type === 'side') && <>
                    <circle r={r} className="gv-org-bg" />
                    <path className="gv-org-ico" transform="translate(-9 -9) scale(0.75)" d={n.type === 'side'
                      ? 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z'
                      : 'M3 8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 13h18'} />
                  </>}
                  {n.type === 'tag' && <circle r={r} className="gv-tag-dot" />}
                  <text className={'gv-label gv-l-' + n.type} y={r + 15}>{n.name}</text>
                  </g>
                </g>
              )
            })}
          </g>
        </g>
      </svg>

      <div className="gv-head">
        <div>
          <div className="gv-title">Bernard's Portfolio Knowledge Graph</div>
          <div className="gv-sub">How my projects, tools and employers connect. Click a project to open it, or anything else to see where it shows up.</div>
          <div className="gv-chips" role="group" aria-label="Show in the graph">
            {ROWS.map(([k, label]) => V2 ? (
              <button key={k} className={'gv-chip2 gv-c-' + CHIP_TYPE[k] + (show[k] ? ' on' : '')} aria-pressed={show[k]} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>
                <span className="gv-chip2-dot" aria-hidden="true">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </span>
                {label}
                <span className="gv-chip2-n">{TOTALS[k]}</span>
              </button>
            ) : (
              <button key={k} className={'gv-chip' + (show[k] ? ' on' : '')} aria-pressed={show[k]} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>{label}</button>
            ))}
            {ORGANIZE && (
              <button className={'gv-organize' + (organized ? ' on' : '')} aria-pressed={organized} onClick={toggleOrganize}
                title={organized ? 'Back to the free graph' : 'Line the graph up in columns'}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="4.5" height="16" rx="1.2" /><rect x="9.75" y="4" width="4.5" height="16" rx="1.2" /><rect x="16.5" y="4" width="4.5" height="16" rx="1.2" />
                </svg>
                Organize
              </button>
            )}
          </div>
        </div>
        <div className="gv-switch">{toggle}</div>
      </div>

      {V2 ? (
        <div ref={cardEl} className="gv-card" aria-live="polite"><div className="gv-card-name" /><div className="gv-card-sub" /></div>
      ) : (
      <div className={'gv-card' + (hovered ? ' show' : '')} aria-live="polite">
        {hovered && <>
          <div className="gv-card-name">{hovered.type === 'org' ? hovered.full : hovered.name}</div>
          <div className="gv-card-sub">
            {hovered.sub}
            {hovered.type !== 'project' && ` · ${hovered.deg} project${hovered.deg === 1 ? '' : 's'}`}
            {hovered.type === 'project' && ` · ${hovered.deg} connection${hovered.deg === 1 ? '' : 's'}`}
          </div>
        </>}
      </div>
      )}

      <div className="gv-zoom">
        <button onClick={() => zoomBy(1.25)} aria-label="Zoom in">+</button>
        <button onClick={() => zoomBy(0.8)} aria-label="Zoom out">−</button>
        <button onClick={() => fitView(true)} aria-label="Fit the whole graph" title="Fit the whole graph">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        </button>
      </div>
    </div>
  )
}
