import { XMLParser } from 'fast-xml-parser'
import { strFromU8, unzipSync } from 'fflate'
import { z } from 'zod'

export type ScoreIn = {
  model: string
  benchmark: { id: string; name: string; version: string | null; domain: string }
  harness: string | null
  effort: string | null
  value: number
  margin: number | null
  runs: number | null
  published_on: string | null
  cost_usd?: number | null
  tokens?: number | null
  steps?: number | null
}
export type FindingIn = { kind: 'model' | 'news' | 'tool'; title: string; url: string; published_on: string; summary?: string; payload?: unknown }
/** A model on sale somewhere: what the host calls it, the build behind that name, and its price per million tokens. */
export type OfferIn = { name: string; label: string; build: string; input_usd: number; output_usd: number }

/** `total` counts everything read, so a page that suddenly returns far less is noticed. */
export type Parsed = { total: number; scores?: ScoreIn[]; findings?: FindingIn[]; offers?: OfferIn[] }

export type Source = {
  id: string
  name: string
  kind: 'independent' | 'vendor' | 'catalogue' | 'news'
  url: string
  read_by: 'api' | 'file' | 'page' | 'hand'
  terms: string
  /** `since` is the oldest date (YYYY-MM-DD) that still counts as new. */
  parse: (body: Uint8Array, since: string) => Parsed
}

/** Cut out the JSON array that starts at `start`, ignoring brackets inside text. */
function jsonArrayAt(text: string, start: number): unknown {
  let depth = 0
  let inString = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '[' || c === '{') depth++
    else if ((c === ']' || c === '}') && --depth === 0) return JSON.parse(text.slice(start, i + 1))
  }
  throw new Error('the list in the page is cut off')
}

const boardRow = z.object({
  metadata: z.object({
    agent_display: z.object({ label: z.string() }),
    model_display: z.object({ label: z.string() }),
    reasoning_effort: z.string().nullish(),
    is_router: z.boolean().optional(),
  }),
  metrics: z.object({ accuracy: z.number(), accuracy_ci95_half_width: z.number().nullish() }),
  n_trials: z.number().nullish(),
  created_at: z.string(),
})

export function parseTerminalBench(html: string): Parsed {
  // The page carries its table as text chunks inside script tags. Join them, then read the list.
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)].map((m) => JSON.parse(m[1]) as string)
  const data = chunks.join('')
  const at = data.search(/"rows":\[\{"id":"[^"]*","leaderboard_id"/)
  if (at < 0) throw new Error('the score table was not found in the page')
  const rows = z.array(boardRow).parse(jsonArrayAt(data, at + '"rows":'.length))
  const benchmark = { id: 'terminal-bench-4.1', name: 'Terminal-Bench', version: '4.1', domain: 'terminal work' }
  if (!html.includes('Terminal-Bench 4.1')) throw new Error('the board no longer shows Terminal-Bench 4.1')
  return {
    total: rows.length,
    // A router picks between several models, so its score belongs to no single model.
    scores: rows.filter((r) => !r.metadata.is_router).map(({ metadata: m, metrics, n_trials, created_at }) => ({
      model: m.model_display.label,
      benchmark,
      harness: m.agent_display.label,
      effort: m.reasoning_effort ?? null,
      value: metrics.accuracy,
      margin: metrics.accuracy_ci95_half_width ?? null,
      runs: n_trials ?? null,
      published_on: created_at.slice(0, 10),
    })),
  }
}

const cursorEfforts = ['Extra High', 'Minimal', 'None', 'Low', 'Medium', 'High', 'Max']

export function parseCursorBench(html: string): Parsed {
  if (!html.includes('CursorBench 4.1')) throw new Error('the board no longer shows CursorBench 4.1')
  const benchmark = { id: 'cursorbench-4.1', name: 'CursorBench', version: '4.1', domain: 'coding agents' }
  const rows = [...html.matchAll(/<tr role="button"[\s\S]*?<\/tr>/g)].map((m) => m[0])
  const scores = rows.flatMap((row) => {
    const found = row.match(/<span class="truncate">([^<]+)<\/span>[\s\S]*?>([\d.]+)(?:<!-- -->)?%<\/td>[\s\S]*?\$<!-- -->([\d.]+)<\/td>[\s\S]*?>([\d,]+)<\/td>[\s\S]*?>(\d+)<\/td>/)
    if (!found) return []
    const [, label, value, cost, tokens, steps] = found
    const effort = cursorEfforts.find((name) => label.endsWith(` ${name}`)) ?? null
    return [{
      model: effort ? label.slice(0, -(effort.length + 1)) : label,
      benchmark,
      harness: 'Cursor',
      effort,
      value: Number(value),
      margin: null,
      runs: null,
      published_on: null,
      cost_usd: Number(cost),
      tokens: Number(tokens.replaceAll(',', '')),
      steps: Number(steps),
    }]
  })
  return { total: scores.length, scores }
}

export function parseVals(html: string): Parsed {
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
  const table = text.slice(text.indexOf('Terminal-Bench 4.1 leaderboard'))
  const benchmark = { id: 'terminal-bench-4.1', name: 'Terminal-Bench', version: '4.1', domain: 'terminal work' }
  const scores = [...table.matchAll(/ \d+ ([A-Z][^%$]*?) Mini-SWE-agent ([\d.]+)%/g)].map(([, model, value]) => ({
    model, benchmark, harness: 'mini-swe-agent', effort: null, value: Number(value), margin: null, runs: null, published_on: null,
  }))
  return { total: scores.length, scores }
}

/** Reads CSV, including quoted cells that contain commas or line breaks. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ',') { rows.at(-1)!.push(cell); cell = '' }
    else if (c === '\n') { rows.at(-1)!.push(cell.replace(/\r$/, '')); cell = ''; rows.push([]) }
    else cell += c
  }
  rows.at(-1)!.push(cell)
  const [head, ...body] = rows.filter((r) => r.length > 1)
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.replace(/^\uFEFF/, ''), r[i] ?? ''])))
}

export function parseEpoch(zip: Uint8Array): Parsed {
  const files = unzipSync(zip, { filter: (f) => f.name.endsWith('frontiercode_external.csv') })
  const file = Object.values(files)[0]
  if (!file) throw new Error('frontiercode_external.csv is missing from the download')
  const rows = parseCsv(strFromU8(file)).filter((r) => r.Name && r['Main score'])
  // The file doesn't state the FrontierCode version, so we leave it empty instead of guessing.
  const benchmark = { id: 'frontiercode', name: 'FrontierCode', version: null, domain: 'coding' }
  return {
    total: rows.length,
    scores: rows.map((r) => ({
      model: r.Name, benchmark, harness: r.Harness || null, effort: r['Reasoning effort'] || null,
      value: Math.round(Number(r['Main score']) * 10_000) / 100, margin: null, runs: null, published_on: null,
    })),
  }
}

const offers = z.object({
  data: z.array(z.object({
    id: z.string(), name: z.string(), canonical_slug: z.string(), created: z.number(),
    pricing: z.object({ prompt: z.string(), completion: z.string() }), is_open_weight: z.boolean().nullish(),
  })),
})

export function parseOpenRouter(json: string, since: string): Parsed {
  const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10)
  const all = offers.parse(JSON.parse(json)).data.filter((m) => !m.id.includes(':') && !m.id.startsWith('openrouter/'))
  const fresh = all.filter((m) => day(m.created) >= since && !m.id.endsWith('-latest'))
  const perMillion = (price: string) => Math.round(Number(price) * 1e6 * 1e4) / 1e4
  return {
    total: all.length,
    offers: all.filter((m) => Number(m.pricing.prompt) > 0).map((m) => ({
      name: m.id, label: m.name.replace(/^[^:]+: /, ''), build: m.canonical_slug,
      input_usd: perMillion(m.pricing.prompt), output_usd: perMillion(m.pricing.completion),
    })),
    findings: fresh.map((m) => ({
      kind: 'model', title: m.name, url: `https://openrouter.ai/${m.id}`, published_on: day(m.created),
      payload: { build: m.canonical_slug, open_weight: m.is_open_weight ?? null },
    })),
  }
}

const repos = z.array(z.object({ id: z.string(), createdAt: z.string() }))
const repacked = /[-_](FP8|BF16|GGUF|AWQ|GPTQ|MLX|Int[48])$/i

export function parseHuggingFace(json: string, since: string): Parsed {
  const all = repos.parse(JSON.parse(json))
  return {
    total: all.length,
    findings: all.filter((r) => !repacked.test(r.id) && r.createdAt.slice(0, 10) >= since).map((r) => ({
      kind: 'model', title: r.id, url: `https://huggingface.co/${r.id}`, published_on: r.createdAt.slice(0, 10), payload: { open_weight: true },
    })),
  }
}

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#', parseTagValue: false, isArray: (name) => ['item', 'entry', 'link'].includes(name) })
const value = (node: unknown): string => (typeof node === 'object' && node !== null && '#' in node ? String(node['#']) : typeof node === 'string' ? node : '')

/** Turn a piece of web page into one short plain line. */
function plain(html: string, max = 240) {
  const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
  const line = html.replace(/<[^>]+>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (all, hex, code) => { const n = parseInt(code, hex ? 16 : 10); return n <= 0x10ffff ? String.fromCodePoint(n) : all })
    .replace(/&([a-z]+);/gi, (all, name) => named[name.toLowerCase()] ?? all)
    .replace(/\s+/g, ' ').trim()
  return line.length <= max ? line : `${line.slice(0, max).replace(/\s+\S*$/, '')}…`
}

type FeedItem = { title: string; url: string; date: string; summary: string }

/** Reads both feed styles: RSS (item) and Atom (entry). */
export function parseFeed(body: string): FeedItem[] {
  const doc = xml.parse(body)
  const items = doc.rss?.channel?.item ?? doc.feed?.entry
  if (!Array.isArray(items)) throw new Error('this is not a news feed')
  return items.flatMap((item) => {
    const link = item.link?.find((l: Record<string, string>) => typeof l === 'string' || !l['@rel'] || l['@rel'] === 'alternate')
    const url = typeof link === 'string' ? link : link?.['@href'] ?? value(link)
    const date = new Date(value(item.pubDate ?? item.published ?? item.updated))
    // Only web links, so a feed can't hand us a link that runs code.
    if (!/^https?:\/\//.test(url) || Number.isNaN(date.getTime())) return []
    return [{ title: plain(value(item.title), 200), url, date: date.toISOString().slice(0, 10), summary: plain(value(item.description ?? item.summary ?? item.content)) }]
  })
}

const news = (id: string, name: string, url: string): Source => ({
  id, name, url, kind: 'news', read_by: 'file', terms: 'Public feed',
  parse: (body, since) => {
    const items = parseFeed(text(body))
    return { total: items.length, findings: items.filter((i) => i.date >= since).map((i) => ({ kind: 'news', title: i.title, url: i.url, published_on: i.date, summary: i.summary })) }
  },
})

/** Projects publish many small fixes and test builds. We only want the bigger steps, such as 1.4.0. */
export const isBigRelease = (tag: string) => /^v?\d+\.\d+\.0$/.test(tag)

const releases = (id: string, name: string, repo: string): Source => ({
  id: `releases-${id}`, name: `${name} releases`, url: `https://github.com/${repo}/releases.atom`, kind: 'news', read_by: 'file', terms: 'Public feed',
  parse: (body, since) => {
    const items = parseFeed(text(body)).map((i) => ({ ...i, tag: decodeURIComponent(i.url.split('/').at(-1) ?? '') }))
    return { total: items.length, findings: items.filter((i) => i.date >= since && isBigRelease(i.tag)).map((i) => ({ kind: 'tool', title: `${name} ${i.tag.replace(/^v/, '')} released`, url: i.url, published_on: i.date, summary: i.summary })) }
  },
})

const text = (body: Uint8Array) => new TextDecoder().decode(body)

export const sources: Source[] = [
  {
    id: 'cursorbench', name: 'CursorBench board', kind: 'independent', read_by: 'page',
    url: 'https://cursor.com/cursorbench', terms: 'robots.txt allows this page (checked 2026-12-25)',
    parse: (body) => parseCursorBench(text(body)),
  },
  {
    id: 'terminal-bench', name: 'Terminal-Bench board', kind: 'independent', read_by: 'page',
    url: 'https://www.tbench.ai/leaderboard', terms: 'robots.txt allows this page (checked 2026-12-24)',
    parse: (body) => parseTerminalBench(text(body)),
  },
  {
    id: 'epoch', name: 'FrontierCode, through Epoch AI', kind: 'independent', read_by: 'file',
    url: 'https://epoch.ai/data/benchmark_data.zip', terms: 'CC BY: free to reuse with credit',
    parse: (body) => parseEpoch(body),
  },
  ...['deepseek-ai', 'moonshotai', 'zai-org', 'Qwen'].map((org): Source => ({
    id: `huggingface-${org.toLowerCase()}`, name: `Hugging Face, ${org}`, kind: 'catalogue', read_by: 'api',
    url: `https://huggingface.co/api/models?author=${org}&sort=createdAt&direction=-1&limit=30`, terms: 'Public API',
    parse: (body, since) => parseHuggingFace(text(body), since),
  })),
  // Last, because it adds prices to the models the sources above have named.
  {
    id: 'openrouter', name: 'OpenRouter', kind: 'catalogue', read_by: 'api',
    url: 'https://openrouter.ai/api/v1/models', terms: 'Public API only. Terms forbid scraping the site',
    parse: (body, since) => parseOpenRouter(text(body), since),
  },
  news('news-openai', 'OpenAI news', 'https://openai.com/news/rss.xml'),
  news('news-google', 'Google AI blog', 'https://blog.google/technology/ai/rss/'),
  news('news-deepmind', 'Google DeepMind blog', 'https://deepmind.google/blog/rss.xml'),
  news('news-huggingface', 'Hugging Face blog', 'https://huggingface.co/blog/feed.xml'),
  news('news-epoch', 'Epoch AI', 'https://epochai.substack.com/feed'),
  releases('hermes', 'Hermes Agent', 'NousResearch/hermes-agent'),
  releases('opencode', 'OpenCode', 'sst/opencode'),
  releases('pi', 'Pi', 'earendil-works/pi'),
  releases('claude-code', 'Claude Code', 'anthropics/claude-code'),
  releases('harbor', 'Harbor', 'harbor-framework/harbor'),
]

/** Read only when a person asks for it by name, because we haven't found the site's terms. */
export const byHand: Source[] = [
  {
    id: 'vals', name: 'Vals AI', kind: 'independent', read_by: 'hand',
    url: 'https://www.vals.ai/benchmarks/terminal-bench-4-1', terms: 'Not found yet, so not on a schedule',
    parse: (body) => parseVals(text(body)),
  },
]
