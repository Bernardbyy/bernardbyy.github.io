import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { CHAT_FALLBACK, matchRules } from './data/chatRules.js'
import { askOnto, toolUse, orgInfo } from './askOnto.js'
import ONTO from './data/ontology.json'
import GraphView, { warmGraph } from './GraphView.jsx'
import { trackOrigins, recentOrigin, keyOf, findByKey, flipFrom, growFrom, pageTransition, rubberBand, reduced, slidePanel, foldHeight, zf, morphZoom } from './motion.js'
import headshot from './assets/site/headshot.jpg'
import banner from './assets/site/banner-kinabalu-peak-wide.jpg'
import bannerFull from './assets/site/kinabalu-full.jpg'
import trailFull from './assets/site/trail-full.jpg'
import {
  CATS, PROJECTS, FEATURED, TOOLKIT, EXPERIENCE, EDUCATION,
  EMAIL, GITHUB, LINKEDIN, RESUME_FILE, stackTool,
} from './data/content.js'

// The joke in the header's verified badge: "Verified ..."
const VERIFIED = 'Verified' // badge text beside the seal; empty hides the badge and shows the Profile label

// Turns a CSS string into a React style object, so styles read like CSS.
const cache = new Map()
function S(css) {
  if (cache.has(css)) return cache.get(css)
  const out = {}
  css.split(';').forEach((decl) => {
    const i = decl.indexOf(':')
    if (i < 0) return
    const k = decl.slice(0, i).trim()
    const v = decl.slice(i + 1).trim()
    if (!k) return
    out[k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v
  })
  cache.set(css, out)
  return out
}

const byId = (id) => PROJECTS.find((p) => p.id === id)
const ids = PROJECTS.map((p) => p.id)
const coverOf = (p) => (p.shots ? p.shots[0].src : p.img || p.cover || '')
// An illustration made for a private project (no real screens): shown full-bleed, not framed like a screenshot.
const isArt = (p) => !p.shots && !p.img && !!p.cover
const FULL = 'position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block'
const H2 = "font-family: 'Space Grotesk', sans-serif; font-size: 24px; line-height: 32px; margin: 0"

// Left sidebar: the sections it jumps to, the projects under "Recently played", and what he's building now.
const ICON = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  projects: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 16v-3M12 16v-5M16 16v-2',
  toolkit: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  experience: 'M3 8a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 13h18',
  education: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  github: 'M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.5 2.5 5.5 2.8 5.5 2.8a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.2c0 4.6 2.8 5.6 5.5 6a3 3 0 0 0-.8 2.3V21',
  linkedin: 'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7',
  whatsapp: 'M3.5 20.5l1.3-4a8.5 8.5 0 1 1 3.2 3zM9 8.2c-.4 3.2 3.4 7 6.6 6.6l.9-1.6-2.1-1-1 .9c-1.2-.5-2.3-1.6-2.8-2.8l.9-1-1-2.1z',
  mail: 'M3 6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 7l9 6 9-6',
  resume: 'M6 3h8l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v4h4M8 12h8M8 16h8M8 8h3',
}
const Icon = ({ d, size = 22, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}><path d={d} /></svg>
)
// Say hello and Get in touch open a WhatsApp chat.
const WHATSAPP = 'https://wa.me/60183759772'
const SECTIONS = [
  ['home', 'Home'], ['projects', 'Projects'], ['experience', 'Experience'], ['education', 'Education'], ['toolkit', 'Toolkit'],
]
const RECENT = ['boondly', 'meetingai', 'docsanitizer', 'reporting', 'helpdesk']
const BUILDING = 'AI Solutions @ E-Genting Sdn. Bhd.'
const SIDELINK = 'display: flex; align-items: center; gap: 14px; min-height: 40px; padding: 0 12px; border-radius: 6px; color: #C9CACE; font-size: 15px; font-weight: 500; text-decoration: none; border: 0; background: transparent; width: 100%; text-align: left'
// One fixed size for every card in a row, so a long name or a missing picture can't change it.
// Comet beam round the folded chat rail: a bright head and a tail that fades out, about 30% of the edge long.
const BEAM_SEG = 1.5
const BEAM_LAP = 10
const BEAM = Array.from({ length: 20 }, (_, i) => ({ o: i * BEAM_SEG, a: +Math.pow(1 - i / 20, 1.7).toFixed(3) }))

const CARD = 'flex: 0 0 196px; width: 196px; min-width: 196px; max-width: 196px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: flex-start; align-self: flex-start; padding: 12px; border: 0; border-radius: 8px; background: transparent; color: #F3F3F1; text-align: left'
const GRIDCARD = 'min-width: 0; box-sizing: border-box; display: flex; flex-direction: column; justify-content: flex-start; padding: 12px; border: 0; border-radius: 8px; background: transparent; color: #F3F3F1; text-align: left'
const ICONBTN = 'width: 32px; height: 32px; border-radius: 16px; border: 0; background: transparent; display: flex; align-items: center; justify-content: center'
const resumeHref = RESUME_FILE ? import.meta.env.BASE_URL + RESUME_FILE : ''

// ---- Address bar: #/ home, #/all, #/all/agents, #/search/<words>, #/p/<id> ----
// Knowledge graph view and its switch.
// On for everyone since Dec 22 with the grid and network icons; ?graph-preview=2 or =3 still shows the other icons.
const GRAPH_PREVIEW = (() => { try { const m = window.location.search.match(/[?&]graph-preview=(\d)/); return m ? (+m[1] || 1) : 1 } catch { return 1 } })()
// Graph v2 went live Dec 22 (his word). Ask my AI from the ontology stays on ?ask-v2 until he says.
const GRAPH_V2 = true
const ASK_V2 = true // live Dec 22 (his word)
// The smoother preview: animations that only move or fade, never repaint (see index.css .smooth).
if (GRAPH_V2) document.documentElement.classList.add('smooth')
const SWITCH_ICONS = {
  1: { // grid of cards / network hub
    l: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    r: 'M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM7 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM21 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM7 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM21 19a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM6.5 6.5l3.7 3.7M17.5 6.5l-3.7 3.7M6.5 17.5l3.7-3.7M17.5 17.5l-3.7-3.7',
  },
  2: { // stacked cards / three linked nodes
    l: 'M4 5h16v5H4zM4 14h16v5H4z',
    r: 'M20.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20.5 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM8.2 10.8l7.6-4.6M8.2 13.2l7.6 4.6',
  },
  4: { // grid of cards / a hub ring with three linked dots (his pick, Dec 22)
    l: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    r: 'M5.93 6.94l1.28 4.25M12.81 16.79l4.25 1.28M11.68 12.32l5.76-5.76M7 5.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM20 5.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM20 18.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM13 15.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z',
  },
  3: { // vinyl record / star constellation
    l: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM12 17a5 5 0 0 1-5-5',
    r: 'M4 18l5-9 6 5 5-9M5.6 18a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0zM10.6 9a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0zM16.6 14a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0zM21.6 5a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0z',
  },
}
// The grid view and the graph view each draw their own switch, so a new one mounts on every toggle.
// It starts on the side the last switch showed and then slides over, so the knob always travels.
let lastSwitch = null
function ViewSwitch({ on, onToggle, small }) {
  const v = GRAPH_V2 ? 4 : GRAPH_PREVIEW
  const ic = SWITCH_ICONS[v] || SWITCH_ICONS[1]
  const sz = small ? 15 : 17
  const [shown, setShown] = useState(() => (lastSwitch === null || reduced() ? on : lastSwitch))
  useEffect(() => {
    lastSwitch = on
    if (shown === on) return
    let r2 = 0
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setShown(on)) })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on])
  return (
    <button type="button" role="switch" aria-checked={on} aria-label="Knowledge graph view" title={on ? 'Back to the normal view' : 'Switch to the knowledge graph'}
      className={'vswitch' + (shown ? ' on' : '') + (small ? ' sm' : '') + (v >= 3 ? ' still' : '')} onClick={onToggle}>
      <span className="vswitch-knob" aria-hidden="true" />
      <span className="vswitch-ico l" aria-hidden="true"><svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={ic.l} /></svg></span>
      <span className="vswitch-ico r" aria-hidden="true"><svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={ic.r} /></svg></span>
    </button>
  )
}

function parseHash(hash) {
  const parts = (hash || '').replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x) } catch { return x } })
  if (parts[0] === 'p' && byId(parts[1])) return { view: 'detail', cur: parts[1], cat: '', q: '' }
  if (parts[0] === 'all') return { view: 'all', cat: CATS[parts[1]] ? parts[1] : '', q: '' }
  if (parts[0] === 'tools' && TOOLKIT.some((g) => g.key === parts[1])) return { view: 'tools', cat: parts[1], q: '' }
  if (parts[0] === 'search') return { view: 'all', cat: '', q: parts.slice(1).join('/') }
  if (parts[0] === 'browse') return { view: 'browse', cat: '', q: '' }
  if (parts[0] === 'graph' && GRAPH_PREVIEW) return { view: 'graph', cat: '', q: '' }
  return { view: 'home', cat: '', q: '' }
}
function toHash(n) {
  if (n.view === 'detail') return '#/p/' + n.cur
  if (n.view === 'browse') return '#/browse'
  if (n.view === 'graph') return '#/graph'
  if (n.view === 'all' && n.q) return '#/search/' + encodeURIComponent(n.q)
  if (n.view === 'tools') return '#/tools/' + n.cat
  if (n.view === 'all') return '#/all' + (n.cat ? '/' + n.cat : '')
  return '#/'
}
const fmt = (t) => {
  if (!isFinite(t)) return '0:00'
  const s = Math.floor(t)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}

function Chip({ sel, onClick, children }) {
  return (
    <button className="glow" onClick={onClick} style={S('min-height: 32px; padding: 0 12px; border-radius: 16px; font-size: 14px; font-weight: 500; border: 0; background: ' + (sel ? '#F3F3F1' : '#24252A') + '; color: ' + (sel ? '#08090B' : '#F3F3F1'))}>
      {children}
    </button>
  )
}

// A landscape screenshot on a square cover: the whole screen sits in the middle, framed like a window,
// over a soft blurred copy of itself, so nothing gets cut off.
function ScreenArt({ src, pad = '9%', radius = 6 }) {
  return (
    <>
      <img src={src} alt="" aria-hidden="true" loading="lazy" style={S('position: absolute; inset: -12%; width: 124%; height: 124%; object-fit: cover; filter: blur(18px) saturate(1.3) brightness(0.55); display: block')} />
      <span aria-hidden="true" style={S('position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0) 40%, rgba(0,0,0,0.35))')} />
      <span style={S('position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: ' + pad)}>
        <img src={src} alt="" loading="lazy" style={S('max-width: 100%; max-height: 100%; object-fit: contain; border-radius: ' + radius + 'px; box-shadow: 0 10px 28px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08); display: block')} />
      </span>
    </>
  )
}

function Cover({ p, size, font }) {
  const img = coverOf(p)
  return (
    <span style={S('flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; overflow: hidden; width: ' + size + 'px; height: ' + size + 'px; border-radius: ' + (size > 100 ? 8 : 4) + 'px; background: ' + CATS[p.cat].color + "; color: #FFFFFF; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: " + font + 'px' + (size > 100 ? '; box-shadow: 0 4px 60px #00000080' : ''))}>
      {img
        ? <span style={S('position: relative; display: block; width: 100%; height: 100%; overflow: hidden')}>{isArt(p) ? <img src={img} alt="" style={S(FULL)} /> : <ScreenArt src={img} pad={size > 100 ? '8%' : '7%'} radius={size > 200 ? 8 : size > 100 ? 6 : 2} />}</span>
        : <span>{p.ini}</span>}
    </span>
  )
}

// A card row that a mouse can drag, with round arrows over its edges (shown on hover) to step through the cards.
// A home row on a laptop or desktop shows exactly as many cards as fit across the panel, at the visitor's
// screen width and zoom, like Spotify's rows; the rest are one click away under Show all. On phones the row
// stays a swipeable strip with every card.
function useNarrow() {
  const q = '(max-width: 760px)'
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setNarrow(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return narrow
}
function FitRow({ items, render, phoneItems, min = 196 }) {
  const narrow = useNarrow()
  const box = useRef(null)
  const [n, setN] = useState(0)
  useEffect(() => {
    const el = box.current
    if (!el || narrow) return undefined
    const measure = () => {
      const w = el.getBoundingClientRect().width / zf()
      setN(Math.max(1, Math.floor((w + 0.5) / min)))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [narrow, min])
  if (narrow) return <Scroller className="scrollx">{(phoneItems || items).map((x) => render(x, false))}</Scroller>
  return (
    <div ref={box} className="fitrow" style={{ gridTemplateColumns: 'repeat(' + (n || 1) + ', minmax(0, 1fr))' }}>
      {n ? items.slice(0, n).map((x) => render(x, true)) : null}
    </div>
  )
}
function Scroller({ className, children }) {
  const row = useRef(null)
  const [can, setCan] = useState({ l: false, r: false })
  const [top, setTop] = useState(null)
  useEffect(() => {
    const el = row.current
    if (!el) return
    const check = () => setCan((c) => {
      const l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      return c.l === l && c.r === r ? c : { l, r }
    })
    check()
    el.addEventListener('scroll', check, { passive: true })
    const ro = new ResizeObserver(check)
    ro.observe(el)
    // Mouse drag: hold and pull the row sideways, then it glides on and settles on a card.
    let st = null, moved = false
    const down = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      st = { x: e.clientX, sl: el.scrollLeft, lx: e.clientX, lt: e.timeStamp, v: 0 }
      moved = false
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
    }
    const move = (e) => {
      if (!st) return
      const dx = (e.clientX - st.x) / zf()
      if (!moved && Math.abs(dx) < 5) return
      if (!moved) { moved = true; el.classList.add('dragging') }
      el.scrollLeft = st.sl - dx
      const dt = e.timeStamp - st.lt
      if (dt > 0) st.v = 0.7 * (((e.clientX - st.lx) / zf()) / dt) + 0.3 * st.v
      st.lx = e.clientX; st.lt = e.timeStamp
      e.preventDefault()
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (st && moved) {
        const goal = el.scrollLeft - Math.max(-3, Math.min(3, st.v)) * 220
        el.classList.remove('dragging')
        el.scrollTo({ left: goal, behavior: reduced() ? 'auto' : 'smooth' })
      }
      st = null
    }
    // A drag is not a click on the card it started on.
    const click = (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false } }
    const nodrag = (e) => e.preventDefault()
    el.addEventListener('pointerdown', down)
    el.addEventListener('click', click, true)
    el.addEventListener('dragstart', nodrag)
    return () => {
      ro.disconnect()
      el.removeEventListener('scroll', check)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('click', click, true)
      el.removeEventListener('dragstart', nodrag)
      up()
    }
  }, [])
  // The arrows sit level with the middle of the first card's picture, like Spotify's.
  const place = () => {
    const el = row.current
    const art = el && el.firstElementChild && el.firstElementChild.firstElementChild
    if (!art) return
    const t = (art.getBoundingClientRect().top + art.getBoundingClientRect().height / 2 - el.parentElement.getBoundingClientRect().top) / zf()
    if (Number.isFinite(t)) setTop(t)
  }
  const step = (dir) => {
    const el = row.current
    if (!el) return
    const kids = el.children
    const stride = kids.length > 1 ? kids[1].offsetLeft - kids[0].offsetLeft : el.clientWidth
    const fit = Math.max(1, Math.floor(el.clientWidth / stride) - (Math.floor(el.clientWidth / stride) > 2 ? 1 : 0))
    el.scrollBy({ left: dir * fit * stride, behavior: reduced() ? 'auto' : 'smooth' })
  }
  const style = top == null ? undefined : { top: top + 'px' }
  return (
    <div className="carousel" onMouseEnter={place}>
      <div ref={row} className={className}>{children}</div>
      {can.l && <button type="button" className="car-arrow l" style={style} aria-label="Scroll back" onClick={() => step(-1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>}
      {can.r && <button type="button" className="car-arrow r" style={style} aria-label="Scroll forward" onClick={() => step(1)}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>}
    </div>
  )
}

function ProjectCard({ p, grid, onOpen }) {
  const img = coverOf(p)
  return (
    <button onClick={onOpen} className="card glow" style={S(grid ? GRIDCARD : CARD)}>
      <span style={S('position: relative; display: block; flex: 0 0 auto; width: 100%; aspect-ratio: 1 / 1; border-radius: 8px; overflow: hidden; background: ' + CATS[p.cat].color)}>
        {img && (isArt(p) ? <img src={img} alt="" loading="lazy" style={S(FULL)} /> : <ScreenArt src={img} />)}
        <span style={S('position: absolute; top: 10px; right: 10px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #FFFFFF; background: #0008; border-radius: 6px; padding: 3px 7px')}>{p.pub ? 'PUBLIC' : 'PRIVATE'}</span>
        <span className="playbtn" aria-hidden="true"><PlayIcon size={22} /></span>
        {!img && <span className="wrapname" style={S("position: absolute; left: 12px; right: 12px; bottom: 10px; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: " + (grid ? 22 : 24) + 'px; line-height: 1.05; color: #FFFFFF')}>{p.title}</span>}
      </span>
      <span className="wrapname" style={S('display: block; font-size: 16px; font-weight: 500; margin-top: 8px; line-height: 1.3')}>{p.title}</span>
      <span className="one" style={S('display: block; font-size: 14px; color: #A9AAAF; margin-top: 4px; line-height: 1.4')}>{(p.pub ? 'Public · ' : 'Private · ') + CATS[p.cat].name}</span>
      {p.tags && <span className="tagrow" aria-label={'Tags: ' + p.tags.join(', ')}>{p.tags.map((x) => <span key={x} className="tag">{x}</span>)}</span>}
    </button>
  )
}

// Grouped search over the ontology (src/data/ontology.json, public part only).
// Live for everyone since Dec 22 (his word). Set false to fall back to the old projects-only search.
const SEARCH_V2 = true
const OE = Object.fromEntries(ONTO.entities.map((e) => [e.id, e]))
const OUT = {}
const OIN = {}
for (const l of ONTO.links) { (OUT[l.from] = OUT[l.from] || []).push(l); (OIN[l.to] = OIN[l.to] || []).push(l) }
const outs = (id, rel) => (OUT[id] || []).filter((l) => !rel || l.rel === rel).map((l) => l.to)
const ins = (id, rel) => (OIN[id] || []).filter((l) => !rel || l.rel === rel).map((l) => l.from)
const otext = (e) => {
  const bits = [e.name, ...(e.aka || [])]
  if (e.type === 'Project') bits.push(e.summary || '', e.vis === 'public' ? 'public' : 'private')
  if (e.type === 'Role') bits.push(...outs(e.id, 'at').map((o) => OE[o].name))
  if (e.type === 'Qualification') bits.push(e.cgpa ? 'CGPA ' + e.cgpa : '', e.when || '', ...outs(e.id, 'from').flatMap((o) => [OE[o].name, ...(OE[o].aka || [])]))
  return bits.join(' ').toLowerCase()
}
const OTEXT = Object.fromEntries(ONTO.entities.map((e) => [e.id, otext(e)]))
function ontoSearch(raw) {
  const q = raw.trim().toLowerCase()
  if (q.length < 2) return null
  const hit = ONTO.entities.filter((e) => OTEXT[e.id].includes(q))
  const projects = new Set(), orgs = new Set(), quals = new Set(), tools = new Set()
  for (const e of hit) {
    if (e.type === 'Project') projects.add(e.id)
    else if (e.type === 'Organization') { orgs.add(e.id); ins(e.id, 'built_at').forEach((x) => projects.add(x)); ins(e.id, 'from').forEach((x) => quals.add(x)) }
    else if (e.type === 'Role') { outs(e.id, 'at').forEach((x) => orgs.add(x)); ins(e.id, 'done_as').forEach((x) => projects.add(x)) }
    else if (e.type === 'Qualification') quals.add(e.id)
    else if (e.type === 'Tool') { tools.add(e.id); ins(e.id, 'uses').forEach((x) => projects.add(x)) }
    else if (e.type === 'ToolGroup') ins(e.id, 'in_group').forEach((x) => tools.add(x))
    else ins(e.id).forEach((x) => { if (OE[x] && OE[x].type === 'Project') projects.add(x) })
  }
  const orgHit = orgs.size + quals.size > 0
  const toolHit = tools.size > 0
  for (const p of projects) {
    if (!orgHit) outs(p, 'built_at').forEach((x) => orgs.add(x))
    if (!toolHit) outs(p, 'uses').forEach((x) => tools.add(x))
  }
  // Related: other projects ranked by how many things they share with the ones found.
  const near = new Map()
  for (const p of projects) for (const n of outs(p)) near.set(n, (near.get(n) || 0) + 1)
  const related = ONTO.entities.filter((e) => e.type === 'Project' && !projects.has(e.id))
    .map((e) => ({ id: e.id, score: outs(e.id).filter((n) => n !== 'side' && near.has(n)).length }))
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 6).map((x) => x.id)
  const strip = (id) => id.slice(id.indexOf(':') + 1)
  return {
    projects: [...projects].map(strip),
    orgs: [...orgs].filter((id) => OE[id].kind === 'employer').map((id) => ({ id, org: OE[id], role: ins(id, 'at').map((r) => OE[r])[0] })),
    quals: [...quals].map((id) => ({ q: OE[id], school: OE[outs(id, 'from')[0]] })),
    tools: [...tools].map((id) => OE[id].name),
    related: related.map(strip),
  }
}

// A tool in the toolkit rows: a round logo, its name, and a small grey label.
function ToolCard({ x, grid, onFind }) {
  const uses = x.find ? PROJECTS.filter((p) => p.stack.join(' ').toLowerCase().includes(x.find.toLowerCase())).length : 0
  const inner = (
    <>
      <span className="disc" style={{ '--bg': x.bg }}>{x.icon ? <img src={x.icon} alt="" loading="lazy" className={x.wide ? 'wide' : undefined} /> : <span className="disc-ini">{x.ini}</span>}</span>
      <span className="one" style={S('display: block; font-size: 16px; font-weight: 500; margin-top: 8px')}>{x.name}</span>
      <span className="one" style={S('display: block; font-size: 14px; color: #A9AAAF; margin-top: 4px')}>{x.kind}</span>
    </>
  )
  const style = S(grid ? GRIDCARD : CARD)
  return uses
    ? <button onClick={() => onFind(x.find)} className="card glow tool" style={style} title={'See the ' + (uses === 1 ? 'project' : uses + ' projects') + ' that use ' + x.name}>{inner}</button>
    : <div className="card glow tool" style={style}>{inner}</div>
}

// "How it works": numbered steps, each with its screenshot under it (his Dec 14 popup idea, moved onto the project page).
function HowItWorks({ steps, shots, cur, onZoom }) {
  const refs = useRef([])
  useEffect(() => {
    const i = steps.findIndex((x) => x[0] === cur)
    const el = refs.current[i]
    if (i >= 0 && el) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
  }, [cur, steps])
  return (
    <section className="hiw" aria-labelledby="hiw-h">
      <h2 id="hiw-h">How it works</h2>
      <ol>
        {steps.map(([k, text], i) => {
          const x = shots[k]
          return (
            <li key={k} ref={(el) => { refs.current[i] = el }} className={cur === k ? 'on' : ''}>
              <div className="hiw-row"><span className="hiw-n" aria-hidden="true">{i + 1}</span><p>{text}</p></div>
              <button className="glowi hiw-shot" onClick={() => onZoom(x.src, x.alt, 'Enlarged screenshot')} aria-label={'Enlarge the screenshot for step ' + (i + 1) + ': ' + x.label} title="See it larger">
                <img src={x.src} alt={x.alt} loading="lazy" />
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

// Spotify-style top-left menu: three dots that open the site's sections. Esc, arrows and outside clicks work like a menu.
function TopMenu({ items, className }) {
  const [open, setOpen] = useState(false)
  const btn = useRef(null)
  const menu = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const first = menu.current && menu.current.querySelector('[role=menuitem]')
    if (first) first.focus()
    const off = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [open])
  const onKey = (e) => {
    const els = [...menu.current.querySelectorAll('[role=menuitem]')]
    const i = els.indexOf(document.activeElement)
    if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); if (e.key === 'Escape') btn.current.focus() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length].focus() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length].focus() }
    else if (e.key === 'Home') { e.preventDefault(); els[0].focus() }
    else if (e.key === 'End') { e.preventDefault(); els[els.length - 1].focus() }
  }
  return (
    <div className={'topmenu ' + (className || '')}>
      <button ref={btn} className="topdots" aria-label="Menu" title="Menu" aria-haspopup="menu" aria-expanded={open} aria-controls="top-menu" onClick={() => setOpen((o) => !o)}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8" fill="currentColor" /><circle cx="12" cy="12" r="1.8" fill="currentColor" /><circle cx="19" cy="12" r="1.8" fill="currentColor" /></svg>
      </button>
      {open && (
        <div ref={menu} id="top-menu" role="menu" aria-label="Site sections" className="topmenu-list" onKeyDown={onKey}>
          {items.map(([label, fn]) => (
            <button key={label} role="menuitem" tabIndex={-1} onClick={(e) => { setOpen(false); fn(e) }}>{label}</button>
          ))}
        </div>
      )}
    </div>
  )
}

function PlayIcon({ playing, size }) {
  return playing
    ? <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="#08090B" /></svg>
    : <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="#08090B" /></svg>
}

// Preview flag for the How it works steps (Dec 22). Remove once he says go live.
// A link from the public graph to the fuller private one he opens in interviews (his idea, Dec 23). Preview only: ?full-graph.
// It goes to his own Claude page, which only he can open; the label says so, so a refused page is no surprise.
const FULL_ON = typeof location !== 'undefined' && /[?&]full-graph\b/.test(location.search)
const FULL_URL = 'https://claude.ai/artifact/Ua3nzA4NFR6TJRXj3N5nAw'
const FULL_TIP = 'Private, shown in interviews. Only Bernard can open it.'
function FullGraphLink () {
  return (
    <a className="gv-full" href={FULL_URL} target="_blank" rel="noopener noreferrer" aria-label={'Full graph. ' + FULL_TIP}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /></svg>
      <span className="gv-full-t">Full graph</span>
      <span className="gv-full-tip" aria-hidden="true">Private, shown in interviews</span>
    </a>
  )
}
const STEPS_ON = typeof location !== 'undefined' && /[?&]how-it-works\b/.test(location.search)

export default function App() {
  const [nav, setNav] = useState(() => ({ cur: 'meetingai', ...parseHash(window.location.hash), i: 0 }))
  const [maxI, setMaxI] = useState(0)
  const [zoom, setZoom] = useState(null)
  const [active, setActive] = useState('home')
  const pendingScroll = useRef('')
  const [chatOpen, setChatOpen] = useState(() => { try { return localStorage.getItem('chat') !== 'closed' } catch { return true } })
  useEffect(() => { try { localStorage.setItem('chat', chatOpen ? 'open' : 'closed') } catch { /* private mode */ } }, [chatOpen])
  const [resumeNote, setResumeNote] = useState(false)
  // In-page resume viewer: the PDF's pages as pictures, so it reads the same on phones and computers.
  const [resumeView, setResumeView] = useState(false)
  const resumeBack = useRef(null)
  const resumeFrom = useRef(null)
  const openResume = (e) => {
    if (!resumeHref) return onResume(e)
    e.preventDefault()
    resumeFrom.current = document.activeElement
    setResumeView(true)
  }
  const closeResume = () => {
    const back = resumeBack.current
    if (!back || back.dataset.closing) return
    back.dataset.closing = '1'
    back.classList.add('rv-out')
    setTimeout(() => {
      setResumeView(false)
      const f = resumeFrom.current
      if (f && f.isConnected && f.focus) f.focus({ preventScroll: true })
    }, 320)
  }
  useEffect(() => {
    if (!resumeView) return undefined
    const onKey = (e) => { if (e.key === 'Escape') closeResume() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeView])
  const [openJob, setOpenJob] = useState('')
  // A job's details on phones open and fold with the same spring as Recently played.
  const jobRefs = useRef({})
  const jobAnim = useRef('')
  const toggleJob = (org) => {
    const el = jobRefs.current[openJob]
    if (openJob === org) { foldHeight(el, { back: true }).then(() => setOpenJob('')); return }
    jobAnim.current = org
    setOpenJob(org)
  }
  useLayoutEffect(() => {
    if (jobAnim.current && jobRefs.current[jobAnim.current]) foldHeight(jobRefs.current[jobAnim.current])
    jobAnim.current = ''
  }, [openJob])
  const [shot, setShot] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState({ t: 0, d: 0 })
  const videoRef = useRef(null)
  const mainRef = useRef(null)
  const wantPlay = useRef(false)
  const navRef = useRef(nav)
  navRef.current = nav
  const restoreTop = useRef(null)

  // Remember what was clicked, so whatever opens grows out of it; elastic page edges.
  useEffect(() => {
    const a = trackOrigins()
    const b = rubberBand()
    return () => { a(); b() }
  }, [])

  // Prepare the knowledge graph in idle time once the page has loaded, so the switch opens it instantly.
  useEffect(() => {
    const t = setTimeout(warmGraph, 1200)
    return () => clearTimeout(t)
  }, [])

  // The grid/graph switch swaps the middle panel in place. It slides the way the knob moves (his call, Dec 22):
  // grid to graph moves left to right, graph to grid moves right to left.
  const isSwap = (a, b) => (a.view === 'graph') !== (b.view === 'graph') && a.view !== 'detail' && b.view !== 'detail'
  // Keep the browser's back and forward buttons in step with the site's own.
  useEffect(() => {
    window.history.replaceState({ ...nav, i: 0 }, '', toHash(nav))
    const onPop = (e) => {
      const st = e.state || { ...parseHash(window.location.hash), i: 0 }
      const cur = navRef.current
      const back = (st.i || 0) < (cur.i || 0)
      restoreTop.current = typeof st.s === 'number' ? st.s : 0
      const update = () => { setNav((n) => ({ ...n, ...st })); setPlaying(false) }
      if (isSwap(st, cur)) { pageTransition(update, {}, st.view === 'graph' ? 'right' : 'left'); return }
      const key = back ? cur.o : st.o
      if (!key) { update(); return }
      if (back) pageTransition(update, { key }, 'back')
      else { const el = findByKey(key); pageTransition(update, { rect: el ? el.getBoundingClientRect() : null }, 'fwd') }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Already there: no page change and no animation; just glide back to the top if scrolled down.
  const samePlace = (a, b) => a.view === b.view && (a.cat || '') === (b.cat || '') && (a.q || '') === (b.q || '') &&
    (a.view !== 'detail' || a.cur === b.cur)
  const toTop = () => { const m = mainRef.current; if (m && m.scrollTop > 0) m.scrollTo({ top: 0, behavior: 'smooth' }) }
  const go = (v, replace) => {
    const next = { ...nav, ...v }
    if (samePlace(next, nav)) { if (!replace) toTop(); return }
    if (replace) {
      window.history.replaceState(next, '', toHash(next))
      setNav(next)
      return
    }
    // Remember where this page was scrolled, so Back comes back to the same place.
    window.history.replaceState({ ...nav, s: mainRef.current ? mainRef.current.scrollTop : 0 }, '', toHash(nav))
    const from = recentOrigin()
    delete next.s
    next.i = nav.i + 1
    next.o = from ? keyOf(from.el) : ''
    window.history.pushState(next, '', toHash(next))
    setMaxI(next.i)
    if (isSwap(next, nav)) pageTransition(() => setNav(next), {}, next.view === 'graph' ? 'right' : 'left')
    else pageTransition(() => setNav(next), from ? { rect: from.rect } : null, 'fwd')
  }
  const open = (id, play) => {
    if (nav.view === 'detail' && id === nav.cur) {
      if (play && videoRef.current) videoRef.current.play().catch(() => {})
      else toTop()
      return
    }
    if (id !== nav.cur) setShot(0)
    setPlaying(false)
    setTime({ t: 0, d: 0 })
    wantPlay.current = !!play
    go({ view: 'detail', cur: id, cat: '', q: '' })
  }
  const step = (d) => open(ids[(ids.indexOf(nav.cur) + d + ids.length) % ids.length])
  const search = (v) => go({ view: 'all', q: v, cat: '' })
  const toggleGraph = () => {
    if (nav.view !== 'graph') { go({ view: 'graph', cat: '', q: '' }); return }
    if (nav.i > 0) window.history.back()
    else go({ view: 'home', cat: '', q: '' })
  }

  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = restoreTop.current || 0
    restoreTop.current = null
  }, [nav.view, nav.cur, nav.cat])

  const cp = byId(nav.cur)
  const cc = CATS[cp.cat]
  const shots = cp.shots || []
  const si = shots.length ? Math.min(shot, shots.length - 1) : 0
  const stepsOn = STEPS_ON && !!cp.steps && cp.pub && shots.length > 0
  // The first Play on a steps page starts at step 1, not at the cover screenshot.
  const stepRun = useRef(false)
  useEffect(() => { stepRun.current = false }, [cp.id])
  const isDetail = nav.view === 'detail'
  // The X on a project page goes back to the list or page you came from (not to another project).
  const lastList = useRef({ view: 'home', cat: '', q: '', i: -1 })
  if (!isDetail) lastList.current = { view: nav.view, cat: nav.cat || '', q: nav.q || '', i: nav.i || 0 }
  const closeProject = () => {
    const l = lastList.current
    if (l.i >= 0 && l.i === (nav.i || 0) - 1) window.history.back()
    else go({ view: l.view, cat: l.cat, q: l.q })
  }
  // A public project's page opens on its own screenshot; a private one shows only an illustration made for it (no real screens), if it has one.
  const heroImg = cp.pub ? (shots.length ? shots[0].src : cp.img || '') : (cp.cover || '')
  const heroAlt = cp.pub ? (shots.length ? shots[0].alt : cp.imgAlt || '') : (cp.cover ? cp.coverAlt || '' : '')

  useEffect(() => {
    document.title = isDetail ? cp.title + ' · Bernard Boon' : 'Bernard Boon · AI Engineer'
  }, [isDetail, cp.title])

  // A video starts when Play was pressed from somewhere else.
  useEffect(() => {
    if (isDetail && wantPlay.current && videoRef.current) {
      wantPlay.current = false
      videoRef.current.play().catch(() => {})
    }
  }, [isDetail, nav.cur])

  // Screenshots step on their own while "playing".
  useEffect(() => {
    if (!playing || cp.video || !shots.length) return undefined
    const order = stepsOn ? cp.steps.map((x) => x[0]) : shots.map((_, k) => k)
    if (stepsOn && !stepRun.current) { stepRun.current = true; setShot(order[0]) }
    const t = setInterval(() => setShot((k) => order[(order.indexOf(k) + 1) % order.length]), 3000)
    return () => clearInterval(t)
  }, [playing, cp.video, shots.length])

  const togglePlay = () => {
    if (!isDetail) {
      const startShots = cp.pub && !cp.video
      open(nav.cur, true)
      if (startShots) setPlaying(true)
      return
    }
    if (cp.video && videoRef.current) {
      const v = videoRef.current
      if (v.paused) v.play().catch(() => {}); else v.pause()
      return
    }
    setPlaying((x) => !x)
  }

  const q = (nav.q || '').trim().toLowerCase()
  const hits = useMemo(() => {
    const tagHit = q && PROJECTS.filter((p) => (p.tags || []).some((x) => x.toLowerCase() === q || x.toLowerCase().replace(/-/g, ' ') === q))
    if (tagHit && tagHit.length) return tagHit
    if (q) return PROJECTS.filter((p) => ((p.pub ? 'public ' : 'private ') + p.title + ' ' + (p.aka || '') + ' ' + p.line + ' ' + p.stack.join(' ') + ' ' + (p.tags || []).join(' ') + ' ' + CATS[p.cat].name).toLowerCase().includes(q))
    if (nav.cat) return PROJECTS.filter((p) => p.cat === nav.cat)
    return PROJECTS
  }, [q, nav.cat])

  // Sidebar: jump to a section of the home page, and light up the one in view.
  // Light the section up briefly once the scroll arrives, then let it fade.
  const flash = (el) => {
    const m = mainRef.current
    if (!el || !m) return
    let last = -1
    let still = 0
    const t0 = performance.now()
    const wait = () => {
      const y = m.scrollTop
      still = y === last ? still + 1 : 0
      last = y
      if (still >= 3 || performance.now() - t0 > 1200) {
        el.classList.remove('flash')
        void el.offsetWidth
        el.classList.add('flash')
        setTimeout(() => el.classList.remove('flash'), 1700)
        return
      }
      requestAnimationFrame(wait)
    }
    requestAnimationFrame(wait)
  }
  const scrollToSec = (key) => {
    const m = mainRef.current
    if (!m) return
    const el = document.getElementById('sec-' + key)
    if (key === 'home') m.scrollTo({ top: 0, behavior: 'smooth' })
    else if (el) m.scrollTo({ top: (el.getBoundingClientRect().top - m.getBoundingClientRect().top) / zf() + m.scrollTop - 16, behavior: 'smooth' })
    flash(el)
  }
  const jump = (key) => {
    setActive(key)
    if (nav.view !== 'home') { pendingScroll.current = key; go({ view: 'home', cat: '', q: '' }); return }
    scrollToSec(key)
  }
  useEffect(() => {
    if (nav.view === 'home' && pendingScroll.current) {
      const key = pendingScroll.current
      pendingScroll.current = ''
      requestAnimationFrame(() => scrollToSec(key))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.view])
  const onMainScroll = () => {
    const m = mainRef.current
    if (!m || nav.view !== 'home') return
    if (m.scrollTop + m.clientHeight >= m.scrollHeight - 4) { setActive(SECTIONS[SECTIONS.length - 1][0]); return }
    const top = m.getBoundingClientRect().top
    let cur = 'home'
    for (const [key] of SECTIONS.slice(1)) {
      const el = document.getElementById('sec-' + key)
      if (el && el.getBoundingClientRect().top - top <= 120) cur = key
    }
    setActive(cur)
  }
  const navActive = nav.view === 'home' ? active : nav.view === 'tools' ? 'toolkit' : 'projects'

  // Enlarged pictures (the full profile photo, a screenshot) grow out of what was clicked
  // and shrink back into it; Esc or a click outside closes them.
  const zoomFrom = useRef(null)
  const zoomImg = useRef(null)
  const zoomBack = useRef(null)
  const zoomX = useRef(null)
  const zoomIn = useRef(false)
  const zoomClosing = useRef(false)
  const openZoom = (src, alt, label) => {
    const o = recentOrigin()
    zoomFrom.current = o ? o.el : null
    zoomIn.current = false
    zoomClosing.current = false
    setZoom({ src, alt, label })
  }
  const openBanner = () => openZoom(bannerFull, 'The peak of Mount Kinabalu', 'Photo of the Mount Kinabalu peak')
  const openPhoto = () => openZoom(trailFull, 'Bernard smiling on a mountain trail', 'Photo of Bernard on a mountain trail')
  const zoomEnter = () => {
    if (zoomIn.current || !zoomImg.current) return
    zoomIn.current = true
    zoomImg.current.style.visibility = ''
    morphZoom(zoomImg.current, zoomFrom.current)
  }
  useLayoutEffect(() => {
    const img = zoomImg.current
    if (zoom && img && img.complete && img.naturalWidth) zoomEnter()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])
  const closeZoom = () => {
    if (!zoom || zoomClosing.current) return
    zoomClosing.current = true
    const f = zoomFrom.current
    const back = zoomBack.current
    if (back) back.style.pointerEvents = 'none'
    morphZoom(zoomImg.current, f, { back: true, backdrop: back, extras: [zoomX.current] }).then(() => {
      // Picture, backdrop and close button are all fully faded by now and leave together.
      setZoom(null)
      if (f && f.isConnected && f.focus) f.focus({ preventScroll: true })
    })
  }
  useEffect(() => {
    if (!zoom) return undefined
    const onKey = (e) => { if (e.key === 'Escape') closeZoom() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])

  // The "Ask my AI" panel grows out of the button that opens it.
  const chatRef = useRef(null)
  const chatDone = useRef(null)
  const chatFrom = useRef(null)
  // "Recently played" folds away with a springy close and opens with a small overshoot.
  const [recentOpen, setRecentOpen] = useState(() => { try { return localStorage.getItem('recent') !== 'closed' } catch { return true } })
  useEffect(() => { try { localStorage.setItem('recent', recentOpen ? 'open' : 'closed') } catch { /* private mode */ } }, [recentOpen])
  const recentRef = useRef(null)
  const recentAnim = useRef(false)
  const toggleRecent = () => {
    const el = recentRef.current
    if (recentOpen && el) { foldHeight(el, { back: true }).then(() => setRecentOpen(false)); return }
    recentAnim.current = true
    setRecentOpen(true)
  }
  useLayoutEffect(() => {
    if (recentOpen && recentAnim.current && recentRef.current) { foldHeight(recentRef.current); recentAnim.current = false }
  }, [recentOpen])
  const toggleChat = () => {
    if (chatOpen) { slidePanel(chatRef.current, { back: true, follow: mainRef.current }).then((done) => { chatDone.current = done; setChatOpen(false) }); return }
    chatFrom.current = true
    setChatOpen(true)
  }
  useLayoutEffect(() => {
    if (chatOpen && chatFrom.current) { slidePanel(chatRef.current, { follow: mainRef.current }); chatFrom.current = null }
    // After closing, the grid now has the rail column; drop the held width and the forwards-filled frames together.
    if (!chatOpen && chatDone.current) { chatDone.current(); chatDone.current = null }
  }, [chatOpen])

  // Ask my AI, keyword mode: replies come from the rules in data/chatRules.js.
  const [chatLog, setChatLog] = useState([])
  const [chatText, setChatText] = useState('')
  const sendChat = (raw) => {
    const text = String(raw || '').trim().slice(0, 300)
    if (!text) return
    const hits = matchRules(text)
    const fromRules = hits.map((h) => ({ text: h.rule.reply.replace('{kw}', h.key), links: h.rule.links }))
    let replies = hits.length ? fromRules : [{ text: CHAT_FALLBACK, starters: true }]
    // Preview: answers come from the ontology; contact, resume and greetings keep their own replies.
    if (ASK_V2) {
      const KEEP = ['contact', 'linkedin', 'github', 'resume', 'about', 'hello', 'thanks']
      const kept = hits.filter((h) => KEEP.includes(h.rule.id))
      const onto = askOnto(text)
      replies = kept.length && !onto ? fromRules.filter((_, i) => KEEP.includes(hits[i].rule.id))
        : onto ? [...onto, ...kept.filter((h) => !['hello', 'thanks'].includes(h.rule.id)).map((h) => ({ text: h.rule.reply.replace('{kw}', h.key), links: h.rule.links }))].slice(0, 2)
        : replies
    }
    setChatLog((log) => [...log, { me: true, text }, ...replies].slice(-40))
    setChatText('')
  }
  useEffect(() => {
    document.querySelectorAll('.chat-log').forEach((el) => { el.scrollTo({ top: el.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' }) })
  }, [chatLog])

  // Phones and tablets: Ask my AI opens as a full-screen sheet from a floating star button.
  const [sheet, setSheet] = useState(false)
  const sheetRef = useRef(null)
  const fabRef = useRef(null)
  const fabRect = useRef(null)
  const sheetBusy = useRef(false)
  const sheetFrames = (r, el) => {
    const b = el.getBoundingClientRect()
    const z = zf()
    const o = `${(r.left + r.width / 2 - b.left) / z}px ${(r.top + r.height / 2 - b.top) / z}px`
    return {
      closed: { transform: 'translateY(0px) scale(0.08)', opacity: 0, borderRadius: '50%', transformOrigin: o },
      over: { transform: 'translateY(0px) scale(1.012)', opacity: 1, borderRadius: '18px', transformOrigin: o, offset: 0.72 },
      shown: { transform: 'translateY(0px) scale(1)', opacity: 1, borderRadius: '0px', transformOrigin: o },
    }
  }
  const openSheet = () => {
    if (sheetBusy.current) return
    fabRect.current = fabRef.current ? fabRef.current.getBoundingClientRect() : null
    setSheet(true)
  }
  useLayoutEffect(() => {
    const el = sheetRef.current
    if (!sheet || !el) return
    const r = fabRect.current
    if (r && !reduced() && el.animate) {
      const f = sheetFrames(r, el)
      el.animate([f.closed, f.over, f.shown], { duration: 620, easing: 'cubic-bezier(0.17, 1.35, 0.4, 1)' })
    }
  }, [sheet])
  const closeSheet = (from = 0) => {
    const el = sheetRef.current
    if (!el || sheetBusy.current) return Promise.resolve()
    sheetBusy.current = true
    const r = fabRef.current ? fabRef.current.getBoundingClientRect() : fabRect.current
    const done = () => { sheetBusy.current = false; setSheet(false) }
    if (!r || reduced() || !el.animate) { done(); return Promise.resolve() }
    const f = sheetFrames(r, el)
    const start = { ...f.shown, transform: `translateY(${from}px) scale(1)` }
    const a = el.animate([start, f.closed], { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' })
    return a.finished.catch(() => {}).then(done)
  }
  useEffect(() => {
    if (!sheet) return undefined
    const onKey = (e) => { if (e.key === 'Escape') closeSheet() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet])
  // Drag the sheet's top bar down to close it; a short drag springs back.
  const drag = useRef(null)
  const dragStart = (e) => {
    if (sheetBusy.current || (e.button !== undefined && e.button !== 0)) return
    drag.current = { y: e.clientY, dy: 0, t: performance.now() }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const dragMove = (e) => {
    const d = drag.current
    const el = sheetRef.current
    if (!d || !el) return
    d.dy = Math.max(0, e.clientY - d.y)
    el.style.transform = `translateY(${d.dy}px)`
  }
  const dragEnd = () => {
    const d = drag.current
    const el = sheetRef.current
    drag.current = null
    if (!d || !el) return
    const fast = d.dy / Math.max(1, performance.now() - d.t) > 0.6
    if (d.dy > 120 || (fast && d.dy > 40)) { const dy = d.dy; el.style.transform = ''; closeSheet(dy); return }
    el.style.transform = ''
    if (d.dy > 0 && el.animate && !reduced()) el.animate([{ transform: `translateY(${d.dy}px)` }, { transform: 'translateY(0px)' }], { duration: 520, easing: 'cubic-bezier(0.17, 1.35, 0.4, 1)' })
  }

  // A screenshot picked from the strip grows out of its thumbnail; the arrows slide it in.
  const shotFx = useRef(null)
  const mainShot = useRef(null)
  const pickShot = (k, fx) => { if (k === si) return; shotFx.current = fx; setShot(k) }
  useLayoutEffect(() => {
    const fx = shotFx.current
    shotFx.current = null
    const el = mainShot.current
    if (!fx || !el || reduced() || !el.animate) return
    if (fx.rect) flipFrom(el, fx.rect, { duration: 480 })
    else el.animate([{ transform: 'translateX(' + (fx.dir * 32) + 'px)', opacity: 0 }, { transform: 'translateX(0px)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' })
  }, [si, nav.cur])

  const progress = cp.video ? (time.d ? (time.t / time.d) * 100 : 0) : shots.length && (playing || si) ? ((stepsOn ? cp.steps.findIndex((x) => x[0] === si) + 1 : si + 1) / shots.length) * 100 : 0
  const playNote = !isDetail ? '' : cp.pub
    ? (cp.video ? '' : stepsOn ? 'Press play to walk through the steps one by one' : 'Press play to step through the screenshots, or use the arrows')
    : 'Private project: the demo is shown live in interviews'

  const onResume = (e) => {
    if (resumeHref) return
    e.preventDefault()
    setResumeNote(true)
    if (nav.view !== 'home') go({ view: 'home', cat: '', q: '' })
  }

  // Grouped search results: one row each for projects, organizations, tech stack and related projects.
  const res = SEARCH_V2 && q ? ontoSearch(q) : null
  const ROWH = "font-family: 'Space Grotesk', sans-serif; font-size: 20px; margin: 0 0 4px"
  const GRID = 'display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); margin: 8px -12px 0'
  const LOGOBOX = "position: relative; display: flex; align-items: center; justify-content: center; width: 100%; aspect-ratio: 1; overflow: hidden; border-radius: 8px; box-sizing: border-box"
  const orgCard = (key, logo, bg, size, title, sub, extra, to) => (
    <button key={key} className="card glow" onClick={() => jump(to)} style={S(GRIDCARD)}>
      <span style={S(LOGOBOX + '; background: ' + bg)}>{logo && <img src={logo} alt="" style={S('width: ' + (size || '70%') + '; height: ' + (size || '70%') + '; object-fit: contain; display: block')} />}</span>
      <span className="clamp2" style={S('display: block; font-size: 16px; font-weight: 500; margin-top: 8px; line-height: 1.3')}>{title}</span>
      <span className="clamp2" style={S('display: block; font-size: 14px; color: #A9AAAF; margin-top: 4px')}>{sub}</span>
      {extra && <span style={S('display: block; font-size: 14px; color: #FFFFFF; font-weight: 500; margin-top: 4px')}>{extra}</span>}
    </button>
  )
  const grouped = res && (() => {
    const proj = res.projects.map(byId).filter(Boolean)
    const rel = res.related.map(byId).filter(Boolean)
    const orgCards = [
      ...res.orgs.map(({ id, org, role }) => {
        const x = EXPERIENCE.find((e) => e.org === org.name) || {}
        return orgCard(id, x.logo, x.bg || '#2A2B30', x.size, org.name, role ? role.name : '', role ? role.when : '', 'experience')
      }),
      ...res.quals.map(({ q: qu, school }) => {
        const b = EDUCATION.find((e) => e.title === qu.name) || {}
        return orgCard(qu.id, b.logo, b.bg || '#2A2B30', b.size, qu.name, school ? school.name : '', qu.cgpa ? 'CGPA ' + qu.cgpa : '', 'education')
      }),
    ]
    const empty = !proj.length && !orgCards.length && !res.tools.length
    return (
      <>
        {proj.length > 0 && (
          <section className="srow" aria-label="Projects">
            <h2 style={S(ROWH)}>Projects</h2>
            <div style={S(GRID)}>{proj.map((p) => <ProjectCard key={p.id} p={p} grid onOpen={() => open(p.id)} />)}</div>
          </section>
        )}
        {orgCards.length > 0 && (
          <section aria-label="Organization" className="srow">
            <h2 style={S(ROWH)}>Organization</h2>
            <div style={S(GRID)}>{orgCards}</div>
          </section>
        )}
        {res.tools.length > 0 && (
          <section aria-label="Tech stack" className="srow">
            <h2 style={S(ROWH)}>Tech stack</h2>
            <div style={S(GRID)}>{res.tools.map((n) => <ToolCard key={n} x={stackTool(n)} grid onFind={search} />)}</div>
          </section>
        )}
        {rel.length > 0 && (
          <section aria-label="Other related projects" className="srow">
            <h2 style={S(ROWH)}>Other related projects</h2>
            <p style={S('margin: 0; color: #A9AAAF; font-size: 14px')}>Most in common first</p>
            <div style={S(GRID)}>{rel.map((p) => <ProjectCard key={p.id} p={p} grid onOpen={() => open(p.id)} />)}</div>
          </section>
        )}
        {empty && <p style={S('color: #A9AAAF; font-size: 15px; margin-top: 16px')}>Nothing matches that yet. Try E-Genting, TAR UMT, LangGraph or privacy.</p>}
      </>
    )
  })()

  const catChips = (
    <div className="chiprow">
    <div className="chips" style={S('display: flex; flex-wrap: wrap; gap: 8px')}>
      <Chip sel={!nav.cat && !q} onClick={() => go({ view: nav.view === 'home' ? 'home' : 'all', cat: '', q: '' })}>All</Chip>
      {Object.keys(CATS).map((k) => (
        <Chip key={k} sel={nav.cat === k && !q} onClick={() => go({ view: 'all', cat: k, q: '' })}>{CATS[k].short}</Chip>
      ))}
    </div>
    <ViewSwitch on={false} onToggle={toggleGraph} />
    </div>
  )

  // Search page tiles, like the app's "Browse all".
  const firstCover = (cat) => { const p = PROJECTS.find((x) => x.cat === cat && coverOf(x)); return p ? coverOf(p) : '' }
  const browseTiles = [
    ...Object.keys(CATS).map((k) => ({ label: CATS[k].name, color: CATS[k].color, img: k === 'extra' ? coverOf(byId('boondly')) : firstCover(k), ini: PROJECTS.find((x) => x.cat === k).ini, bg: '#00000055', go: () => go({ view: 'all', cat: k, q: '' }) })),
    { label: 'Public projects', color: '#1E3264', img: coverOf(byId('jev')), go: () => search('public') },
    { label: 'Private projects', color: '#503750', ini: 'PR', bg: '#1F1F1F', go: () => search('private') },
    ...TOOLKIT.map((g, k) => ({ label: g.title, color: ['#148A08', '#E13300', '#0D73EC', '#8D67AB'][k % 4], img: (g.tools.find((x) => x.icon) || {}).icon, bg: (g.tools.find((x) => x.icon) || {}).bg, round: true, go: () => go({ view: 'tools', cat: g.key, q: '' }) })),
    { label: 'Experience', color: '#477D95', img: EXPERIENCE[0].logo, bg: EXPERIENCE[0].bg, contain: true, go: () => jump('experience') },
    { label: 'Education', color: '#BA5D07', img: EDUCATION[0].logo, bg: EDUCATION[0].bg, contain: true, go: () => jump('education') },
  ]
  const tabOn = nav.view === 'browse' ? 'search' : nav.view === 'all' || isDetail ? 'projects' : nav.view === 'tools' || active === 'toolkit' ? 'toolkit' : 'home'
  const TABS = [
    ['home', 'Home', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z', () => jump('home')],
    ['search', 'Search', 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', () => go({ view: 'browse', cat: '', q: '' })],
    ['projects', 'Projects', 'M5 4v16M10 4v16M15 5l4 15', () => go({ view: 'all', cat: '', q: '' })],
    ['toolkit', 'Toolkit', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', () => jump('toolkit')],
  ]

  const chips = [
    { label: 'Tell me about the AI Meeting Notetaker', go: () => open('meetingai') },
    { label: 'What has he built with agents?', go: () => go({ view: 'all', cat: 'agents', q: '' }) },
    { label: 'Which projects are public?', go: () => search('public') },
    { label: 'Show the computer vision work', go: () => go({ view: 'all', cat: 'vision', q: '' }) },
  ]


  // The Ask my AI panel's contents, shared by the desktop panel and the phone sheet.
  const chatHref = { whatsapp: WHATSAPP, linkedin: LINKEDIN, github: GITHUB, email: 'mailto:' + EMAIL }
  const runLink = (to) => {
    if (to.p) open(to.p)
    else if (to.cat) go({ view: 'all', cat: to.cat, q: '' })
    else if (to.q) search(to.q)
    else if (to.all) go({ view: 'all', cat: '', q: '' })
    else if (to.tools) go({ view: 'tools', cat: to.tools, q: '' })
    else if (to.jump) jump(to.jump)
    else if (to.tool) search(to.tool)
    else if (to.org) { const o = orgInfo(to.org); if (o) search(o.name) }
  }
  // A small card for where a chat reply points: a project, a section or a contact.
  // Private projects keep their initials, as everywhere else on the site.
  const thumbBox = (style, child) => <span className="chat-thumb" style={S(style)}>{child}</span>
  const previewOf = (to) => {
    const sq = 'width: 52px; height: 52px; border-radius: 6px'
    const round = 'width: 52px; height: 52px; border-radius: 50%'
    if (to.p) {
      const p = byId(to.p)
      return { thumb: <Cover p={p} size={52} font={15} />, title: p.title, sub: (p.pub ? 'Public project' : 'Private project') + ' · ' + CATS[p.cat].name, line: p.line }
    }
    if (to.cat) {
      const n = PROJECTS.filter((x) => x.cat === to.cat).length
      const img = to.cat === 'extra' ? coverOf(byId('boondly')) : firstCover(to.cat)
      const ini = PROJECTS.find((x) => x.cat === to.cat).ini
      return { thumb: thumbBox(sq + '; background: ' + CATS[to.cat].color, img ? <img src={img} alt="" /> : <b>{ini}</b>), title: CATS[to.cat].name, sub: n + (n === 1 ? ' project' : ' projects') }
    }
    if (to.q) {
      const pubs = PROJECTS.filter((x) => x.pub)
      return { thumb: thumbBox(sq + '; background: #2F7D5B', <img src={coverOf(pubs[0])} alt="" />), title: 'Public projects', sub: pubs.map((x) => x.title).join(', ') }
    }
    if (to.all) return { thumb: thumbBox(sq + '; background: #2E6F8E', <img src={coverOf(byId('boondly'))} alt="" />), title: 'All projects', sub: PROJECTS.length + ' projects in ' + Object.keys(CATS).length + ' groups' }
    if (to.tools) {
      const g = TOOLKIT.find((x) => x.key === to.tools)
      const t = g.tools.find((x) => x.icon) || {}
      return { thumb: thumbBox(round + '; background: ' + (t.bg || '#2A2B30'), t.icon ? <img src={t.icon} alt="" className="fit" /> : null), title: g.title, sub: g.tools.length + ' tools · Toolkit' }
    }
    if (to.jump === 'experience') return { thumb: thumbBox(sq + '; background: ' + EXPERIENCE[0].bg, <img src={EXPERIENCE[0].logo} alt="" className="fit" />), title: 'Experience', sub: EXPERIENCE.length + ' roles · now ' + EXPERIENCE[0].role }
    if (to.jump === 'education') return { thumb: thumbBox(sq + '; background: ' + EDUCATION[0].bg, <img src={EDUCATION[0].logo} alt="" className="fit" />), title: 'Education', sub: EDUCATION[0].title }
    if (to.jump === 'toolkit') {
      const t = TOOLKIT[0].tools.find((x) => x.icon) || {}
      return { thumb: thumbBox(round + '; background: ' + (t.bg || '#2A2B30'), t.icon ? <img src={t.icon} alt="" className="fit" /> : null), title: 'Toolkit', sub: TOOLKIT.length + ' groups of tools' }
    }
    if (to.jump) return { thumb: thumbBox(round, <img src={headshot} alt="" />), title: 'Bernard Boon', sub: 'AI Engineer in Malaysia' }
    if (to.tool) {
      const t = stackTool(to.tool); const n = toolUse(to.tool)
      return { thumb: thumbBox(round + '; background: ' + (t.bg || '#2A2B30'), t.icon ? <img src={t.icon} alt="" className="fit" /> : <b>{t.ini}</b>), title: to.tool, sub: (t.kind ? t.kind + ' · ' : '') + n + (n === 1 ? ' project' : ' projects') }
    }
    if (to.org) {
      const o = orgInfo(to.org) || { name: '', role: '' }
      const job = EXPERIENCE.find((x) => x.org === o.name); const edu = EDUCATION.find((x) => x.sub.startsWith(o.name))
      const lg = job || edu
      return { thumb: thumbBox(sq + '; background: ' + ((lg && lg.bg) || '#2A2B30'), lg ? <img src={lg.logo} alt="" className="fit" /> : null), title: o.name, sub: o.role }
    }
    const C = {
      whatsapp: ['#25D366', ICON.whatsapp, 'WhatsApp', 'Chat with Bernard'],
      linkedin: ['#0A66C2', ICON.linkedin, 'LinkedIn', 'Bernard Boon'],
      github: ['#24292F', ICON.github, 'GitHub', '@Bernardbyy'],
      email: ['#3A3B40', ICON.mail, 'Email', 'Send Bernard a message'],
    }[to.href] || ['#3A3B40', ICON.mail, 'Open', '']
    return { thumb: thumbBox(round + '; background: ' + C[0] + '; color: #FFFFFF', <Icon d={C[1]} size={24} />), title: C[2], sub: C[3] }
  }
  const bold = (txt) => txt.split(/(\*\*[^*]+\*\*)/).map((part, i) => (part.startsWith('**') ? <strong key={i} style={S('color: #FFFFFF')}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>))

  // The Ask my AI panel's contents, shared by the desktop panel and the phone sheet.
  const chatBody = (pick) => (
    <>
      <div style={S('display: flex; align-items: center; justify-content: space-between; gap: 8px')}>
        <div style={S('font-weight: 700; font-size: 16px')}>Ask my AI</div>
        <span style={S('font-size: 12px; font-weight: 700; color: #08090B; background: #F2A541; border-radius: 10px; padding: 3px 8px')}>{ASK_V2 ? 'Knowledge mode' : 'Keyword mode'}</span>
      </div>
      <div className="chat-note">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="#1ED760" aria-hidden="true" style={S('flex: 0 0 auto; margin-top: 1px')}><path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z" /><path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></svg>
        {ASK_V2
          ? <span><strong style={S('color: #F3F3F1')}>Answers come from the ontology behind my Portfolio Knowledge Graph.</strong> Ask about a project, a tool, a company or my studies. Generative AI chat is coming soon.</span>
          : <span><strong style={S('color: #F3F3F1')}>Generative AI chat is coming soon.</strong> For now, chat with me by keyword: try a project name, a skill or “contact”, and I’ll point you to the right spot.</span>}
      </div>
      <div className="chat-log" aria-live="polite">
        {chatLog.length === 0 && (
          <div style={S('margin: auto 0')}>
            <div style={S('font-weight: 700; font-size: 22px; line-height: 1.2; text-align: center')}>Ask me anything about Bernard</div>
            <p style={S('text-align: center; color: #A9AAAF; font-size: 13px; line-height: 1.5; margin: 6px 0 0')}>Pick a question or type your own.</p>
          </div>
        )}
        {chatLog.map((m, i) => (
          <div key={i} className={m.me ? 'bub me' : 'bub'}>
            <div>{m.me ? m.text : bold(m.text)}</div>
            {m.links && m.links.length > 0 && (
              <div style={S('display: flex; flex-direction: column; gap: 6px; margin-top: 10px')}>
                {m.links.map((l) => {
                  const pv = previewOf(l.to)
                  const inner = (
                    <>
                      {pv.thumb}
                      <span style={S('flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 2px')}>
                        <span className="wrapname" style={S('font-weight: 700; font-size: 14px; color: #F3F3F1')}>{pv.title}</span>
                        <span className="one" style={S('font-size: 12px; color: #A9AAAF')}>{pv.sub}</span>
                        {pv.line && <span className="clamp2" style={S('font-size: 12px; line-height: 1.4; color: #C9CACE; margin-top: 2px')}>{pv.line}</span>}
                      </span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1ED760" strokeWidth="2.4" aria-hidden="true" style={S('flex: 0 0 auto')}><path d={l.to.href ? 'M7 17L17 7M9 7h8v8' : 'M9 5l7 7-7 7'} /></svg>
                    </>
                  )
                  return l.to.href
                    ? <a key={l.label} href={chatHref[l.to.href]} target="_blank" rel="noopener noreferrer" aria-label={l.label} className="chat-card glow">{inner}</a>
                    : <button key={l.label} onClick={() => pick(() => runLink(l.to))} aria-label={l.label} className="chat-card glow">{inner}</button>
                })}
              </div>
            )}
            {m.starters && (
              <div style={S('display: flex; flex-direction: column; gap: 6px; margin-top: 8px')}>
                {chips.map((ch) => <button key={ch.label} onClick={() => sendChat(ch.label)} className="chat-chip hov glow">{ch.label}</button>)}
              </div>
            )}
          </div>
        ))}
      </div>
      {chatLog.length === 0 && (
        <div style={S('display: flex; flex-direction: column; gap: 8px; margin-top: 10px')}>
          {chips.map((ch) => (
            <button key={ch.label} onClick={() => sendChat(ch.label)} className="chat-chip hov glow">{ch.label}</button>
          ))}
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); sendChat(chatText) }} style={S('display: flex; gap: 8px; align-items: center; margin-top: 12px')}>
        <label style={S('flex: 1 1 auto; min-width: 0')}>
          <span className="sr-only">Message</span>
          <input value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={300} placeholder="Ask about a project, skill or job" autoComplete="off" style={S('width: 100%; box-sizing: border-box; height: 44px; border-radius: 22px; border: 1px solid #3A3B40; background: #0D0E10; color: #F3F3F1; padding: 0 16px; font-size: 16px; font-family: inherit')} />
        </label>
        <button type="submit" aria-label="Send" disabled={!chatText.trim()} className="chat-send">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </>
  )

  return (
    <div className="shell">
      <header style={S('display: flex; align-items: center; gap: 8px; padding: 0 8px 0 12px; min-width: 0')}>
        <button className="glowi only-sm" onClick={openPhoto} aria-label="Open Bernard's photo" style={S('flex: 0 0 auto; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 16px; overflow: hidden; background: transparent')}>
          <img src={headshot} alt="" style={S('width: 32px; height: 32px; object-fit: cover; display: block')} />
        </button>
        <TopMenu className="hide-sm" items={[...SECTIONS.map(([key, label]) => [label, () => jump(key)]), ['Knowledge graph', () => { if (nav.view !== 'graph') go({ view: 'graph', cat: '', q: '' }) }], ['View resume', (e) => { openResume(e); if (!resumeHref) jump('experience') }]]} />
        <button className="topnav" onClick={() => nav.i > 0 && window.history.back()} disabled={!(nav.i > 0)} aria-label="Go back" title="Go back">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4.5L7.5 12l7.5 7.5" /></svg>
        </button>
        <button className="topnav hide-sm" onClick={() => nav.i < maxI && window.history.forward()} disabled={!(nav.i < maxI)} aria-label="Go forward" title="Go forward">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 4.5l7.5 7.5L9 19.5" /></svg>
        </button>
        <span className="only-sm one" style={S("flex: 1 1 auto; min-width: 0; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 17px")}>Bernard Boon</span>
        <div className="hide-sm" style={S('flex: 1 1 0')} />
        <button onClick={() => go({ view: 'home', cat: '', q: '' })} aria-label="Home" className="hov hide-sm glow" style={S('flex: 0 0 auto; width: 48px; height: 48px; border-radius: 24px; border: 0; background: #1F2023; display: flex; align-items: center; justify-content: center')}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F3F3F1" strokeWidth="2" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>
        </button>
        <label className="hide-sm" style={S('flex: 0 1 474px; min-width: 0; display: flex; align-items: center; gap: 12px; background: #1F2023; border-radius: 24px; padding: 0 12px; height: 48px')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#A9AAAF" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input
            type="search" aria-label="Search projects and tools" value={nav.q || ''}
            onChange={(e) => { const v = e.target.value; go({ q: v, cat: '', view: v.trim() ? 'all' : 'home' }, nav.view === 'all' && !!nav.q) }}
            placeholder="What do you want to see? Try LangGraph or privacy"
            style={S('flex: 1; min-width: 0; background: transparent; border: 0; outline: none; color: #F3F3F1; font-size: 15px; font-family: inherit')}
          />
        </label>
        <div style={S('flex: 1 1 0')} />
        <a href={GITHUB} target="_blank" rel="noreferrer" aria-label="GitHub" className="hov hide-sm glow" style={S('display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 22px; flex: 0 0 auto')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F3F3F1" strokeWidth="1.8" aria-hidden="true"><path d="M9 19c-4 1.5-4-2-6-2.5M15 21v-3.5a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.5 2.5 5.5 2.8 5.5 2.8a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.2c0 4.6 2.8 5.6 5.5 6a3 3 0 0 0-.8 2.3V21" /></svg>
        </a>
        <a href={LINKEDIN} target="_blank" rel="noreferrer" aria-label="LinkedIn" className="hov hide-sm glow" style={S('display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px; border-radius: 22px; flex: 0 0 auto')}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F3F3F1" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" /></svg>
        </a>
        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="Say hello on WhatsApp" className="hide-sm hello-btn" style={S('display: inline-flex; align-items: center; gap: 8px; height: 40px; padding: 0 18px 0 14px; border-radius: 20px; background: #F3F3F1; color: #08090B; font-weight: 700; font-size: 14px; text-decoration: none; flex: 0 0 auto; margin-left: 4px')}><Icon d={ICON.whatsapp} size={18} color="#08090B" />Say hello</a>
      </header>

      <div className={chatOpen ? 'app' : 'app nochat'}>
        {/* LEFT: navigation */}
        <aside className="side-left" aria-label="Site navigation" style={S('background: #121316; border-radius: 8px; display: flex; flex-direction: column; min-height: 0; overflow-y: auto; padding: 8px')}>
          <div style={S('display: flex; align-items: center; gap: 12px; padding: 10px 8px 14px')}>
            <button className="glowi" onClick={openPhoto} aria-label="Open Bernard's photo" style={S('flex: 0 0 auto; width: 52px; height: 52px; padding: 0; border: 2px solid #2A2B30; border-radius: 26px; overflow: hidden; background: transparent')}>
              <img src={headshot} alt="" style={S('width: 100%; height: 100%; object-fit: cover; display: block')} />
            </button>
            <div style={S('min-width: 0')}>
              <div className="one" style={S('font-size: 17px; font-weight: 700')}>Bernard Boon</div>
              <div className="one" style={S('font-size: 14px; color: #A9AAAF; margin-top: 2px')}>AI Engineer</div>
            </div>
          </div>
          <div style={S('height: 1px; background: #24252A; margin: 0 8px')} />

          <nav aria-label="Sections" style={S('padding: 12px 0')}>
            <div style={S('padding: 0 12px 8px; font-size: 14px; font-weight: 700; color: #A9AAAF')}>Your Library</div>
            {SECTIONS.map(([key, label]) => {
              const on = navActive === key
              return (
                <button key={key} onClick={() => jump(key)} aria-current={on ? 'true' : undefined} className="row glow" style={S('position: relative; display: flex; align-items: center; gap: 14px; width: 100%; min-height: 48px; padding: 0 12px; border: 0; border-radius: 6px; text-align: left; font-size: 16px; font-weight: ' + (on ? 700 : 500) + '; color: ' + (on ? '#F3F3F1' : '#C9CACE') + '; background: ' + (on ? '#1F2025' : 'transparent'))}>
                  {on && <span aria-hidden="true" style={S('position: absolute; left: 0; top: 12px; bottom: 12px; width: 3px; border-radius: 2px; background: #3FD0B0')} />}
                  <Icon d={ICON[key]} color={on ? '#3FD0B0' : '#C9CACE'} />
                  {label}
                </button>
              )
            })}
          </nav>
          <div style={S('height: 1px; background: #24252A; margin: 0 8px')} />

          <div style={S('padding: 12px 0')}>
            <button onClick={toggleRecent} aria-expanded={recentOpen} aria-controls="recent-list" className="row glow" style={S('display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 0 12px; margin-bottom: 4px; border: 0; border-radius: 6px; background: transparent; font-size: 14px; font-weight: 700; color: #A9AAAF; text-align: left')}>
              <Icon d={ICON.clock} size={16} color="#A9AAAF" />
              <span style={S('flex: 1 1 auto')}>Recently played</span>
              <svg className="recent-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#A9AAAF" strokeWidth="2.2" aria-hidden="true" style={S('transform: rotate(' + (recentOpen ? 0 : -90) + 'deg)')}><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {recentOpen && <div id="recent-list" ref={recentRef} style={S('overflow: hidden')}>
            {RECENT.map(byId).map((p) => {
              const sel = p.id === nav.cur && isDetail
              return (
                <button key={p.id} onClick={() => open(p.id)} className="row glow" style={S('display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 6px 8px; border: 0; border-radius: 6px; text-align: left; color: #F3F3F1; background: ' + (sel ? '#1F2A28' : 'transparent'))}>
                  <Cover p={p} size={44} font={14} />
                  <span style={S('flex: 1 1 auto; min-width: 0')}>
                    <span className="wrapname" style={S('display: block; font-size: 15px; font-weight: 500; line-height: 1.3; color: ' + (sel ? '#3FD0B0' : '#F3F3F1'))}>{p.title}</span>
                    <span className="one" style={S('display: block; font-size: 13px; color: #A9AAAF; margin-top: 2px')}>{(p.pub ? 'Public · ' : 'Private · ') + CATS[p.cat].short}</span>
                  </span>
                </button>
              )
            })}
            </div>}
          </div>

          <div style={S('flex: 1 1 auto; min-height: 8px')} />
          <div style={S('flex: 0 0 auto; margin: 4px 4px 8px; padding: 12px 14px; border-radius: 10px; border: 1px solid #2A2B30; background: #17181B')}>
            <div style={S('font-size: 12px; font-weight: 700; color: #3FD0B0; letter-spacing: 0.02em')}>Currently building</div>
            <div style={S('display: flex; align-items: center; gap: 10px; margin-top: 6px')}>
              <span aria-hidden="true" style={S('flex: 0 0 auto; width: 8px; height: 8px; border-radius: 4px; background: #3FD0B0; box-shadow: 0 0 0 4px rgba(63,208,176,0.15)')} />
              <span style={S("min-width: 0; font-family: 'Space Grotesk', sans-serif; font-size: 17px; font-weight: 700; line-height: 1.25")}>{BUILDING}</span>
            </div>
          </div>
          <div className="touch-card" style={S('flex: 0 0 auto; margin: 0 4px 8px; padding: 16px; border-radius: 10px')}>
            <div style={S('font-weight: 700; font-size: 14px')}>Open to AI engineering roles</div>
            <div style={S('font-size: 13px; color: #E7E1FA; margin-top: 4px; line-height: 1.4')}>Agents, guardrails and private AI, based in Malaysia.</div>
            <a className="glow" href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={S('display: inline-flex; align-items: center; height: 34px; padding: 0 14px; margin-top: 10px; border-radius: 17px; background: #F3F3F1; color: #08090B; font-weight: 700; font-size: 13px; text-decoration: none')}>Get in touch</a>
          </div>
          <div style={S('padding: 0 0 4px')}>
            <a href={GITHUB} target="_blank" rel="noreferrer" className="row glow" style={S(SIDELINK)}><Icon d={ICON.github} size={20} />GitHub</a>
            <a href={LINKEDIN} target="_blank" rel="noreferrer" className="row glow" style={S(SIDELINK)}><Icon d={ICON.linkedin} size={20} />LinkedIn</a>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="row glow" style={S(SIDELINK)}><Icon d={ICON.whatsapp} size={20} />WhatsApp</a>
            <a href={'mailto:' + EMAIL} className="row glow" style={S(SIDELINK)}><Icon d={ICON.mail} size={20} />Email me</a>
            <a href={resumeHref || '#/'} onClick={(e) => { openResume(e); if (!resumeHref) jump('experience') }} className="row glow" style={S(SIDELINK)}><Icon d={ICON.resume} size={20} />View resume</a>
          </div>
        </aside>

        {/* CENTER */}
        <main ref={mainRef} onScroll={onMainScroll} className="page" style={S('background: #121316; border-radius: 8px; overflow-y: auto; overflow-x: hidden; min-height: 0')}>
          <div className="band-y">
          {nav.view === 'graph' && (
            <GraphView onOpen={(id) => open(id)} onFind={search} onSide={() => go({ view: 'all', cat: 'extra', q: '' })} toggle={<ViewSwitch on onToggle={toggleGraph} />} extra={FULL_ON ? <FullGraphLink /> : null} />
          )}
          {nav.view === 'home' && (
            <div className="pad">
              {catChips}
              <div id="sec-home" className="hero" style={S('position: relative; margin-top: 24px; border-radius: 8px; overflow: hidden; display: flex; align-items: flex-end; background: #1A2A27')}>
                <button onClick={openBanner} aria-label="Open the full photo of the Mount Kinabalu peak" title="See the full photo" className="hero-banner glowi" style={S('position: absolute; inset: 0; padding: 0; border: 0; background: transparent; cursor: zoom-in')}>
                  <img src={banner} alt="" style={S('width: 100%; height: 100%; object-fit: cover; object-position: center 22%; display: block')} />
                </button>
                <div aria-hidden="true" className="hero-shade" style={S('pointer-events: none; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(8,9,11,0.88) 0%, rgba(8,9,11,0.55) 45%, rgba(8,9,11,0) 75%)')} />
                <div className="hero-in" style={S('position: relative; display: flex; align-items: center; gap: 28px; padding: 28px; flex-wrap: wrap')}>
                  <button onClick={openPhoto} aria-label="Open the full photo of Bernard on a mountain trail" title="See the full photo" className="hero-photo glowi" style={S('flex: 0 0 auto; padding: 0; border: 0; border-radius: 50%; overflow: hidden; background: transparent; box-shadow: 0 4px 24px rgba(0,0,0,0.5); cursor: zoom-in')}>
                    <img src={headshot} alt="" style={S('width: 100%; height: 100%; object-fit: cover; display: block')} />
                  </button>
                  <div className="hero-text" style={S('min-width: 0')}>
                    {VERIFIED
                      ? <div className="verified"><svg className="verified-seal" viewBox="0 0 24 24" aria-hidden="true"><path d="M23.45 12.00 L23.26 12.74 L22.73 13.41 L22.00 13.99 L21.25 14.48 L20.63 14.93 L20.27 15.43 L20.18 16.03 L20.29 16.79 L20.48 17.67 L20.59 18.59 L20.48 19.44 L20.10 20.10 L19.44 20.48 L18.59 20.59 L17.67 20.48 L16.79 20.29 L16.03 20.18 L15.43 20.27 L14.93 20.63 L14.48 21.25 L13.99 22.00 L13.41 22.73 L12.74 23.26 L12.00 23.45 L11.26 23.26 L10.59 22.73 L10.01 22.00 L9.52 21.25 L9.07 20.63 L8.57 20.27 L7.97 20.18 L7.21 20.29 L6.33 20.48 L5.41 20.59 L4.56 20.48 L3.90 20.10 L3.52 19.44 L3.41 18.59 L3.52 17.67 L3.71 16.79 L3.82 16.03 L3.73 15.43 L3.37 14.93 L2.75 14.48 L2.00 13.99 L1.27 13.41 L0.74 12.74 L0.55 12.00 L0.74 11.26 L1.27 10.59 L2.00 10.01 L2.75 9.52 L3.37 9.07 L3.73 8.57 L3.82 7.97 L3.71 7.21 L3.52 6.33 L3.41 5.41 L3.52 4.56 L3.90 3.90 L4.56 3.52 L5.41 3.41 L6.33 3.52 L7.21 3.71 L7.97 3.82 L8.57 3.73 L9.07 3.37 L9.52 2.75 L10.01 2.00 L10.59 1.27 L11.26 0.74 L12.00 0.55 L12.74 0.74 L13.41 1.27 L13.99 2.00 L14.48 2.75 L14.93 3.37 L15.43 3.73 L16.03 3.82 L16.79 3.71 L17.67 3.52 L18.59 3.41 L19.44 3.52 L20.10 3.90 L20.48 4.56 L20.59 5.41 L20.48 6.33 L20.29 7.21 L20.18 7.97 L20.27 8.57 L20.63 9.07 L21.25 9.52 L22.00 10.01 L22.73 10.59 L23.26 11.26Z" fill="#B9E8D3" /><path d="M7.6 12.4l2.9 2.9 5.9-6.1" fill="none" stroke="#08090B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{VERIFIED}</span></div>
                      : <div className="hide-sm" style={S('font-size: 14px; font-weight: 700; color: #F3F3F1')}>Profile</div>}
                    <h1 className="hero-name" style={S("font-family: 'Space Grotesk', sans-serif; line-height: 1.02; letter-spacing: -0.01em; margin: 6px 0 12px")}>Bernard Boon <span className="nb">Yong Yeow</span></h1>
                    <p className="hero-line" style={S('margin: 0; font-size: 15px; color: #E4E5E8; line-height: 1.5')}>AI Engineer in Malaysia. I build AI agents and solutions that fit real business workflows, <span style={S('color: #3FD0B0')}>privately and safely</span>, and I work with AI coding assistants to ship them faster.</p>
                  </div>
                </div>
              </div>

              <div className="only-sm" style={S('display: flex; align-items: center; gap: 8px; margin-top: 14px')}>
                <a className="hello-btn" href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={S('display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 16px; border-radius: 18px; background: #F3F3F1; color: #08090B; font-weight: 700; font-size: 14px; text-decoration: none')}><Icon d={ICON.whatsapp} size={16} color="#08090B" />Say hello</a>
                <a className="glow" href={GITHUB} target="_blank" rel="noreferrer" aria-label="GitHub" style={S('display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 18px; border: 1px solid #45464C; color: #F3F3F1')}><Icon d={ICON.github} size={18} /></a>
                <a className="glow" href={LINKEDIN} target="_blank" rel="noreferrer" aria-label="LinkedIn" style={S('display: inline-flex; align-items: center; justify-content: center; width: 36px; height: 36px; border-radius: 18px; border: 1px solid #45464C; color: #F3F3F1')}><Icon d={ICON.linkedin} size={18} /></a>
                <span style={S('margin-left: auto; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #1ED760; white-space: nowrap')}><span aria-hidden="true" style={S('width: 7px; height: 7px; border-radius: 4px; background: #1ED760')} />Open to AI roles</span>
              </div>

              <div className="home-secs" style={S('display: flex; flex-direction: column; gap: 40px; margin-top: 40px')}>
                <section id="sec-projects" className="o1" aria-label="Featured projects">
                  <div style={S('display: flex; align-items: baseline; justify-content: space-between; gap: 12px')}>
                    <h2 style={S(H2)}>Featured projects</h2>
                    <button className="dl-resume" onClick={() => go({ view: 'all', cat: '', q: '' })}>Show all</button>
                  </div>
                  <FitRow
                    items={[...FEATURED, ...PROJECTS.map((p) => p.id).filter((id) => !FEATURED.includes(id))].map(byId)}
                    phoneItems={FEATURED.map(byId)}
                    render={(p, g) => <ProjectCard key={p.id} p={p} grid={g} onOpen={() => open(p.id)} />}
                  />
                </section>

                <section id="sec-experience" className="o2" aria-label="Experience">
                  <div style={S('display: flex; align-items: baseline; justify-content: space-between; gap: 12px')}>
                    <h2 style={S(H2)}>Experience</h2>
                    <a className="dl-resume dl-rainbow" href={resumeHref || '#/'} onClick={onResume} download={resumeHref ? '' : undefined}>Download resume</a>
                  </div>
                  {resumeNote && !resumeHref && <p style={S('margin: 0; color: #F2C27A; font-size: 13px')}>The resume download is coming soon. For now, <a href={'mailto:' + EMAIL}>email me</a> and I’ll send it over.</p>}
                  <div className="only-sm" style={S('display: flex; flex-direction: column; gap: 4px; margin-top: 10px')}>
                    {EXPERIENCE.map((x) => {
                      const on = openJob === x.org
                      return (
                        <button className="glow" key={x.org} onClick={() => toggleJob(x.org)} aria-expanded={on} style={S('display: block; width: 100%; padding: 6px 0; border: 0; background: transparent; color: #F3F3F1; text-align: left')}>
                          <span style={S('display: flex; align-items: center; gap: 12px')}>
                            <span style={S("flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border-radius: 4px; overflow: hidden; font-family: 'Space Grotesk', sans-serif; font-weight: 700; color: #3FD0B0; background: " + (x.logo ? x.bg : '#1A2A27'))}>
                              {x.logo ? <img src={x.logo} alt={x.org + ' logo'} loading="lazy" style={S('width: 78%; height: 78%; object-fit: contain; display: block')} /> : x.ini}
                            </span>
                            <span style={S('flex: 1 1 auto; min-width: 0')}>
                              <span className="one" style={S('display: block; font-size: 15px; font-weight: 500')}>{x.role}</span>
                              <span className="one" style={S('display: block; font-size: 13px; color: #A9AAAF; margin-top: 2px')}>{x.org + ' · ' + x.when}</span>
                            </span>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A9AAAF" strokeWidth="2" aria-hidden="true" className="chev" style={S('flex: 0 0 auto; transform: rotate(' + (on ? 180 : 0) + 'deg)')}><path d="M6 9l6 6 6-6" /></svg>
                          </span>
                          {on && <span ref={(el) => { jobRefs.current[x.org] = el }} style={S('display: block; overflow: hidden; margin: 8px 0 4px 64px; font-size: 13px; line-height: 1.45; color: #C9CACE')}>{x.what}</span>}
                        </button>
                      )
                    })}
                  </div>
                  <Scroller className="scrollx hide-sm">
                    {EXPERIENCE.map((x) => (
                      <div key={x.org} className="card glow" style={S('flex: 0 0 196px; width: 196px; padding: 12px; box-sizing: border-box; border-radius: 8px')}>
                        {x.logo
                          ? <div style={S('position: relative; display: flex; align-items: center; justify-content: center; width: 172px; height: 172px; overflow: hidden; border-radius: 8px; box-sizing: border-box; background: ' + x.bg)}>
                              <img src={x.logo} alt={x.org + ' logo'} loading="lazy" style={S('width: ' + x.size + '; height: ' + x.size + '; object-fit: contain; display: block')} />
                              <span className="playbtn" aria-hidden="true"><PlayIcon size={22} /></span>
                            </div>
                          : <div style={S("position: relative; display: flex; align-items: center; justify-content: center; width: 172px; height: 172px; overflow: hidden; border-radius: 8px; box-sizing: border-box; background: #1A2A27; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 44px; color: #3FD0B0")}>{x.ini}<span className="playbtn" aria-hidden="true"><PlayIcon size={22} /></span></div>}
                        <div className="one" title={x.org} style={S('font-size: 16px; font-weight: 500; margin-top: 8px; height: 22px')}>{x.org}</div>
                        <div className="one" title={x.role} style={S('font-size: 14px; color: #E6E6E3; margin-top: 4px; height: 20px')}>{x.role}</div>
                        <div className="one" style={S('font-size: 14px; color: #A9AAAF; margin-top: 4px; height: 20px')}>{x.when}</div>
                        <div className="clamp4" title={x.what} style={S('font-size: 13px; color: #A9AAAF; margin-top: 6px; line-height: 1.4; height: 5.6em')}>{x.what}</div>
                      </div>
                    ))}
                  </Scroller>
                </section>

                <section id="sec-education" className="o4" aria-label="Education">
                  <h2 style={S(H2)}>Education</h2>
                  <Scroller className="scrollx">
                    {EDUCATION.map((b) => (
                      <div key={b.title} className="card glow edu" style={S('flex: 0 0 196px; width: 196px; padding: 12px; box-sizing: border-box; border-radius: 8px')}>
                        <div className="edu-logo" style={S("position: relative; display: flex; align-items: center; justify-content: center; width: 172px; height: 172px; overflow: hidden; border-radius: 8px; box-sizing: border-box; color: #FFFFFF; font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 40px; background: " + (b.bg || '#2A2340'))}>
                          {b.logo
                            ? <img src={b.logo} alt={b.sub.split(' · ')[0] + ' logo'} style={S('width: ' + (b.size || '70%') + '; height: ' + (b.size || '70%') + '; object-fit: contain; display: block')} />
                            : b.short}
                          <span className="playbtn" aria-hidden="true"><PlayIcon size={22} /></span>
                        </div>
                        <div className="clamp2" style={S('font-size: 16px; font-weight: 500; margin-top: 8px; height: 2.6em; line-height: 1.3')}>{b.title}</div>
                        <div className="clamp2" style={S('font-size: 14px; color: #A9AAAF; margin-top: 4px')}>{b.sub}</div>
                        {b.cgpa && <div style={S('font-size: 14px; color: #FFFFFF; font-weight: 500; margin-top: 4px')}>CGPA {b.cgpa}</div>}
                      </div>
                    ))}
                  </Scroller>
                </section>

                <div id="sec-toolkit" className="o3" style={S('display: flex; flex-direction: column; gap: 40px')}>
                {TOOLKIT.map((g) => (
                  <section key={g.key} aria-label={g.title}>
                    <div style={S('display: flex; align-items: baseline; justify-content: space-between; gap: 12px')}>
                      <h2 style={S(H2)}>{g.title}</h2>
                      <button className="dl-resume" data-o={'all:' + g.key} onClick={() => go({ view: 'tools', cat: g.key, q: '' })}>Show all</button>
                    </div>
                    <FitRow items={g.tools} render={(x, fit) => <ToolCard key={x.name} x={x} grid={fit} onFind={search} />} />
                  </section>
                ))}
                </div>
              </div>
            </div>
          )}

          {nav.view === 'all' && (
            <div className="pad">
              {catChips}
              <h1 style={S("font-family: 'Space Grotesk', sans-serif; font-size: 32px; margin: 32px 0 4px")}>{q ? 'Results for “' + nav.q.trim() + '”' : nav.cat ? CATS[nav.cat].name : 'All projects'}</h1>
              {grouped || (<>
              <p style={S('margin: 0; color: #A9AAAF; font-size: 14px')}>{q || nav.cat ? hits.length + (hits.length === 1 ? ' project' : ' projects') : '4 public with screens and demos, 6 built for employers and shown live in interviews'}</p>
              <div style={S('display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); margin: 16px -12px 0')}>
                {hits.map((p) => <ProjectCard key={p.id} p={p} grid onOpen={() => open(p.id)} />)}
              </div>
              {hits.length === 0 && <p style={S('color: #A9AAAF; font-size: 15px')}>Nothing matches that yet. Try agents, privacy, vision or a tool like Whisper.</p>}
              </>)}
            </div>
          )}

          {nav.view === 'tools' && (() => {
            const g = TOOLKIT.find((x) => x.key === nav.cat) || TOOLKIT[0]
            return (
              <div className="pad">
                <div style={S('display: flex; flex-wrap: wrap; gap: 8px')}>
                  {TOOLKIT.map((x) => <Chip key={x.key} sel={x.key === g.key} onClick={() => go({ view: 'tools', cat: x.key, q: '' }, true)}>{x.title}</Chip>)}
                </div>
                <h1 style={S("font-family: 'Space Grotesk', sans-serif; font-size: 32px; margin: 32px 0 4px")}>{g.title}</h1>
                <p style={S('margin: 0; color: #A9AAAF; font-size: 14px')}>{g.tools.length} tools. Tap one to see the projects that use it.</p>
                <div style={S('display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); margin: 16px -12px 0')}>
                  {g.tools.map((x) => <ToolCard key={x.name} x={x} grid onFind={search} />)}
                </div>
              </div>
            )
          })()}

          {nav.view === 'browse' && (
            <div className="pad">
              <h1 style={S("font-family: 'Space Grotesk', sans-serif; font-size: 28px; margin: 8px 0 14px")}>Search</h1>
              <label style={S('display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 12px; border-radius: 6px; background: #F3F3F1; color: #3A3B40')}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3A3B40" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                <input
                  type="search" aria-label="Search projects and tools" value={nav.q || ''}
                  onChange={(e) => go({ q: e.target.value, cat: '', view: 'browse' }, true)}
                  placeholder="A project, tool or skill"
                  style={S('flex: 1; min-width: 0; background: transparent; border: 0; outline: none; color: #08090B; font-size: 16px; font-weight: 600; font-family: inherit')}
                />
              </label>
              {grouped ? <div>{grouped}</div> : q ? (
                <div style={S('margin-top: 18px')}>
                  <p style={S('margin: 0 0 8px; color: #A9AAAF; font-size: 14px')}>{hits.length + (hits.length === 1 ? ' project' : ' projects')}</p>
                  {hits.map((p) => (
                    <button key={p.id} onClick={() => open(p.id)} className="row glow" style={S('display: flex; align-items: center; gap: 12px; width: 100%; padding: 6px 0; border: 0; border-radius: 6px; background: transparent; color: #F3F3F1; text-align: left')}>
                      <Cover p={p} size={52} font={16} />
                      <span style={S('min-width: 0')}>
                        <span className="wrapname" style={S('display: block; font-size: 15px; font-weight: 500; line-height: 1.3')}>{p.title}</span>
                        <span className="one" style={S('display: block; font-size: 13px; color: #A9AAAF; margin-top: 2px')}>{(p.pub ? 'Public · ' : 'Private · ') + CATS[p.cat].name}</span>
                      </span>
                    </button>
                  ))}
                  {hits.length === 0 && <p style={S('color: #A9AAAF; font-size: 15px')}>Nothing matches that yet. Try agents, privacy, vision or a tool like Whisper.</p>}
                </div>
              ) : (
                <>
                  <h2 style={S('font-size: 16px; margin: 22px 0 10px')}>Try</h2>
                  <div className="chips" style={S('display: flex; flex-wrap: wrap; gap: 8px')}>
                    {['LangGraph', 'Privacy', 'RAG', 'YOLOv11', 'Public'].map((t) => <Chip key={t} onClick={() => go({ q: t, cat: '', view: 'browse' }, true)}>{t}</Chip>)}
                  </div>
                  <h2 style={S('font-size: 16px; margin: 22px 0 10px')}>Browse all</h2>
                  <div style={S('display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px')}>
                    {browseTiles.map((t) => (
                      <button key={t.label} onClick={t.go} className="tile glow" style={S('position: relative; height: 98px; overflow: hidden; padding: 10px 12px; border: 0; border-radius: 6px; text-align: left; color: #FFFFFF; font-size: 15px; font-weight: 700; line-height: 1.2; background: ' + t.color)}>
                        <span style={S('position: relative; z-index: 1; display: block; max-width: 70%')}>{t.label}</span>
                        <span aria-hidden="true" style={S("position: absolute; right: -14px; bottom: -6px; width: 66px; height: 66px; transform: rotate(25deg); display: flex; align-items: center; justify-content: center; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.35); font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 20px; border-radius: " + (t.round ? '50%' : '4px') + '; background: ' + (t.bg || '#1F1F1F'))}>
                          {t.img ? <img src={t.img} alt="" loading="lazy" style={S('width: ' + (t.round || t.contain ? '58%' : '100%') + '; height: ' + (t.round || t.contain ? '58%' : '100%') + '; object-fit: ' + (t.round || t.contain ? 'contain' : 'cover') + '; object-position: top left; display: block')} /> : t.ini}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {isDetail && (
            <div>
              <div className="phero" style={S('background: ' + (heroImg ? '#101114' : 'radial-gradient(120% 140% at 85% 0%, ' + cc.color + ' 0%, ' + cc.color + 'AA 30%, #16171B 78%)'))}>
                <button onClick={closeProject} aria-label="Close this project" title="Close" className="pclose glow">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
                {heroImg
                  ? <button onClick={() => openZoom(heroImg, heroAlt, cp.pub || cp.coverReal ? 'Enlarged screenshot' : 'Enlarged illustration')} aria-label={cp.pub || cp.coverReal ? 'Enlarge the project screenshot' : 'Enlarge the project illustration'} title="See it larger" className="phero-bg glowi" style={S('position: absolute; inset: 0; padding: 0; border: 0; background: transparent; cursor: zoom-in')}>
                      <img src={heroImg} alt="" style={S('width: 100%; height: 100%; object-fit: cover; object-position: ' + (!cp.pub && cp.coverPos ? cp.coverPos : 'center top') + '; display: block')} />
                    </button>
                  : <div aria-hidden="true" className="phero-ini" style={S("position: absolute; right: 4%; top: 50%; transform: translateY(-50%); font-family: 'Space Grotesk', sans-serif; font-weight: 700; font-size: 220px; line-height: 1; color: rgba(255,255,255,0.07); pointer-events: none")}>{cp.ini}</div>}
                <div aria-hidden="true" style={S('position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(8,9,11,0.05) 0%, rgba(8,9,11,0.25) 40%, rgba(8,9,11,0.85) 100%)')} />
                <div className="phero-in" style={S('position: relative; max-width: 900px')}>
                  <div style={S('display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; color: #F3F3F1')}>
                    <span aria-hidden="true" style={S('display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 11px; background: ' + (cp.pub ? '#3FD0B0' : '#4A4B52'))}>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={cp.pub ? '#08090B' : '#F3F3F1'} strokeWidth="3" aria-hidden="true">{cp.pub ? <path d="M5 12l5 5 9-10" /> : <path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" />}</svg>
                    </span>
                    {cp.pub ? 'Public project' : 'Private project · built for an employer'}
                  </div>
                  <h1 className="big" style={S("font-family: 'Space Grotesk', sans-serif; font-weight: 700; line-height: 1; letter-spacing: -0.02em; margin: 10px 0 14px; text-shadow: 0 2px 24px rgba(0,0,0,0.45)")}>{cp.title}</h1>
                  <p style={S('margin: 0; font-size: 16px; color: #F0F0EE; line-height: 1.5; max-width: 680px; text-shadow: 0 1px 12px rgba(0,0,0,0.5)')}>{cp.line}</p>
                  <p style={S('margin: 8px 0 0; font-size: 14px; color: #D8D9DC')}>{cc.name + ' · ' + cp.stack.length + ' tools'}</p>
                  {cp.tags && <div className="tagrow big-tags">{cp.tags.map((x) => <button key={x} type="button" className="tag glow" onClick={() => search(x)} aria-label={'Search projects tagged ' + x}>{x}</button>)}</div>}
                </div>
              </div>
              <div className="pad" style={S('padding-top: 24px')}>
                <div style={S('display: flex; flex-wrap: wrap; align-items: center; gap: 16px 24px')}>
                  {cp.pub && (
                    <button className="glow" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} style={S('width: 56px; height: 56px; border-radius: 28px; border: 0; background: #3FD0B0; display: flex; align-items: center; justify-content: center')}>
                      <PlayIcon playing={playing} size={22} />
                    </button>
                  )}
                  {cp.repo && <a className="glow" href={cp.repo} target="_blank" rel="noreferrer" style={S('display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border-radius: 20px; border: 1px solid #45464C; color: #F3F3F1; font-weight: 600; font-size: 14px; text-decoration: none')}>View the code on GitHub</a>}
                  <div style={S('flex: 1')} />
                  <button onClick={() => step(-1)} className="hov hide-sm glow" style={S('height: 40px; padding: 0 14px; border-radius: 20px; border: 0; background: #1E1F23; color: #F3F3F1; font-size: 14px')}>Previous project</button>
                  <button onClick={() => step(1)} className="hov hide-sm glow" style={S('height: 40px; padding: 0 14px; border-radius: 20px; border: 0; background: #1E1F23; color: #F3F3F1; font-size: 14px')}>Next project</button>
                </div>
                {playNote && <p style={S('margin: 10px 0 0; font-size: 13px; color: #A9AAAF')}>{playNote}</p>}
                {(cp.problem || cp.solution) && (
                  <div style={S('display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-top: 20px; max-width: 1000px')}>
                    <div style={S('background: #1A1B1F; border-radius: 10px; padding: 14px')}><div className="kicker">The problem</div><p style={S('margin: 6px 0 0; font-size: 14px; line-height: 1.5')}>{cp.problem}</p></div>
                    <div style={S('background: #1A1B1F; border-radius: 10px; padding: 14px')}><div className="kicker" style={S('color: #3FD0B0')}>What I built</div><p style={S('margin: 6px 0 0; font-size: 14px; line-height: 1.5')}>{cp.solution}</p></div>
                    {cp.result && <div style={S('background: #1A1B1F; border-radius: 10px; padding: 14px')}><div className="kicker">Result</div><p style={S('margin: 6px 0 0; font-size: 14px; line-height: 1.5')}>{cp.result}</p></div>}
                  </div>
                )}

                {cp.pub ? (
                  <div style={S('margin-top: 18px')}>
                    {cp.video && (
                      <>
                        <video
                          key={cp.id} ref={videoRef} src={cp.video} poster={cp.img} controls playsInline preload="metadata"
                          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
                          onTimeUpdate={(e) => setTime({ t: e.target.currentTime, d: e.target.duration })}
                          onLoadedMetadata={(e) => setTime({ t: 0, d: e.target.duration })}
                          style={S('width: 100%; max-width: 1000px; max-height: 560px; border-radius: 8px; display: block; background: #000000; margin-bottom: 8px')}
                        />
                        <p style={S('font-size: 13px; color: #A9AAAF; margin: 0 0 24px')}>Short demo video, from the project's public repo</p>
                      </>
                    )}
                    {stepsOn && <HowItWorks steps={cp.steps} shots={shots} cur={playing ? si : -1} onZoom={openZoom} />}
                    {!stepsOn && shots.length > 1 && (
                      <div className="scrollx snap only-sm">
                        {shots.map((x, k) => (
                          <button className="glowi" key={x.label} onClick={() => openZoom(x.src, x.alt, 'Enlarged screenshot')} aria-label={'Enlarge screenshot ' + (k + 1) + ': ' + x.label} style={S('flex: 0 0 82%; max-width: 340px; padding: 0 6px; border: 0; background: transparent; color: #A9AAAF; text-align: left; cursor: zoom-in')}>
                            <img src={x.src} alt={x.alt} loading="lazy" style={S('width: 100%; aspect-ratio: 16 / 10; object-fit: cover; object-position: top left; border-radius: 8px; display: block; background: #0B0F1C')} />
                            <span className="one" style={S('display: block; font-size: 12px; margin-top: 6px')}>{(k + 1) + ' of ' + shots.length + ' · ' + x.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {!stepsOn && (shots.length ? shots[si].src : cp.img) && (
                      <div className={shots.length > 1 ? 'hide-sm' : ''}>
                        <button className="glowi" onClick={() => openZoom(shots.length ? shots[si].src : cp.img, shots.length ? shots[si].alt : cp.imgAlt, 'Enlarged screenshot')} aria-label="Enlarge this screenshot" title="See it larger" style={S('display: block; width: 100%; max-width: 1000px; padding: 0; border: 0; border-radius: 10px; background: transparent; cursor: zoom-in')}>
                          <img ref={mainShot} src={shots.length ? shots[si].src : cp.img} alt={shots.length ? shots[si].alt : cp.imgAlt} style={S('width: 100%; border-radius: 10px; display: block; background: #0B0F1C')} />
                        </button>
                        <p style={S('font-size: 13px; color: #A9AAAF; margin: 6px 0 0')}>{shots.length ? (si + 1) + ' of ' + shots.length + ': ' + shots[si].alt : cp.imgCaption}</p>
                        {shots.length > 1 && (
                          <div style={S('display: flex; align-items: center; gap: 8px; margin-top: 10px; max-width: 1000px')}>
                            <button onClick={() => pickShot((si - 1 + shots.length) % shots.length, { dir: -1 })} className="hov glow" aria-label="Previous screenshot" style={S('flex: 0 0 44px; height: 44px; border-radius: 22px; border: 0; background: #1E1F23; color: #F3F3F1; font-size: 18px')}>‹</button>
                            <div className="strip" style={S('display: flex; gap: 8px; overflow-x: auto; flex: 1 1 auto; padding-bottom: 4px')}>
                              {shots.map((x, k) => (
                                <button className="glowi" key={x.label} onClick={(e) => pickShot(k, { rect: e.currentTarget.getBoundingClientRect() })} aria-label={x.label} title={x.label} style={S('flex: 0 0 120px; padding: 0; border-radius: 8px; overflow: hidden; background: #0B0F1C; border: 2px solid ' + (k === si ? '#3FD0B0' : 'transparent'))}>
                                  <img src={x.src} alt="" loading="lazy" style={S('width: 100%; aspect-ratio: 16 / 9; object-fit: cover; object-position: top left; display: block')} />
                                </button>
                              ))}
                            </div>
                            <button onClick={() => pickShot((si + 1) % shots.length, { dir: 1 })} className="hov glow" aria-label="Next screenshot" style={S('flex: 0 0 44px; height: 44px; border-radius: 22px; border: 0; background: #1E1F23; color: #F3F3F1; font-size: 18px')}>›</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={S('margin-top: 18px; max-width: 720px; background: #1A1B1F; border-radius: 10px; padding: 16px; display: flex; gap: 14px; align-items: flex-start')}>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#C9CACE" strokeWidth="2" aria-hidden="true" style={S('flex: 0 0 auto')}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                    <div>
                      <div style={S('font-weight: 600; font-size: 15px')}>Built for an employer, so the code and screens stay private</div>
                      <p style={S('margin: 6px 0 0; color: #C9CACE; font-size: 14px; line-height: 1.5')}>Open to High Level Walkthrough in Person</p>
                    </div>
                  </div>
                )}
                <h2 style={S('font-size: 16px; margin: 24px 0 10px')}>Built with</h2>
                <Scroller className="scrollx snap">
                  {cp.stack.map((x) => <ToolCard key={x} x={stackTool(x)} onFind={search} />)}
                </Scroller>
              </div>
            </div>
          )}
          </div>
        </main>

        {/* RIGHT: the chatbot comes in phase 2 */}
        {!chatOpen && (
          <aside className="chat-rail glow" aria-label="Ask my AI, collapsed" onClick={toggleChat}>
            <button onClick={(e) => { e.stopPropagation(); toggleChat() }} aria-label="Open Ask my AI" title="Open Ask my AI" className="chat-handle glow">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <span className="rail-label" aria-hidden="true">Ask my AI</span>
            <button onClick={(e) => { e.stopPropagation(); toggleChat() }} aria-label="Open Ask my AI" title="Open Ask my AI" className="rail-star">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="#08090B" aria-hidden="true"><path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z" /><path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></svg>
            </button>
          </aside>
        )}
        {chatOpen && (
          <aside ref={chatRef} className="side-right" aria-label="Ask my AI, coming soon" style={S('position: relative; background: #121316; border-radius: 8px; padding: 16px 16px 16px 30px; overflow-y: auto; min-height: 0; flex-direction: column; display: flex')}>
            <button onClick={toggleChat} aria-label="Collapse Ask my AI" title="Collapse" className="chat-handle glow">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
            {chatBody((fn) => fn())}
          </aside>
        )}
      </div>

      {/* BOTTOM: player bar steps through projects */}
      <footer aria-label="Now playing" className="player">
        <button onClick={() => open(nav.cur)} className="hov now glow" style={S('display: flex; align-items: center; gap: 12px; min-width: 0; justify-self: start; width: fit-content; max-width: 100%; padding: 6px 14px 6px 6px; border: 0; border-radius: 8px; background: transparent; color: #F3F3F1; text-align: left')}>
          <Cover p={cp} size={56} font={16} />
          <span style={S('min-width: 0')}>
            <span className="wrapname" style={S('display: block; font-weight: 600; font-size: 14px; line-height: 1.3')}>{cp.title}</span>
            <span className="one" style={S('display: block; font-size: 12px; color: #A9AAAF')}>{cc.name}</span>
          </span>
        </button>
        <div style={S('display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 0')}>
          <div style={S('display: flex; align-items: center; gap: 16px')}>
            <button onClick={() => open(ids[Math.floor(Math.random() * ids.length)])} aria-label="Open a random project" className="hov hide-sm glow" style={S(ICONBTN)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C9CACE" strokeWidth="2" aria-hidden="true"><path d="M3 6h4l10 12h4M3 18h4l3-3.6M14 9.6L17 6h4M18 3l3 3-3 3M18 15l3 3-3 3" /></svg>
            </button>
            <button onClick={() => step(-1)} aria-label="Previous project" className="hov glow" style={S(ICONBTN)}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14M19 5L9 12l10 7z" fill="#C9CACE" stroke="#C9CACE" strokeWidth="2" /></svg>
            </button>
            <button className="glow" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} style={S(ICONBTN + '; background: #F3F3F1')}>
              <PlayIcon playing={playing} size={18} />
            </button>
            <button onClick={() => step(1)} aria-label="Next project" className="hov glow" style={S(ICONBTN)}>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14M5 5l10 7-10 7z" fill="#C9CACE" stroke="#C9CACE" strokeWidth="2" /></svg>
            </button>
          </div>
          <div className="hide-sm" style={S('display: flex; align-items: center; gap: 8px; width: 100%; max-width: 722px; font-size: 12px; color: #A9AAAF')}>
            <span>{cp.video && isDetail ? fmt(time.t) : '0:00'}</span>
            <div style={S('flex: 1; height: 4px; border-radius: 2px; background: #3A3B40')}><div style={S('height: 4px; border-radius: 2px; background: #3FD0B0; width: ' + (isDetail ? progress : 0) + '%')} /></div>
            <span>{cp.pub ? cp.dur : 'Live'}</span>
          </div>
        </div>
        <div className="hide-sm" style={S('display: flex; align-items: center; justify-content: flex-end; gap: 4px')}>
          <a href={resumeHref || '#/'} onClick={onResume} download={resumeHref ? '' : undefined} aria-label="Download resume" className="hov hide-sm glow" style={S('width: 44px; height: 44px; border-radius: 22px; display: flex; align-items: center; justify-content: center')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#C9CACE" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v8M8.5 11.5L12 15l3.5-3.5" /></svg>
          </a>
          <button onClick={toggleChat} aria-label={chatOpen ? 'Hide Ask my AI' : 'Show Ask my AI'} className="hide-md glow" style={S('width: 44px; height: 44px; border-radius: 22px; border: 0; background: transparent; display: flex; align-items: center; justify-content: center')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={chatOpen ? '#3FD0B0' : '#C9CACE'} strokeWidth="2" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /></svg>
          </button>
        </div>
      </footer>

      {/* Phones: a tab bar at the bottom, like the app's */}
      <nav className="tabs only-sm" aria-label="Main">
        {TABS.map(([key, label, d, fn]) => (
          <button key={key} onClick={fn} aria-current={tabOn === key ? 'page' : undefined} style={S('display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border: 0; background: transparent; font-size: 11px; font-weight: ' + (tabOn === key ? 700 : 500) + '; color: ' + (tabOn === key ? '#FFFFFF' : '#A9AAAF'))}>
            <Icon d={d} size={24} />{label}
          </button>
        ))}
        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={S('display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 11px; font-weight: 500; color: #A9AAAF; text-decoration: none')}>
          <Icon d={ICON.whatsapp} size={24} />WhatsApp
        </a>
      </nav>

      {/* Phones and tablets: a floating star opens Ask my AI as a sheet */}
      {!sheet && (
        <button ref={fabRef} onClick={openSheet} aria-label="Open Ask my AI" title="Ask my AI" className="ai-fab">
          <svg className="rail-beam fab-beam" aria-hidden="true">
            {BEAM.map((b, i) => <circle key={i} cx="50%" cy="50%" r="50%" pathLength="100" style={{ strokeOpacity: b.a, strokeDasharray: `${BEAM_SEG + 0.2}px ${100 - BEAM_SEG - 0.2}px`, animationDelay: `${((b.o / 100) - 1) * BEAM_LAP}s` }} />)}
          </svg>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="#08090B" aria-hidden="true"><path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z" /><path d="M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></svg>
        </button>
      )}
      {sheet && (
        <div ref={sheetRef} role="dialog" aria-modal="true" aria-label="Ask my AI" className="ai-sheet">
          <div className="ai-sheet-top" onPointerDown={dragStart} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
            <span className="ai-grab" aria-hidden="true" />
            <button className="glow" onClick={() => closeSheet()} onPointerDown={(e) => e.stopPropagation()} aria-label="Close Ask my AI" autoFocus style={S('position: absolute; top: 10px; right: 12px; width: 40px; height: 40px; border: 0; border-radius: 20px; background: #1F2023; color: #F3F3F1; display: flex; align-items: center; justify-content: center')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
          </div>
          <div className="ai-sheet-body">
            {chatBody((fn) => { closeSheet().then(fn) })}
          </div>
        </div>
      )}

      {resumeView && (
        <div ref={resumeBack} role="dialog" aria-modal="true" aria-label="Resume" className="rv-back" onClick={closeResume}>
          <div className="rv-panel" onClick={(e) => e.stopPropagation()}>
            <div className="rv-bar">
              <div style={S('min-width: 0')}>
                <div style={S('font-weight: 700; font-size: 16px; color: #F3F3F1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis')}>Resume</div>
                <div style={S('font-size: 13px; color: #A9AAAF')}>Bernard Boon Yong Yeow · 2 pages</div>
              </div>
              <div style={S('display: flex; align-items: center; gap: 8px; flex: none')}>
                <a className="rv-dl" href={resumeHref} download="">Download PDF</a>
                <button className="rv-x glow" onClick={closeResume} aria-label="Close resume" autoFocus>×</button>
              </div>
            </div>
            <div className="rv-pages">
              {[1, 2].map((n) => (
                <img key={n} className="rv-page" src={import.meta.env.BASE_URL + 'resume/page-' + n + '.webp'} alt={'Resume, page ' + n} width="1445" height="1870" loading={n === 1 ? 'eager' : 'lazy'} decoding="async" />
              ))}
            </div>
          </div>
        </div>
      )}

      {zoom && (
        <div ref={zoomBack} role="dialog" aria-modal="true" aria-label={zoom.label} onClick={closeZoom} className="zoom-back" style={S('position: fixed; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(0,0,0,0.86); cursor: zoom-out')}>
          <img ref={zoomImg} src={zoom.src} alt={zoom.alt} onLoad={zoomEnter} decoding="sync" onClick={(e) => e.stopPropagation()} style={S('max-width: 100%; max-height: 100%; object-fit: contain; border-radius: 8px; box-shadow: 0 8px 48px rgba(0,0,0,0.6); cursor: default; visibility: hidden')} />
          <button ref={zoomX} className="glow" onClick={(e) => { e.stopPropagation(); closeZoom() }} aria-label="Close" autoFocus style={S('position: absolute; top: 16px; right: 16px; width: 44px; height: 44px; border: 0; border-radius: 22px; background: #1F2023; color: #F3F3F1; font-size: 22px; line-height: 1')}>×</button>
        </div>
      )}
    </div>
  )
}
