// Everything the site shows. Edit text here; the layout lives in App.jsx.
import meetingaiImg from '../assets/site/meetingai.jpg'
import ld1 from '../assets/site/landmark/ld-1-landmarks.png'
import ld2 from '../assets/site/landmark/ld-2-occluded.png'
import ld3 from '../assets/site/landmark/ld-3-template.png'
import ld4 from '../assets/site/landmark/ld-4-results.png'
import jevImg from '../assets/site/jevexperiment-speed.jpg'
import b1 from '../assets/site/boondly/01-analytics-dashboard.jpg'
import b2 from '../assets/site/boondly/02-contacts-import.jpg'
import b3 from '../assets/site/boondly/03-lead-search.jpg'
import b4 from '../assets/site/boondly/04-companies.jpg'
import b5 from '../assets/site/boondly/05-kanban-board.jpg'
import b6 from '../assets/site/boondly/06-email-template.jpg'
import b7 from '../assets/site/boondly/07-email-thread.jpg'
import b8 from '../assets/site/boondly/08-ai-assistant.jpg'
import b9 from '../assets/site/boondly/09-response-sla-settings.jpg'
import tarumtLogo from '../assets/site/edu/tarumt-crest.png'
import psdcLogo from '../assets/site/edu/psdc-logo.png'
import phorTayLogo from '../assets/site/edu/phor-tay.png'
import shihChungLogo from '../assets/site/edu/shih-chung.png'
import gentingLogo from '../assets/site/work/genting.png'
import gentechLogo from '../assets/site/work/gentech.png'
import innov8tifLogo from '../assets/site/work/innov8tif.png'
import inariLogo from '../assets/site/work/inari-amertron.png'
import robotsLogo from '../assets/site/work/robots2u.jpg'
import dsCover from '../assets/site/docsanitizer-cover.jpg'
import raCover from '../assets/site/reporting-cover.jpg'
import hdCover from '../assets/site/helpdesk-cover.jpg'
import plCover from '../assets/site/property-lead-cover.jpg'

const base = import.meta.env.BASE_URL

export const EMAIL = 'bernardbyy@gmail.com'
export const GITHUB = 'https://github.com/Bernardbyy'
export const LINKEDIN = 'https://www.linkedin.com/in/boon-yong-yeow/'
// Put the resume PDF in public/ with this name and the Download resume buttons start working.
export const RESUME_FILE = 'Bernard-Boon-Yong-Yeow-Resume.pdf'

export const CATS = {
  agents: { name: 'AI Agents and Assistants', short: 'Agents', color: '#2E6F8E' },
  privacy: { name: 'Enterprise Privacy and Platform', short: 'Privacy', color: '#6B4FA0' },
  vision: { name: 'Computer Vision', short: 'Vision', color: '#A0522D' },
  extra: { name: 'Side', short: 'Side', color: '#2F7D5B' },
}

// The projects that lead the Featured row.
export const FEATURED = ['boondly', 'meetingai', 'docsanitizer', 'reporting', 'helpdesk', 'jev', 'landmark', 'propertylead']

export const PROJECTS = [
  {
    id: 'boondly', tags: ['Automation', 'Productivity', 'Agents'], title: 'Boondly CRM', ini: 'BC', cat: 'extra', pub: true, dur: '9 shots',
    shots: [
      { src: b1, label: 'Analytics dashboard', alt: 'The dashboard: lead counts, reply rates and pipeline by group' },
      { src: b2, label: 'Contacts import', alt: 'Contacts imported from a CSV, with company, contact person and email' },
      { src: b3, label: 'Lead search', alt: 'Lead search by business type and area through the Places API' },
      { src: b4, label: 'Companies', alt: 'Companies found, grouped by whether their emails were found' },
      { src: b5, label: 'Kanban board', alt: 'Leads on a kanban board from New to Closed, with overdue flags' },
      { src: b6, label: 'Email template', alt: 'An email template with fields filled in per lead' },
      { src: b7, label: 'Email thread', alt: 'A lead’s email thread, sent and replied in the app' },
      { src: b8, label: 'AI assistant', alt: 'The AI assistant answering which leads are overdue' },
      { src: b9, label: 'Reply-time settings', alt: 'Settings for how fast each stage needs a reply' },
    ],
    // How it works (Dec 22, his yes): [screenshot index in shots, step]. Shown on the project page in place of the gallery.
    steps: [
      [2, 'Search Google Places for local businesses by type and area, such as clinics in Kuala Lumpur.'],
      [3, 'The tool visits each company’s website and pulls its contact email. Companies where no email turned up are kept apart, ready to try again.'],
      [1, 'Import the leads you already have from a CSV file. They join the companies you found in one contact list.'],
      [4, 'Each lead moves across a board from New to Contacted, Replied and Closed. Leads waiting too long for a reply are flagged in red.'],
      [8, 'Set how fast each stage needs an answer, for example a new lead within 8 hours. These limits decide which leads get flagged.'],
      [5, 'Write an email template that fills in each company’s name, then send it to a whole group from your own Gmail.'],
      [6, 'Replies come back into the CRM, so the whole conversation with each lead sits in one place.'],
      [0, 'The dashboard shows how many companies were found, how many emails were collected, and where every lead stands.'],
      [7, 'Ask the AI assistant about your leads in plain words, such as which ones are overdue, and it answers from the CRM’s own data.'],
    ],
    line: 'Find leads, reach out and track replies in one place.',
    problem: 'Small sales teams find leads by hand, copy contacts into sheets and lose track of who replied.',
    solution: 'A CRM that finds businesses through the Places API, pulls their emails and runs Gmail campaigns, with an AI assistant you can ask about the data.',
    stack: ['FastAPI', 'React', 'Recharts', 'LangGraph', 'Places API', 'Gmail API'],
  },
  {
    id: 'meetingai', tags: ['Privacy', 'Productivity', 'Speech'], title: 'AI Meeting Notetaker', aka: 'MeetingAI', ini: 'MN', cat: 'agents', pub: true, dur: '0:32',
    video: base + 'videos/meetingai-promo.mp4', repo: 'https://github.com/Bernardbyy/MeetingAI',
    img: meetingaiImg, imgAlt: 'The app window: a record button, a five-step pipeline from Recording to Minutes ready, and a Stays on this machine badge', imgCaption: 'The real app, run on sample data',
    line: 'Meeting minutes, written on your own laptop.',
    problem: 'Nobody wants to take the minutes, and cloud note-takers send meeting audio to someone else’s servers.',
    solution: 'A Windows app that records both sides of a call, transcribes it live and writes the minutes with three local AI models. Nothing leaves the laptop.',
    stack: ['Python', 'Whisper', 'Ollama', 'Qwen', 'pyannote'],
  },
  { id: 'docsanitizer', tags: ['Privacy', 'Governance'], title: 'PII Redaction Sanitizer', aka: 'DocSanitizer', ini: 'PR', cat: 'privacy', pub: false, cover: dsCover, coverAlt: 'An illustration of the masking step with made-up sample text: personal details in the input are replaced by tags such as PERSON and CREDIT_CARD in the output, with a findings table below. Not a screenshot of the real tool', line: 'Finds and masks personal data in documents before they reach public AI tools, keeping the original file format.', stack: ['Python', 'Microsoft Presidio', 'spaCy'] },
  { id: 'reporting', tags: ['Insights', 'Efficiency', 'Governance', 'Agents'], title: 'AI Data Analyst', aka: 'AI Reporting Agents', ini: 'DA', cat: 'agents', pub: false, cover: raCover, coverAlt: 'A look-alike of the reporting chat with made-up figures: asked how each branch performed, the agent queries the database, calls the visualization agent and answers with a bar chart comparing two shops. Not a screenshot of the real tool', line: 'A team of agents that answers business questions in chat with tables and charts, behind input and output guardrails.', stack: ['Python', 'LangGraph', 'LangSmith'] },
  { id: 'helpdesk', tags: ['Efficiency', 'Productivity', 'Agents', 'RAG'], title: 'AI HelpDesk Support', aka: 'Manual HelpDesk', ini: 'HS', cat: 'agents', pub: false, cover: hdCover, coverAlt: 'A look-alike of the guidebook assistant with a made-up manual: asked how to set a reorder point, the agent browses the stock settings chapter and answers with the formula, steps, a worked example and the section it cited. Not a screenshot of the real tool', line: 'A support assistant that answers only from the product manual and cites every section it used: 98 to 100% retrieval hit rate on a 50-question test.', stack: ['Python', 'FastAPI', 'Claude', 'Next.js', 'LangGraph', 'RAG', 'Langfuse'] },
  {
    id: 'jev', tags: ['Governance', 'Efficiency'], title: 'Decision Models Experiment', aka: 'JevExperiment', ini: 'DM', cat: 'extra', pub: true, dur: '0:23',
    video: base + 'videos/jevexperiment-promo.mp4', repo: 'https://github.com/Bernardbyy/JevExperiment',
    img: jevImg, imgAlt: 'Findings slide on speed: decision models answer in 0.10 to 0.44 seconds against 1.0 to 1.4 seconds for the LLMs, with a bar chart of latency per model', imgCaption: 'From the findings deck in the public repo',
    line: 'Are small LLMs the right tool for a chatbot guardrail?',
    problem: 'A support chatbot needs an input guardrail that is accurate, fast and cheap, and most teams reach for a small LLM by default.',
    solution: 'A benchmark of three decision models against three small LLMs on 100 hand-labelled messages in Malaysian English.',
    result: 'The decision models answered in 0.10 to 0.44 seconds, against 1.0 to 1.4 seconds for the LLMs.',
    stack: ['Python', 'TypeSafe', 'Cloudflare', 'Claude', 'Gemini', 'OpenAI', 'OpenRouter'],
  },
  {
    id: 'landmark', tags: ['Efficiency', 'Automation', 'Vision'], title: 'eKYC Document Detector', aka: 'Document Landmark Detection YOLOv11', ini: 'ED', cat: 'vision', pub: true, dur: '4 shots',
    shots: [
      { src: ld1, label: 'Landmarks on an ID card', alt: 'A sample MyKad with its landmarks labelled: IC number, chip, name, address, flag, MSC logo, ghost image, photo and hibiscus. Faces blurred' },
      { src: ld2, label: 'A thumb over the card', alt: 'A MyKad held with a thumb covering part of the card, the kind of occlusion the model had to catch. Personal details blurred' },
      { src: ld3, label: 'Card layout with fields blanked', alt: 'A MyKad with its personal fields blanked out, leaving the fixed design the landmarks come from' },
      { src: ld4, label: 'Results', alt: 'Before and after bars: inference 808 ms to 99 ms, false rejection rate 0.226 to 0.125, false acceptance rate 0.0166 to 0.0123, F1 0.790 to 0.869, mAP 0.220 to 0.660' },
    ],
    line: 'Spot the key parts of an ID card in a tenth of a second, and fail fast when a thumb covers them.',
    problem: 'An eKYC system checked ID documents with template matching, which was slow and heavy on compute. It also had to reject a card quickly when a landmark was blocked, with little training data to learn from.',
    solution: 'A YOLOv11-Nano detector, tuned and partly frozen, trained on images with synthetic stripe occlusions, then checked by box size and position after detection. It runs as a Falcon REST API in Docker, across 7 document types from 6 countries.',
    result: 'Inference went from 808 ms to 99 ms, false rejections fell 45% (0.226 to 0.125), false acceptances fell 26%, F1 rose from 0.790 to 0.869 and mAP from 0.220 to 0.660.',
    stack: ['Python', 'PyTorch', 'YOLOv11', 'Docker', 'Falcon'],
  },
  { id: 'propertylead', tags: ['Automation', 'Agents', 'Human-in-the-loop'], title: 'Property Lead Agent', ini: 'PL', cat: 'agents', pub: false, cover: plCover, coverReal: true, coverPos: 'center 62%', coverAlt: 'A real chat with the agent on WhatsApp: the lead asks to meet, the agent offers visiting hours, asks for an email and confirms a Saturday 3 PM visit to the sales gallery. The developer, address, email and map link are blurred', line: 'Replies to property leads in seconds, takes their details and books a showroom visit with a human agent.', stack: ['LangGraph', 'LangSmith', 'Gemini', 'ChatGPT', 'n8n'] },
  { id: 'platform', tags: ['Governance', 'Privacy', 'Efficiency', 'RAG'], title: 'Enterprise AI Platform', ini: 'AP', cat: 'privacy', pub: false, line: 'Architecture for a governed AI platform on Azure, with Entra ID sign-in, API Management metering, Key Vault secrets and full tracing.', stack: ['Azure', 'Azure OpenAI', 'API Management', 'Azure AI Search', 'Entra ID', 'Document Intelligence', 'Key Vault', 'Azure Monitor'] },
  { id: 'floorplan', tags: ['Efficiency', 'Automation', 'Vision', 'Human-in-the-loop'], title: 'Floor-plan Editor', ini: 'FP', cat: 'vision', pub: false, line: 'Turns a CAD floor plan into labelled slot banks and tables, with auto-drafting from templates.', stack: ['Python', 'OpenCV', 'PyMuPDF', 'NumPy', 'JavaScript'] },
]

export const NUMBERS = [
  { value: '98–100%', label: 'retrieval hit rate on a 50-question test', id: 'helpdesk' },
  { value: '808 → 99 ms', label: 'inference time per ID document', id: 'landmark' },
  { value: '45%', label: 'fewer false rejections', id: 'landmark' },
  { value: '0.10–0.44 s', label: 'guardrail decisions, against 1.0 to 1.4 s for small LLMs', id: 'jev' },
]


export const EXPERIENCE = [
  { org: 'E-Genting Sdn. Bhd.', ini: 'EG', logo: gentingLogo, bg: '#FFFFFF', size: '86%', role: 'Junior AI Engineer', when: 'Feb 2026 – now', what: 'Built 2 production AI reporting agents (LangGraph, FastAPI) that answer executives’ business questions in chat, with tables and charts.' },
  { org: 'GenTech Sdn. Bhd.', ini: 'GT', logo: gentechLogo, bg: '#14213D', size: '80%', role: 'Solution Consultant', when: 'Sep 2025 – Feb 2026', what: 'Built conversational and multi-agent AI for real estate and business automation: lead qualification, scheduling and sales, with n8n, LangGraph and LangSmith.' },
  { org: 'Innov8tif Solutions Sdn. Bhd.', ini: 'I8', logo: innov8tifLogo, bg: '#FFFFFF', size: '66%', role: 'AI Engineer Intern', when: 'Nov 2024 – May 2025', what: 'Shipped YOLOv11 document landmark detection, 8.2x faster across 7 document types, plus a screen-spoof detector with XGBoost.' },
  { org: 'Robot2U Robotics', ini: 'R2', logo: robotsLogo, bg: '#1C4450', size: '100%', role: 'LEGO EV3 Robotics Trainer, part time', when: 'Jan 2021 – May 2024', what: 'Taught students the basics of robotics with LEGO Mindstorms EV3, mixing theory with hands-on sessions.' },
  { org: 'Inari', ini: 'IN', logo: inariLogo, bg: '#FFFFFF', size: '70%', role: 'Test Equipment Technician Intern', when: 'Jul – Dec 2021', what: 'Ran daily calibration checks on automated test equipment and fixed it when checks failed.' },
]

export const EDUCATION = [
  { short: 'BSc', title: 'Bachelor in Data Science (Honours), with Distinction', sub: 'TAR UMT Penang · 2025', cgpa: '3.94', logo: tarumtLogo, bg: '#FFFFFF', size: '62%' },
  { short: 'Dip', title: 'Diploma in Mechatronics Engineering', sub: 'Penang Skills Development Centre · 2021', cgpa: '3.58', logo: psdcLogo, bg: '#FFFFFF', size: '80%' },
  { short: 'PT', title: 'Sijil Pelajaran Malaysia (SPM)', sub: 'SMJK (C) Phor Tay', logo: phorTayLogo, bg: '#FFFFFF', size: '74%' },
  { short: 'SC', title: 'Primary education', sub: 'SJK(C) Shih Chung', logo: shihChungLogo, bg: '#FFFFFF', size: '74%' },
]

// Toolkit rows on the home page, in order. Each tool: name, logo file in src/assets/site/tools,
// a short grey label, and (optional) the word to search projects with.
const toolIcons = import.meta.glob('../assets/site/tools/*.{svg,png}', { eager: true, import: 'default' })
const icon = (f) => toolIcons['../assets/site/tools/' + f + '.svg'] || toolIcons['../assets/site/tools/' + f + '.png']
// Circle colour behind each logo: the brand colour where the logo is white, a pale tint where it is in colour.
const BG = {
  langgraph: '#1C3C3C', langchain: '#1C3C3C', langsmith: '#2F6F6A', langfuse: '#EAF2FF', crewai: '#FFE4E1', n8n: '#FDE7EE', rag: '#EFE9FF',
  openai: '#10A37F', claude: '#F5EFE6', gemini: '#E8F0FE', ollama: '#4B5563', openrouter: '#25272D', typesafe: '#7C3AED',
  pytorch: '#FDE9E4', huggingface: '#FFF4CC', ultralytics: '#0B1F5C', opencv: '#E8F3FF', scikitlearn: '#FDF0E3', whisper: '#10A37F', pyannote: '#25272D',
  python: '#E8F1FA', fastapi: '#E0F4F2', docker: '#E3F4FB', azure: '#E5F1FB', googlecloud: '#F1F3F4', cloudflare: '#FEF0E3',
  git: '#FDE8E3', nextjs: '#EDEDED', react: '#20232A', javascript: '#FFF7CC',
  pandas: '#150458', duckdb: '#FFF000', mysql: '#00546B', kafka: '#E9E7F2', presidio: '#ECE6F7',
  pymupdf: '#FFF1E6', spacy: '#E6F6FC', qwen: '#ECEEFF', recharts: '#E7F2FA',
  'entra-id': '#E5F1FB', 'document-intelligence': '#E5F1FB', 'key-vault': '#E5F1FB', 'azure-monitor': '#E5F1FB',
  'azure-openai': '#E5F1FB', 'api-management': '#E5F1FB', 'azure-ai-search': '#E5F1FB',
  numpy: '#E6EEF3', falcon: '#FFF4E0', gmail: '#FFFFFF', googlemaps: '#FFFFFF',
}
// Wordmark logos (wide, no square mark) get more room in the disc.
const WIDE = new Set(['recharts', 'spacy'])
const t = (name, file, kind, find) => ({ name, icon: icon(file), wide: WIDE.has(file), bg: BG[file] || '#2A2B30', kind, find: find === undefined ? name : find })

export const TOOLKIT = [
  {
    key: 'genai', title: 'Generative AI & Agents',
    tools: [
      t('LangChain', 'langchain', 'LLM framework', ''),
      t('LangGraph', 'langgraph', 'Agent framework'),
      t('LangSmith', 'langsmith', 'Tracing and evals'),
      t('OpenAI', 'openai', 'LLM provider'),
      t('Claude', 'claude', 'LLM provider'),
      t('Gemini', 'gemini', 'LLM provider'),
      t('Ollama', 'ollama', 'Local LLMs'),
      t('TypeSafe', 'typesafe', 'Guardrail models'),
      t('CrewAI', 'crewai', 'Agent framework', ''),
      t('n8n', 'n8n', 'Workflow automation', ''),
      t('Langfuse', 'langfuse', 'Tracing and evals', ''),
      t('OpenRouter', 'openrouter', 'LLM gateway'),
      t('RAG', 'rag', 'Technique'),
    ],
  },
  {
    key: 'dl', title: 'Deep Learning & Computer Vision',
    tools: [
      t('PyTorch', 'pytorch', 'Deep learning'),
      t('OpenCV', 'opencv', 'Computer vision'),
      t('Scikit-learn', 'scikitlearn', 'Machine learning', ''),
      t('Hugging Face', 'huggingface', 'Models', ''),
      t('YOLOv11', 'ultralytics', 'Object detection'),
    ],
  },
  {
    key: 'backend', title: 'Backend & Deployment',
    tools: [
      t('Python', 'python', 'Language'),
      t('FastAPI', 'fastapi', 'API framework'),
      t('Docker', 'docker', 'Containers'),
      t('Azure', 'azure', 'Cloud'),
      t('Google Cloud', 'googlecloud', 'Cloud', ''),
      t('Cloudflare', 'cloudflare', 'Cloud'),
      t('Git', 'git', 'Version control', ''),
      t('Next.js', 'nextjs', 'Web framework'),
      t('React', 'react', 'Web library'),
      t('JavaScript', 'javascript', 'Language'),
    ],
  },
  {
    key: 'data', title: 'Data & Others',
    tools: [
      t('Pandas', 'pandas', 'Data analysis', ''),
      t('NumPy', 'numpy', 'Numerical computing', ''),
      t('Microsoft Presidio', 'presidio', 'PII masking', 'Presidio'),
      t('Whisper', 'openai', 'Speech to text'),
      t('Kafka', 'kafka', 'Data streaming', ''),
      t('MySQL', 'mysql', 'Database', ''),
      t('DuckDB', 'duckdb', 'Analytics database', ''),
    ],
  },
]

// Logos for a project's "Built with" row: toolkit logos where they exist, a few more here,
// and initials in a circle for anything without a logo.
const MORE_TOOLS = [
  t('NumPy', 'numpy', 'Arrays', ''),
  t('Falcon', 'falcon', 'API framework', ''),
  t('Gmail API', 'gmail', 'Email', ''),
  t('Places API', 'googlemaps', 'Maps data', ''),
  t('pyannote', 'pyannote', 'Speaker labels', ''),
  // Azure services: their own logos on the Enterprise AI Platform page only, not on the home toolkit rows.
  t('PyMuPDF', 'pymupdf', 'PDF parsing', ''),
  t('spaCy', 'spacy', 'NLP library', ''),
  t('Azure OpenAI', 'azure-openai', 'LLM provider', ''),
  t('API Management', 'api-management', 'API gateway', ''),
  t('Azure AI Search', 'azure-ai-search', 'Search', ''),
  t('Entra ID', 'entra-id', 'Identity', ''),
  t('Document Intelligence', 'document-intelligence', 'Document reading', ''),
  t('Key Vault', 'key-vault', 'Secrets', ''),
  t('Azure Monitor', 'azure-monitor', 'Monitoring', ''),
  t('Qwen', 'qwen', 'Local LLM', ''),
  t('Recharts', 'recharts', 'Charts', ''),
]
const SAME_LOGO = { ChatGPT: 'OpenAI' }
const KIND = {
  ChatGPT: 'LLM provider', 'Azure OpenAI': 'LLM provider', 'API Management': 'API gateway', 'Azure AI Search': 'Search',
  PyMuPDF: 'PDF parsing', pyannote: 'Speaker labels',
}
export function stackTool(name) {
  const all = [...TOOLKIT.flatMap((g) => g.tools), ...MORE_TOOLS]
  const find = (n) => all.find((x) => x.name.toLowerCase() === n.toLowerCase())
  const hit = find(name) || (SAME_LOGO[name] && find(SAME_LOGO[name]))
  const ini = name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || name.slice(0, 2)
  return { name, icon: hit ? hit.icon : null, bg: hit ? hit.bg : '#2A2B30', kind: KIND[name] || (hit ? hit.kind : ''), find: name, ini }
}
