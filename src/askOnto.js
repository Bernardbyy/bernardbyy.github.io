// Ask my AI, knowledge mode: answers from the public ontology (src/data/ontology.json).
// It finds the projects, tools, workplaces, schools, tags and topics a question names, follows
// their links, and answers with only what the question asked: one or two sentences and at most
// three cards. Unlike search, it does not list everything related.
import ONTO from './data/ontology.json'

const E = Object.fromEntries(ONTO.entities.map((e) => [e.id, e]))
const out = (id, rel) => ONTO.links.filter((l) => l.from === id && (!rel || l.rel === rel)).map((l) => l.to)
const inn = (id, rel) => ONTO.links.filter((l) => l.to === id && (!rel || l.rel === rel)).map((l) => l.from)

const PROJECTS = ONTO.entities.filter((e) => e.type === 'Project').map((e) => e.id)
const key = (id) => id.split(':')[1]
const short = (org) => (org.aka && org.aka[0]) || org.name
const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1])
const names = (ids, max = 4) => {
  const n = ids.map((id) => E[id].name)
  return n.length > max ? list([...n.slice(0, max), `${n.length - max} more`]) : list(n)
}
const a = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w
const PRIVATE_NOTE = ' It was built for an employer, so its page is text only.'

// Words people use for things the ontology names differently.
const RELATED = {
  'computer vision': 'cat:vision', vision: 'cat:vision', cv: 'cat:vision', 'object detection': 'ptype:cv', image: 'cat:vision', images: 'cat:vision',
  llm: 'group:genai', llms: 'group:genai', genai: 'group:genai', 'gen ai': 'group:genai', 'generative ai': 'group:genai', 'large language model': 'group:genai', 'large language models': 'group:genai',
  chatbot: 'ptype:agent', chatbots: 'ptype:agent', assistant: 'ptype:agent', assistants: 'ptype:agent',
  agent: 'cat:agents', agents: 'cat:agents', agentic: 'cat:agents', 'multi agent': 'ptype:multi', 'multi-agent': 'ptype:multi',
  privacy: 'tag:privacy', pii: 'tag:privacy', 'personal data': 'tag:privacy', 'data protection': 'tag:privacy', masking: 'tag:privacy',
  rag: 'tag:rag', retrieval: 'tag:rag', grounding: 'tag:rag', grounded: 'tag:rag',
  speech: 'tag:speech', voice: 'tag:speech', audio: 'tag:speech', transcription: 'tag:speech', transcribe: 'tag:speech',
  governance: 'tag:governance', guardrail: 'ptype:priv', guardrails: 'ptype:priv', safety: 'ptype:priv',
  automation: 'tag:automation', automate: 'tag:automation', workflow: 'tag:automation', workflows: 'tag:automation',
  'deep learning': 'group:dl', 'neural network': 'group:dl', 'neural networks': 'group:dl', 'machine learning': 'group:dl', ml: 'group:dl',
  backend: 'group:backend', 'back end': 'group:backend', api: 'group:backend', apis: 'group:backend', deployment: 'group:backend', deploy: 'group:backend', cloud: 'ptype:arch',
  'side project': 'cat:extra', 'side projects': 'cat:extra', 'personal project': 'cat:extra', 'personal projects': 'cat:extra', hobby: 'cat:extra',
  'full stack': 'ptype:app', 'full-stack': 'ptype:app', 'web app': 'ptype:app', frontend: 'ptype:app', 'front end': 'ptype:app',
  benchmark: 'ptype:bench', benchmarks: 'ptype:bench', evals: 'ptype:bench', evaluation: 'ptype:bench',
}
// Shorter names people use for the projects.
const PROJECT_AKA = {
  boondly: ['boondly'], meetingai: ['meeting notetaker', 'notetaker', 'note taker', 'meetingai', 'meeting ai', 'meeting minutes'],
  docsanitizer: ['pii redaction', 'docsanitizer', 'doc sanitizer', 'sanitizer', 'redaction'], reporting: ['data analyst', 'reporting agent', 'reporting agents'],
  helpdesk: ['helpdesk', 'help desk', 'manual helpdesk'], jev: ['decision models', 'decision model', 'jevexperiment', 'jev'],
  landmark: ['ekyc', 'e kyc', 'document detector', 'landmark detection'], propertylead: ['property lead', 'property agent', 'lead agent'],
  platform: ['enterprise ai platform', 'ai platform'], floorplan: ['floor plan', 'floorplan', 'floor plans'],
}
const GENERIC_AKA = new Set(['education', 'school', 'experience', 'work', 'side'])
const EDU_WORDS = /\b(study|studied|studies|education|degree|degrees|university|uni|college|school|schools|cgpa|gpa|graduat\w*|diploma|qualification\w*|academic\w*)\b/
const WORK_WORDS = /\b(job|jobs|work|worked|working|career|experience|experiences|employer\w*|compan(y|ies)|role|roles|position|current\w*|now)\b/
const TOOLS_WORDS = /\b(stack|tools?|tech|technolog\w*|built with|made with|use[sd]?|using|framework\w*|librar\w*|language\w*)\b/
const WHERE_WORDS = /\b(where|which company|what company|employer|built at|for whom|who for|client)\b/

const norm = (s) => ' ' + String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '

// Every way of naming something, longest first, so "azure openai" wins over "azure".
const INDEX = (() => {
  const rows = []
  for (const e of ONTO.entities) {
    if (['Role', 'Qualification'].includes(e.type)) continue
    rows.push({ id: e.id, n: norm(e.name) })
    for (const a of e.aka || []) if (!GENERIC_AKA.has(a.toLowerCase())) rows.push({ id: e.id, n: norm(a) })
  }
  for (const [w, id] of Object.entries(RELATED)) if (E[id]) rows.push({ id, n: norm(w) })
  for (const [k, ws] of Object.entries(PROJECT_AKA)) if (E['project:' + k]) for (const w of ws) rows.push({ id: 'project:' + k, n: norm(w) })
  return rows.filter((r) => r.n.trim().length > 1).sort((a, b) => b.n.length - a.n.length)
})()

// One-letter slips in longer single words ("langgrph", "pytorh") still find the tool.
const dist1 = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0; let j = 0; let e = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue }
    if (++e > 1) return false
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++ }
  }
  return e + (a.length - i) + (b.length - j) <= 1
}

export function findEntities(text) {
  const t = norm(text)
  const taken = []
  const hits = []
  for (const r of INDEX) {
    let from = 0
    for (;;) {
      const at = t.indexOf(r.n, from)
      if (at < 0) break
      const end = at + r.n.length
      if (!taken.some(([a, b]) => at < b - 1 && end - 1 > a)) {
        taken.push([at, end])
        if (!hits.some((h) => h.id === r.id)) hits.push({ id: r.id, at })
      }
      from = at + 1
    }
  }
  if (!hits.length) {
    const words = t.trim().split(' ').filter((w) => w.length >= 5)
    for (const w of words) {
      const r = INDEX.find((x) => !x.n.trim().includes(' ') && x.n.trim().length >= 5 && dist1(w, x.n.trim()))
      if (r && !hits.some((h) => h.id === r.id)) hits.push({ id: r.id, at: t.indexOf(w) })
    }
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.id)
}

// Projects that a named thing points to.
function projectsOf(id) {
  const e = E[id]
  if (!e) return []
  if (e.type === 'Project') return [id]
  if (e.type === 'Tool') return inn(id, 'uses')
  if (e.type === 'Organization') return inn(id, 'built_at')
  if (e.type === 'Tag') return inn(id, 'tagged')
  if (e.type === 'Category') return inn(id, 'in_category')
  if (e.type === 'ProjectType') return inn(id, 'is_a')
  if (e.type === 'ToolGroup') { const tools = inn(id, 'in_group'); return PROJECTS.filter((p) => out(p, 'uses').some((t) => tools.includes(t))) }
  return []
}
// Public projects first, then the order the site shows them in.
const rank = (ids) => [...new Set(ids)].sort((a, b) => (E[a].vis === 'public' ? 0 : 1) - (E[b].vis === 'public' ? 0 : 1) || PROJECTS.indexOf(a) - PROJECTS.indexOf(b))
const card = (id) => {
  const e = E[id]
  if (e.type === 'Project') return { label: 'Open ' + e.name, to: { p: key(id) } }
  if (e.type === 'Tool') return { label: e.name, to: { tool: e.name } }
  if (e.type === 'Organization') return { label: e.name, to: { org: id } }
  if (e.type === 'Category') return { label: e.name, to: { cat: key(id) } }
  if (e.type === 'ToolGroup') return { label: e.name, to: { tools: key(id) } }
  return null
}
const toolsOf = (p) => out(p, 'uses').filter((t) => E[t] && E[t].name !== 'Python')
const roleAt = (org) => { const r = inn(org, 'at')[0]; return r ? E[r] : null }

function education() {
  const q = ONTO.entities.filter((e) => e.type === 'Qualification')
  const [a, b] = q
  const school = (x) => E[out(x.id, 'from')[0]]
  const line = (x) => `${x.name} at ${school(x).name}${x.when ? ` (${x.when})` : ''}${x.cgpa ? `, CGPA ${x.cgpa}` : ''}`
  return { text: `Bernard holds a **${a.name}** from ${school(a).name} (${a.when}), CGPA ${a.cgpa}.` + (b ? ` Before that, a ${line(b)}.` : ''), links: [{ label: 'See Education', to: { jump: 'education' } }] }
}
function experience() {
  const roles = ONTO.entities.filter((e) => e.type === 'Role')
  const at = (r) => short(E[out(r.id, 'at')[0]])
  const [now, ...before] = roles
  return {
    text: `Bernard is ${a(now.name).replace(now.name, '**' + now.name + '**')} at ${at(now)} (${now.when}).` + (before.length ? ` Before that: ${list(before.slice(0, 2).map((r) => `${r.name} at ${at(r)}`))}.` : ''),
    links: [{ label: 'See Experience', to: { jump: 'experience' } }],
  }
}
function aboutProject(p, q) {
  const e = E[p]
  const tools = toolsOf(p)
  const org = out(p, 'built_at')[0]
  const role = org && roleAt(org)
  if (WHERE_WORDS.test(q)) {
    return { text: org ? `**${e.name}** was built at ${E[org].name}, where Bernard ${role && role.when.includes('now') ? 'is' : 'was'} ${role ? a(role.name) : 'on the team'}.` : `**${e.name}** is one of Bernard's side projects.`, links: [card(p), org && card(org)].filter(Boolean) }
  }
  if (TOOLS_WORDS.test(q)) return { text: `**${e.name}** is built with ${names(tools, 6)}.`, links: [card(p)] }
  return { text: `**${e.name}**: ${e.summary}` + (tools.length ? ` Built with ${names(tools.slice(0, 3), 3)}.` : '') + (e.vis === 'listed' ? PRIVATE_NOTE : ''), links: [card(p)] }
}

// Returns a list of replies ({ text, links }), or null when nothing in the ontology fits.
export function askOnto(raw) {
  const q = norm(raw)
  const ids = findEntities(raw)
  const projects = ids.filter((i) => E[i].type === 'Project')
  const schools = ids.filter((i) => E[i].type === 'Organization' && E[i].kind === 'school')
  const employers = ids.filter((i) => E[i].type === 'Organization' && E[i].kind !== 'school')
  const filters = ids.filter((i) => ['Tool', 'Tag', 'Category', 'ProjectType', 'ToolGroup'].includes(E[i].type))

  if (schools.length || (EDU_WORDS.test(q) && !projects.length && !filters.length)) return [education()]

  // A project, possibly with a tool: "does the HelpDesk use LangGraph?"
  if (projects.length) {
    const p = projects[0]
    const tool = filters.find((f) => E[f].type === 'Tool')
    if (tool) {
      const yes = out(p, 'uses').includes(tool)
      return [{ text: yes ? `Yes. **${E[p].name}** uses ${E[tool].name}.` : `No, **${E[p].name}** doesn't use ${E[tool].name}. It's built with ${names(toolsOf(p), 4)}.`, links: [card(p)] }]
    }
    return projects.slice(0, 2).map((x) => aboutProject(x, q))
  }

  // A workplace, maybe narrowed by a tool or topic: "what did he do at E-Genting with LangGraph?"
  if (employers.length) {
    const org = employers[0]
    const role = roleAt(org)
    let set = projectsOf(org)
    const narrowed = filters.length ? set.filter((p) => filters.every((f) => projectsOf(f).includes(p))) : set
    if (filters.length) {
      const what = list(filters.map((f) => E[f].name))
      if (!narrowed.length) return [{ text: `None of Bernard's projects at ${short(E[org])} use ${what}.`, links: [card(org)] }]
      return [{ text: `At ${short(E[org])}, ${what} went into ${names(rank(narrowed))}.`, links: rank(narrowed).slice(0, 3).map(card) }]
    }
    set = rank(set)
    const did = role ? `Bernard ${role.when.includes('now') ? 'is' : 'was'} ${a(role.name).replace(role.name, '**' + role.name + '**')} at ${E[org].name} (${role.when}).` : `Bernard worked at ${E[org].name}.`
    return [{ text: did + (set.length ? ` He built ${names(set)} there.` : role && role.summary ? ' ' + role.summary : ''), links: set.length ? set.slice(0, 3).map(card) : [card(org)] }]
  }

  // Tools and topics: projects that match all of them; if none match all, say so and show each.
  if (filters.length) {
    const sets = filters.map((f) => projectsOf(f))
    const both = sets.reduce((a, s) => a.filter((p) => s.includes(p)))
    const what = list(filters.map((f) => E[f].name))
    if (filters.length === 1 && E[filters[0]].type === 'ToolGroup') {
      const g = filters[0]
      const tools = inn(g, 'in_group').filter((t) => inn(t, 'uses').length).sort((a, b) => inn(b, 'uses').length - inn(a, 'uses').length)
      return [{ text: `In ${E[g].name}, Bernard has used ${names(tools, 5)} in his projects.`, links: [card(g)] }]
    }
    if (both.length) {
      const r = rank(both)
      const lead = filters.length === 1 && E[filters[0]].type === 'Tool'
        ? `Bernard has used **${what}** in ${r.length === 1 ? '1 project' : r.length + ' projects'}: ${names(r)}.`
        : `${r.length === 1 ? '1 project fits' : r.length + ' projects fit'} **${what}**: ${names(r)}.`
      return [{ text: lead, links: r.slice(0, 3).map(card) }]
    }
    const each = filters.slice(0, 2).map((f, i) => `${E[f].name} is in ${names(rank(sets[i]), 2) || 'no project yet'}`)
    return [{ text: `No single project uses ${what} together. ${each.join('; ')}.`, links: rank(sets.flat()).slice(0, 3).map(card) }]
  }

  if (WORK_WORDS.test(q)) return [experience()]
  return null
}

// For the chat's cards: how many projects a tool is in, and a workplace's role.
export const toolUse = (name) => { const t = ONTO.entities.find((e) => e.type === 'Tool' && e.name === name); return t ? inn(t.id, 'uses').length : 0 }
export const orgInfo = (id) => { const e = E[id]; const r = e && roleAt(id); return e ? { name: e.name, role: r ? r.name + ' · ' + r.when : (e.kind === 'school' ? 'School' : '') } : null }
