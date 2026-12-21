// The knowledge graph view: a force-directed map of projects, the tools they use,
// where they were built and their tags. Built from the public ontology only.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import ONTO from './data/ontology.json'
import { PROJECTS, stackTool } from './data/content.js'

const coverOf = (p) => (p ? (p.shots ? p.shots[0].src : p.img || p.cover || '') : '')
const R = { project: 30, org: 22, side: 22, tool: 15, tag: 9 }
const LEN = { project_tool: 110, project_org: 150, project_side: 140, project_tag: 90 }
const CHARGE = { project: 9, org: 2, side: 2, tool: 1, tag: 0.8 }
const WIDE = new Set(['Recharts', 'spaCy'])
// Where each workplace sits, so its projects gather around it (x is stretched to the screen's shape).
const ANCHOR = { 'org:egsb': [-1, 0.05], side: [1, -0.05], 'org:gentech': [0.05, -0.85], 'org:innov8tif': [-0.05, 0.85] }
const SPREAD = 300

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
      add(l.to, { type: 'org', name: E[l.to].aka ? E[l.to].aka[0] : E[l.to].name, full: E[l.to].name, sub: 'Employer' })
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

const ROWS = [['tools', 'Tools'], ['orgs', 'Where I built them'], ['tags', 'Tags']]

export default function GraphView({ onOpen, onFind, onSide, onClose }) {
  const [show, setShow] = useState({ tools: true, orgs: true, tags: false })
  const graph = useMemo(() => buildGraph(show), [show])
  const [focus, setFocus] = useState(null)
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
  const tick = () => {
    const S = sim.current; const P = S.pos; const N = graph.nodes; const a = S.alpha
    if (!S.ax) { const wide = Math.max(0.6, Math.min(2.4, (S.w || 800) / Math.max(1, (S.h || 560) - (S.top || 150)))); S.ax = 1 / wide; S.ay = wide; S.sx = Math.max(1, Math.min(1.8, wide * 0.8)) }
    for (let i = 0; i < N.length; i++) {
      const p = P[N[i].id]
      for (let j = i + 1; j < N.length; j++) {
        const q = P[N[j].id]
        let dx = q.x - p.x; let dy = q.y - p.y; let d2 = dx * dx + dy * dy
        if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1 }
        const d = Math.sqrt(d2)
        const f = (1500 * a * (CHARGE[N[i].type] + CHARGE[N[j].type])) / 2 / d2
        p.vx -= (dx / d) * f; p.vy -= (dy / d) * f; q.vx += (dx / d) * f; q.vy += (dy / d) * f
        const min = R[N[i].type] + R[N[j].type] + (N[i].type === 'project' && N[j].type === 'project' ? 30 : N[i].type === 'project' || N[j].type === 'project' ? 22 : 10)
        if (d < min) { const push = ((min - d) / d) * 0.5; p.x -= dx * push; p.y -= dy * push; q.x += dx * push; q.y += dy * push }
        const pi = N[i].type === 'project'; const pj = N[j].type === 'project'
        if (pi !== pj) { // the label hangs under a project: push the other node out of it
          const ly = pi ? dy : -dy
          if (ly > 24 && ly < 62 && Math.abs(dx) < 70) { const sx = (pi ? dx : -dx) >= 0 ? 1 : -1; const push = (70 - Math.abs(dx)) * 0.12; if (pi) { q.x += sx * push } else { p.x += sx * push } }
        }
        if (pi && pj && Math.abs(dx) < 150 && Math.abs(dy) < 44) { const sy = dy >= 0 ? 1 : -1; const push = (44 - Math.abs(dy)) * 0.25; p.y -= sy * push; q.y += sy * push }
      }
    }
    for (const l of graph.links) {
      const p = P[l.s]; const q = P[l.t]
      const dx = q.x - p.x; const dy = q.y - p.y; const d = Math.sqrt(dx * dx + dy * dy) || 1
      const f = ((d - LEN[l.kind]) / d) * 0.08 * a
      p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f
    }
    for (const n of N) {
      const p = P[n.id]
      const an = ANCHOR[n.id]
      if (an) { p.vx += (an[0] * SPREAD * S.sx - p.x) * 0.12 * a; p.vy += (an[1] * SPREAD - p.y) * 0.12 * a }
      else { const pull = n.type === 'project' ? 0.012 : 0.004; p.vx -= p.x * pull * a * S.ax; p.vy -= p.y * pull * a * S.ay }
      if (p.fixed) { p.vx = 0; p.vy = 0; continue }
      p.vx *= 0.6; p.vy *= 0.6; p.x += p.vx; p.y += p.vy
    }
    S.alpha = Math.max(0, a * 0.985)
  }
  const fitView = (animate) => {
    const S = sim.current; const P = S.pos
    if (svg.current) { const el = svg.current; if (el.clientWidth) { S.w = el.clientWidth; S.h = el.clientHeight } const hd = wrap.current && wrap.current.querySelector('.gv-head'); if (hd) S.top = hd.offsetHeight + 16 }
    let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
    for (const n of graph.nodes) { const p = P[n.id]; if (!p) continue; const r = R[n.type] + 24; x0 = Math.min(x0, p.x - r); y0 = Math.min(y0, p.y - r); x1 = Math.max(x1, p.x + r); y1 = Math.max(y1, p.y + r + 14) }
    if (!isFinite(x0)) return
    const top = S.top || 150; const pad = 24
    const k = Math.min(1.6, Math.min((S.w - pad * 2) / (x1 - x0), (S.h - top - pad) / (y1 - y0)))
    const to = { k, x: S.w / 2 - ((x0 + x1) / 2) * k, y: top + (S.h - top - pad) / 2 - ((y0 + y1) / 2) * k }
    if (!animate) { S.view = to; applyView(); return }
    const from = { ...S.view }; const t0 = performance.now()
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 420); const e = 1 - Math.pow(1 - t, 3)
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
      if (S.alpha > 0.004 || S.drag) S.raf = requestAnimationFrame(loop)
      else { S.raf = 0; if (!S.touched) fitView(true) }
    }
    S.raf = requestAnimationFrame(loop)
  }

  // New node set: keep known nodes where they are, seed new ones near a neighbour.
  useEffect(() => {
    const S = sim.current
    const old = S.pos; const P = {}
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
    S.pos = P
    const first = !Object.keys(old).length
    if (svg.current && svg.current.clientWidth) { S.w = svg.current.clientWidth; S.h = svg.current.clientHeight; const hd = wrap.current.querySelector('.gv-head'); if (hd) S.top = hd.offsetHeight + 16 }
    if (first) S.ax = 0
    S.alpha = first ? 1 : 0.6
    if (first) { for (let i = 0; i < 500; i++) { tick(); S.alpha = Math.max(S.alpha, 0.05) } S.alpha = 0.1 }
    S.touched = false
    draw()
    fitView(!first)
    run()
    return () => { cancelAnimationFrame(S.raf); S.raf = 0 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph])

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const S = sim.current
    const size = () => { S.w = el.clientWidth; S.h = el.clientHeight; const hd = wrap.current && wrap.current.querySelector('.gv-head'); S.top = hd ? hd.offsetHeight + 16 : 150 }
    size()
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
    if (id) { const p = S.pos[id]; p.fixed = true; S.alpha = Math.max(S.alpha, 0.25); run() }
  }
  const move = (e) => {
    const S = sim.current; const d = S.drag
    if (!d) return
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true
    if (d.id) { const w = toWorld(e); const p = S.pos[d.id]; p.x = w.x; p.y = w.y; S.alpha = Math.max(S.alpha, 0.2) }
    else { S.view = { ...S.view, x: d.vx + (e.clientX - d.sx) / d.z, y: d.vy + (e.clientY - d.sy) / d.z }; applyView() }
  }
  const up = () => {
    const S = sim.current; const d = S.drag
    S.drag = null
    if (!d) return
    if (d.id) S.pos[d.id].fixed = false
    if (d.id && !d.moved) choose(graph.nodes.find((n) => n.id === d.id))
  }
  const choose = (n) => {
    if (!n) return
    if (n.type === 'project') onOpen(n.key)
    else if (n.type === 'side') onSide()
    else onFind(n.type === 'org' ? n.full : n.name)
  }
  const zoomBy = (f) => {
    const S = sim.current; const v = S.view; const k = Math.max(0.35, Math.min(3, v.k * f))
    const cx = S.w / 2; const cy = S.h / 2
    S.view = { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k }
    applyView()
  }

  const near = focus ? neighbours[focus] : null
  const hovered = focus ? graph.nodes.find((n) => n.id === focus) : null
  const counts = {
    project: graph.nodes.filter((n) => n.type === 'project').length,
    tool: graph.nodes.filter((n) => n.type === 'tool').length,
  }

  return (
    <div ref={wrap} className="gv" style={{ height: h }}>
      <svg ref={svg} className={'gv-svg' + (focus ? ' gv-focus' : '')} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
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
                  onPointerEnter={() => setFocus(n.id)} onPointerLeave={() => setFocus((f) => (f === n.id ? null : f))}
                  onFocus={() => setFocus(n.id)} onBlur={() => setFocus(null)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(n) } }}>
                  <circle r={r + 4} className="gv-ring" />
                  {n.type === 'project' && (n.img
                    ? <image href={n.img} x={-r} y={-r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath="url(#gv-round)" />
                    : <><circle r={r} className="gv-ini-bg" /><text className="gv-ini" dy="0.35em">{n.ini}</text></>)}
                  {n.type === 'project' && <circle r={r} className="gv-edge" />}
                  {n.type === 'tool' && <>
                    <circle r={r} fill={n.bg || '#2A2B30'} />
                    <circle r={r} fill="url(#gv-sheen)" />
                    {n.img
                      ? (() => { const s = r * (WIDE.has(n.name) ? 1.5 : 1.0); return <image href={n.img} x={-s / 2} y={-s / 2} width={s} height={s} preserveAspectRatio="xMidYMid meet" /> })()
                      : <text className="gv-ini small" dy="0.35em">{n.ini}</text>}
                  </>}
                  {(n.type === 'org' || n.type === 'side') && <>
                    <circle r={r} className="gv-org-bg" />
                    <path className="gv-org-ico" transform="translate(-9 -9) scale(0.75)" d={n.type === 'side'
                      ? 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z'
                      : 'M3 8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 13h18'} />
                  </>}
                  {n.type === 'tag' && <circle r={r} className="gv-tag-dot" />}
                  <text className={'gv-label gv-l-' + n.type} y={r + 15}>{n.name}</text>
                </g>
              )
            })}
          </g>
        </g>
      </svg>

      <div className="gv-head">
        <div>
          <div className="gv-title">Knowledge graph</div>
          <div className="gv-sub">How my projects, tools and employers connect. Click a project to open it, or anything else to see where it shows up.</div>
          <div className="gv-chips" role="group" aria-label="Show in the graph">
            {ROWS.map(([k, label]) => (
              <button key={k} className={'gv-chip' + (show[k] ? ' on' : '')} aria-pressed={show[k]} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>{label}</button>
            ))}
          </div>
        </div>
        <button className="gv-close" onClick={onClose} aria-label="Back to the normal view" title="Back to the normal view">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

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
