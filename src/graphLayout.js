// The knowledge graph's force layout, kept apart from React so it can be tested on its own.
// A node: { id, type, name }. A link: { s, t, kind }. Positions live in P[id] = { x, y, vx, vy, fixed }.

export const LAYOUTS = {
  // The first version (Dec 21).
  v1: {
    R: { project: 30, org: 22, side: 22, tool: 15, tag: 9 },
    LEN: { project_tool: 110, project_org: 150, project_side: 140, project_tag: 90 },
    CHARGE: { project: 9, org: 2, side: 2, tool: 1, tag: 0.8 },
    REPEL: 1500,
    SPREAD: 300,
    boxes: false,
  },
  // More room (Dec 22): longer links, stronger push, and no two nodes or labels may overlap.
  v2: {
    R: { project: 30, org: 22, side: 22, tool: 15, tag: 9 },
    LEN: { project_tool: 95, project_org: 140, project_side: 130, project_tag: 80 },
    CHARGE: { project: 9, org: 3, side: 3, tool: 1.4, tag: 1 },
    REPEL: 1100,
    SPREAD: 300,
    boxes: true,
  },
}

// Where each workplace sits, so its projects gather around it (x is stretched to the screen's shape).
export const ANCHOR = { 'org:egsb': [-1, 0.05], side: [1, -0.05], 'org:gentech': [0.05, -0.85], 'org:innov8tif': [-0.05, 0.85] }

// Rough width of a node's label in layout pixels, from its font size and weight.
const PER_CHAR = { project: 8.1, org: 7.5, side: 7.5, tool: 6.3, tag: 6.3 }
export const labelWidth = (n) => (n.name || '').length * PER_CHAR[n.type]

// The space a node and the label under it take up: half its width, and how far it reaches up and down.
// Tool and tag names only show on hover or zoom, so those take just their circle.
function size(n, cfg) {
  if (n._hw === undefined) {
    const r = cfg.R[n.type]
    const named = n.type === 'project' || n.type === 'org' || n.type === 'side'
    n._hw = Math.max(r, named ? labelWidth(n) / 2 : 0) + 6; n._up = r + 6; n._dn = r + (named ? 22 : 6)
  }
  return n
}
function box(n, p, cfg) { size(n, cfg); return { l: p.x - n._hw, r: p.x + n._hw, t: p.y - n._up, b: p.y + n._dn } }

export function shape(S) {
  if (S.ax) return
  const wide = Math.max(0.6, Math.min(2.4, (S.w || 800) / Math.max(1, (S.h || 560) - (S.top || 150))))
  S.ax = 1 / wide; S.ay = wide; S.sx = Math.max(1, Math.min(1.8, wide * 0.8)); S.sx2 = Math.max(1, Math.min(2.1, wide * 0.9)); S.sy = Math.min(1, 1.1 / wide)
}

export function tick(N, links, P, S, cfg) {
  shape(S)
  const a = S.alpha
  const { R, LEN, CHARGE, REPEL, SPREAD } = cfg
  for (let i = 0; i < N.length; i++) {
    const p = P[N[i].id]
    for (let j = i + 1; j < N.length; j++) {
      const q = P[N[j].id]
      let dx = q.x - p.x; let dy = q.y - p.y; let d2 = dx * dx + dy * dy
      if (d2 < 1) { dx = S.home ? hash(N[i].id) : Math.random() - 0.5; dy = S.home ? hash(N[j].id) : Math.random() - 0.5; d2 = 1 }
      const d = Math.sqrt(d2)
      const f = (REPEL * a * (CHARGE[N[i].type] + CHARGE[N[j].type])) / 2 / d2
      p.vx -= (dx / d) * f; p.vy -= (dy / d) * f; q.vx += (dx / d) * f; q.vy += (dy / d) * f
      const pi = N[i].type === 'project'; const pj = N[j].type === 'project'
      if (cfg.boxes) {
        // Push apart any two nodes whose circle-and-label boxes overlap, along the shorter way out.
        const A = size(N[i], cfg); const B = size(N[j], cfg)
        const ox = Math.min(p.x + A._hw, q.x + B._hw) - Math.max(p.x - A._hw, q.x - B._hw)
        const oy = Math.min(p.y + A._dn, q.y + B._dn) - Math.max(p.y - A._up, q.y - B._up)
        if (ox > 0 && oy > 0) {
          if (ox < oy) { const s = dx >= 0 ? 1 : -1; const m = ox * 0.5; if (!p.fixed) p.x -= s * m; if (!q.fixed) q.x += s * m }
          else { const s = dy >= 0 ? 1 : -1; const m = oy * 0.5; if (!p.fixed) p.y -= s * m; if (!q.fixed) q.y += s * m }
        }
        continue
      }
      const min = R[N[i].type] + R[N[j].type] + (pi && pj ? 30 : pi || pj ? 22 : 10)
      if (d < min) { const push = ((min - d) / d) * 0.5; p.x -= dx * push; p.y -= dy * push; q.x += dx * push; q.y += dy * push }
      if (pi !== pj) { // the label hangs under a project: push the other node out of it
        const ly = pi ? dy : -dy
        if (ly > 24 && ly < 62 && Math.abs(dx) < 70) { const sx = (pi ? dx : -dx) >= 0 ? 1 : -1; const push = (70 - Math.abs(dx)) * 0.12; if (pi) { q.x += sx * push } else { p.x += sx * push } }
      }
      if (pi && pj && Math.abs(dx) < 150 && Math.abs(dy) < 44) { const sy = dy >= 0 ? 1 : -1; const push = (44 - Math.abs(dy)) * 0.25; p.y -= sy * push; q.y += sy * push }
    }
  }
  for (const l of links) {
    const p = P[l.s]; const q = P[l.t]
    const dx = q.x - p.x; const dy = q.y - p.y; const d = Math.sqrt(dx * dx + dy * dy) || 1
    const f = ((d - LEN[l.kind]) / d) * 0.08 * a
    p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f
  }
  for (const n of N) {
    const p = P[n.id]
    const an = ANCHOR[n.id]
    const hm = S.home && S.home[n.id]
    if (hm) { p.vx += (hm.x - p.x) * S.pull * a * 4; p.vy += (hm.y - p.y) * S.pull * a * 4 }
    else if (an) { p.vx += (an[0] * SPREAD * (cfg.boxes ? S.sx2 : S.sx) - p.x) * 0.12 * a; p.vy += (an[1] * SPREAD * (cfg.boxes ? S.sy : 1) - p.y) * 0.12 * a }
    else { const pull = n.type === 'project' ? 0.012 : 0.004; p.vx -= p.x * pull * a * S.ax; p.vy -= p.y * pull * a * S.ay }
    if (p.fixed) { p.vx = 0; p.vy = 0; continue }
    p.vx *= 0.6; p.vy *= 0.6; p.x += p.vx; p.y += p.vy
  }
  S.alpha = Math.max(0, a * 0.985)
}

// Count overlapping circle-and-label boxes, for tests.
export function overlaps(N, P, cfg) {
  let n = 0
  for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
    const A = box(N[i], P[N[i].id], cfg); const B = box(N[j], P[N[j].id], cfg)
    if (Math.min(A.r, B.r) - Math.max(A.l, B.l) > 2 && Math.min(A.b, B.b) - Math.max(A.t, B.t) > 2) n++
  }
  return n
}

// Columns layout (preview, Dec 22): the same shape on every load. Where it was built on the left, projects in the
// middle (two staggered rows so their names never touch), tags next, tools on the right ordered by the projects they serve.
const ORG_ORDER = ['org:egsb', 'org:gentech', 'org:innov8tif', 'side']
export function columns(N, links) {
  const P = {}
  const byId = Object.fromEntries(N.map((n) => [n.id, n]))
  const home = {}
  for (const l of links) if (l.kind === 'project_org' || l.kind === 'project_side') home[l.s] = l.t
  const projects = N.filter((n) => n.type === 'project')
  const rank = (id) => { const i = ORG_ORDER.indexOf(home[id]); return i < 0 ? ORG_ORDER.length : i }
  projects.sort((a, b) => rank(a.id) - rank(b.id) || projects.indexOf(a) - projects.indexOf(b))
  const DY = 56; const rows = projects.length; const H = (rows - 1) * DY
  projects.forEach((n, i) => { P[n.id] = { x: i % 2 ? 450 : 230, y: i * DY, vx: 0, vy: 0 } })
  const bary = (id, kind) => { const ys = links.filter((l) => l.t === id && P[l.s]).map((l) => P[l.s].y); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : H / 2 }
  // Where it was built: beside its own projects, kept apart from each other.
  const orgs = N.filter((n) => n.type === 'org' || n.type === 'side').map((n) => ({ n, y: bary(n.id) })).sort((a, b) => a.y - b.y)
  for (let i = 1; i < orgs.length; i++) orgs[i].y = Math.max(orgs[i].y, orgs[i - 1].y + 90)
  const shift = orgs.length ? Math.max(0, orgs[orgs.length - 1].y - H) / 2 : 0
  for (const o of orgs) P[o.n.id] = { x: 0, y: o.y - shift, vx: 0, vy: 0 }
  // Tags, then tools: ordered top to bottom by the projects they link to, so most lines run across, not up and down.
  const tags = N.filter((n) => n.type === 'tag').map((n) => ({ n, y: bary(n.id) })).sort((a, b) => a.y - b.y)
  const tagX = 640
  tags.forEach((t, i) => { P[t.n.id] = { x: tagX, y: tags.length > 1 ? (i * H) / (tags.length - 1) : H / 2, vx: 0, vy: 0 } })
  const tools = N.filter((n) => n.type === 'tool').map((n) => ({ n, y: bary(n.id) })).sort((a, b) => a.y - b.y)
  const per = Math.max(1, Math.ceil(tools.length / rows))
  const x0 = tags.length ? 780 : 640
  tools.forEach((t, i) => {
    const r = Math.floor(i / per); const c = i % per
    const inRow = Math.min(per, tools.length - r * per)
    P[t.n.id] = { x: x0 + c * 62 + (r % 2 ? 31 : 0) * (inRow > 1 ? 1 : 0), y: r * DY, vx: 0, vy: 0 }
  })
  for (const id in P) if (!byId[id]) delete P[id]
  return P
}

// Loose layouts (preview, Dec 22): each kind of node has a home spot, the physics runs around it, and the start is the
// same on every load, so the shape stays recognisable but nodes still settle, react to a drag and spring back.
// LOOSE_PULL is the one setting: how hard a node is pulled to its home (0 = free physics, 0.2 = nearly fixed).
export const LOOSE_PULL = 0.08
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return ((h >>> 0) % 1000) / 1000 - 0.5 }
const circMean = (as) => Math.atan2(as.reduce((t, a) => t + Math.sin(a), 0), as.reduce((t, a) => t + Math.cos(a), 0))

// Home spots. cols: where it was built on the left, projects in the middle, tags then tools on the right, with a little
// jitter so they read as soft clusters. rings: projects in the centre, workplaces close around them, tags and tools outside.
export function homes(N, links, mode) {
  if (mode === 'cols') {
    // Workplaces and projects keep the columns preview's spots; tags and tools sit level with the projects they serve,
    // in a loose band, so their lines run across instead of up and down.
    const C = columns(N, links); const H = {}
    const bary = (id) => { const ys = links.filter((l) => l.t === id && C[l.s]).map((l) => C[l.s].y); return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 0 }
    const tags = N.some((n) => n.type === 'tag')
    for (const n of N) {
      const c = C[n.id]
      if (n.type === 'tool') H[n.id] = { x: (tags ? 760 : 640) + (hash(n.id) + 0.5) * 160, y: bary(n.id) + hash(n.id + '~') * 40 }
      else if (n.type === 'tag') H[n.id] = { x: 620 + hash(n.id) * 40, y: bary(n.id) }
      else H[n.id] = { x: c.x + hash(n.id) * 14, y: c.y + hash(n.id + '~') * 14 }
    }
    return H
  }
  const home = {}
  for (const l of links) if (l.kind === 'project_org' || l.kind === 'project_side') home[l.s] = l.t
  const projects = N.filter((n) => n.type === 'project')
  const rank = (id) => { const i = ORG_ORDER.indexOf(home[id]); return i < 0 ? ORG_ORDER.length : i }
  projects.sort((a, b) => rank(a.id) - rank(b.id) || projects.indexOf(a) - projects.indexOf(b))
  const ang = {}
  projects.forEach((n, i) => { ang[n.id] = (i / projects.length) * Math.PI * 2 - Math.PI / 2 })
  const H = {}
  const R1 = 200; const ellipse = 1.9 // wider than tall, like the panel
  const at = (a, r) => ({ x: Math.cos(a) * r * ellipse, y: Math.sin(a) * r })
  for (const n of projects) H[n.id] = at(ang[n.id], R1)
  const meanOf = (id) => { const as = links.filter((l) => l.t === id && ang[l.s] !== undefined).map((l) => ang[l.s]); return as.length ? circMean(as) : 0 }
  for (const n of N) if (n.type === 'org' || n.type === 'side') H[n.id] = at(meanOf(n.id), R1 + 95)
  // Tags, then tools, each on its own ring, in the order of the projects they serve, evenly spaced so none stack.
  const ring = (type, r) => {
    const list = N.filter((n) => n.type === type).map((n) => ({ n, a: meanOf(n.id) })).sort((x, y) => x.a - y.a)
    if (!list.length) return
    const off = list[0].a
    list.forEach((t, i) => { H[t.n.id] = at(off + (i / list.length) * Math.PI * 2, r + (type === 'tool' && i % 2 ? 34 : 0)) })
  }
  const tags = N.some((n) => n.type === 'tag')
  if (tags) ring('tag', R1 + 175)
  ring('tool', R1 + (tags ? 265 : 185))
  return H
}

// Settle a loose layout to rest from its homes: no randomness, so every load ends in the same shape.
export function settle(N, links, H, cfg, pull = LOOSE_PULL, steps = 420) {
  const P = {}
  for (const n of N) P[n.id] = { x: H[n.id].x, y: H[n.id].y, vx: 0, vy: 0 }
  const S = { alpha: 1, home: H, pull, ax: 1, ay: 1, sx: 1, sx2: 1, sy: 1 }
  for (let i = 0; i < steps; i++) { tick(N, links, P, S, cfg); S.alpha = Math.max(S.alpha, 0.06) }
  // A last few quiet steps to push apart any names that still touch.
  for (let i = 0; i < 80; i++) { S.alpha = 0.004; tick(N, links, P, S, cfg) }
  for (const k in P) { P[k].vx = 0; P[k].vy = 0 }
  return P
}
