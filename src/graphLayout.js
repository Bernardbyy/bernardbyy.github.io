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
      if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1 }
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
    if (an) { p.vx += (an[0] * SPREAD * (cfg.boxes ? S.sx2 : S.sx) - p.x) * 0.12 * a; p.vy += (an[1] * SPREAD * (cfg.boxes ? S.sy : 1) - p.y) * 0.12 * a }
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
