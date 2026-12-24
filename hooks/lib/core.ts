// Pure helpers: formats, gauges, git parsing, cost buckets, transcript reading.
// Nothing here touches `$`, so every function is testable on its own.

import type { Candidate, CostSample, GitInfo, Level, Thresholds } from '../../types'

export const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** 1234 -> "1.2k", 93_400 -> "93k", 1_500_000 -> "1.5M". */
export function fmtTokens(n: number | undefined): string {
  if (!isNum(n) || n < 0) return '?'
  if (n < 1000) return String(Math.round(n))
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`
  return `${(n / 1_000_000).toFixed(n < 10_000_000 ? 1 : 0).replace(/\.0$/, '')}M`
}

/** An estimate in dollars: "~$3.47", "~$0.004" shown as "<$0.01", "~$128". */
export function fmtUsd(n: number | undefined): string {
  if (!isNum(n) || n < 0) return '$?'
  if (n > 0 && n < 0.01) return '<$0.01'
  if (n >= 100) return `~$${Math.round(n)}`
  return `~$${n.toFixed(2)}`
}

/** Milliseconds as "45s", "12m", "1h05", "2d3h". */
export function fmtDuration(ms: number | undefined): string {
  if (!isNum(ms) || ms < 0) return '?'
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h${String(m % 60).padStart(2, '0')}`
  return `${Math.floor(h / 24)}d${h % 24}h`
}

/** Minutes left, rounded up, never below 1 while any time is left. */
export function minutesLeft(at: number | undefined, now: number): number {
  if (!isNum(at) || at <= now) return 0
  return Math.max(1, Math.ceil((at - now) / 60_000))
}

export function fmtPct(p: number | undefined): string {
  if (!isNum(p)) return '–'
  if (p > 0 && p < 1) return '<1%'
  return `${Math.round(p)}%`
}

export function level(pct: number | undefined, t: Thresholds): Level {
  if (!isNum(pct)) return 'muted'
  if (pct >= t.crit) return 'crit'
  if (pct >= t.warn) return 'warn'
  return 'ok'
}

/** Context fill against the auto-compaction threshold when known, else the whole window. */
export function contextPercent(tokens: number | undefined, threshold: number | undefined, windowPct: number | undefined): number | undefined {
  if (isNum(tokens) && isNum(threshold) && threshold > 0) return (tokens / threshold) * 100
  return windowPct
}

const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉']

/** A bar of `width` cells, eighths of a cell for the edge; ASCII uses # and -. */
export function bar(pct: number | undefined, width: number, ascii = false): { filled: string; empty: string } {
  const p = isNum(pct) ? Math.max(0, Math.min(100, pct)) : 0
  const cells = (p / 100) * width
  if (ascii) {
    const n = Math.round(cells)
    return { filled: '#'.repeat(n), empty: '-'.repeat(width - n) }
  }
  const full = Math.floor(cells)
  const part = EIGHTHS[Math.round((cells - full) * 8)] ?? ''
  const filled = '█'.repeat(full) + (full < width ? part : '')
  const used = full + (part && full < width ? 1 : 0)
  return { filled, empty: '░'.repeat(Math.max(0, width - used)) }
}

/**
 * A gauge in a theme's own cells: each cell's text, whether it is lit, and its color
 * when the theme colors along the gauge (`ramp`, coolest first) rather than by level.
 */
export function styledBar(pct: number | undefined, width: number, st: { full: string; part?: string[]; empty: string; ramp?: string[] }): { ch: string; on: boolean; color?: string }[] {
  const p = isNum(pct) ? Math.max(0, Math.min(100, pct)) : 0
  const cells = (p / 100) * width
  const full = Math.floor(cells)
  const frac = cells - full
  const out: { ch: string; on: boolean; color?: string }[] = []
  for (let i = 0; i < width; i++) {
    const color = st.ramp ? st.ramp[Math.min(st.ramp.length - 1, Math.floor((i / width) * st.ramp.length))] : undefined
    if (i < full) out.push({ ch: st.full, on: true, color })
    else if (i === full && frac >= 0.25) {
      const part = st.part?.length ? st.part[Math.min(st.part.length - 1, Math.floor((1 - frac) * st.part.length))] : frac >= 0.5 ? st.full : undefined
      out.push(part ? { ch: part, on: true, color } : { ch: st.empty, on: false })
    } else out.push({ ch: st.empty, on: false })
  }
  return out
}

/** A ring filled by quarters: ○ ◔ ◑ ◕ ●. ASCII: [ ] [.] [:] [=] [#]. */
export function ring(pct: number | undefined, ascii = false): string {
  const marks = ascii ? (['[ ]', '[.]', '[:]', '[=]', '[#]'] as const) : (['○', '◔', '◑', '◕', '●'] as const)
  if (!isNum(pct) || pct < 12.5) return marks[0]
  if (pct < 37.5) return marks[1]
  if (pct < 62.5) return marks[2]
  if (pct < 87.5) return marks[3]
  return marks[4]
}

const SPARKS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█']

/** A sparkline of values; all zero draws the lowest mark. ASCII draws digits 0-9. */
export function sparkline(values: readonly number[], ascii = false): string {
  if (values.length === 0) return ''
  const max = Math.max(...values)
  return values
    .map(v => {
      if (max <= 0) return ascii ? '0' : SPARKS[0]
      const r = Math.max(0, v) / max
      return ascii ? String(Math.min(9, Math.round(r * 9))) : SPARKS[Math.min(7, Math.round(r * 7))]
    })
    .join('')
}

/** Adds a cost reading, keeping one per minute at most and two hours in all. */
export function addCostSample(samples: readonly CostSample[], t: number, usd: number): CostSample[] {
  const kept = samples.filter(s => t - s.t <= 2 * 3_600_000)
  const last = kept.at(-1)
  if (last && t - last.t < 60_000) return [...kept.slice(0, -1), { t: last.t, usd }]
  if (last && usd < last.usd) return [{ t, usd }] // a new ledger (/clear): start over
  return [...kept, { t, usd }]
}

/** Spend per bucket over the last `count` buckets of `bucketMs`, oldest first. */
export function costBuckets(samples: readonly CostSample[], now: number, bucketMs = 5 * 60_000, count = 8): number[] {
  // The ledger's value at time t: the last reading at or before t (the first one before any).
  const at = (t: number) => {
    let usd = samples[0]?.usd ?? 0
    for (const s of samples) if (s.t <= t) usd = s.usd
    return usd
  }
  const out: number[] = []
  for (let i = count; i > 0; i--) {
    const end = now - (i - 1) * bucketMs
    out.push(Math.max(0, at(end) - at(end - bucketMs)))
  }
  return out
}

/** `git status --porcelain=v2 --branch` into counts. */
export function parsePorcelainV2(text: string): GitInfo {
  const s: GitInfo = { branch: null, ahead: 0, behind: 0, staged: 0, modified: 0, untracked: 0, conflicts: 0 }
  let oid = ''
  for (const line of text.split('\n')) {
    if (line.startsWith('# branch.head ')) {
      const head = line.slice(14).trim()
      s.branch = head === '(detached)' ? null : head
    } else if (line.startsWith('# branch.oid ')) {
      oid = line.slice(13, 20)
    } else if (line.startsWith('# branch.ab ')) {
      const m = line.match(/\+(\d+) -(\d+)/)
      if (m) {
        s.ahead = Number(m[1])
        s.behind = Number(m[2])
      }
    } else if (line.startsWith('1 ') || line.startsWith('2 ')) {
      const xy = line.slice(2, 4)
      if (xy[0] !== '.') s.staged++
      if (xy[1] !== '.') s.modified++
    } else if (line.startsWith('u ')) s.conflicts++
    else if (line.startsWith('? ')) s.untracked++
  }
  // The oid line comes before the head line: a branch name is known only at the end.
  if (s.branch === null && oid && oid !== '(initia') s.detached = oid
  return s
}

/** "claude-opus-5-5" -> "Opus 5.5"; a display name is kept. */
export function prettyModel(id: string): string {
  const m = id.match(/^(?:claude-)?(opus|sonnet|haiku|fable)-(\d+)(?:-(\d+))?/i)
  if (!m) return id.replace(/\[.*\]$/, '')
  const [, family = '', major = '', minor] = m
  const name = family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()
  return `${name} ${major}${minor ? `.${minor}` : ''}`
}

/** Last `n` path segments, "~" for the home folder. */
export function shortPath(p: string, home: string | undefined, n = 2): string {
  let s = p.replace(/\\/g, '/')
  if (home && (s === home || s.startsWith(`${home}/`))) s = `~${s.slice(home.length)}`
  const parts = s.split('/').filter(Boolean)
  if (parts.length <= n) return s
  return `…/${parts.slice(-n).join('/')}`
}

/** HH:MM in the machine's time zone, from an ISO time. */
export function clockTime(iso: string | undefined): string {
  if (!iso) return '?'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '?'
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** A file name from a title: lowercase ASCII words joined by dashes. */
export function slug(title: string): string {
  const s = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return s || 'note'
}

// ---------------------------------------------------------------- transcript

/** The slice of SessionMessage this module reads. */
export type Msg = {
  role: 'user' | 'assistant'
  text: string
  toolUses: readonly { tool: string; input: Record<string, unknown>; text?: string; isError?: true }[]
}

const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])

const pathOf = (input: Record<string, unknown>): string | undefined => {
  const p = input.file_path ?? input.notebook_path ?? input.path
  return typeof p === 'string' && p ? p : undefined
}

/** One line, at most `max` characters, an ellipsis when cut. */
export function clip(text: string, max: number): string {
  const one = text.replace(/\s+/g, ' ').trim()
  return one.length <= max ? one : `${one.slice(0, max - 1)}…`
}

/** Whether a user message is the person's words, not a command echo or a reminder. */
/** Not the person's words: command echoes, reminders, a compaction's summary, cockpit's own recap. */
const NOT_PERSON = /^(<(command-|local-command|system-reminder)|This session is being continued from a previous conversation|cockpit · (rappel après|recap after) compaction)/

const isPersonText = (text: string) => text.trim() !== '' && !NOT_PERSON.test(text.trim())

/** What to remind Claude after a compaction: files changed, recent errors, recent requests. */
export function continuity(messages: readonly Msg[]): { files: string[]; errors: string[]; requests: string[] } {
  const files: string[] = []
  const errors: string[] = []
  const requests: string[] = []
  for (const m of messages) {
    for (const u of m.toolUses) {
      const p = WRITE_TOOLS.has(u.tool) ? pathOf(u.input) : undefined
      if (p && !u.isError) {
        const i = files.indexOf(p)
        if (i >= 0) files.splice(i, 1)
        files.push(p)
      }
      if (u.isError) errors.push(`${u.tool}: ${clip(u.text ?? '', 160)}`)
    }
    if (m.role === 'user' && isPersonText(m.text)) requests.push(clip(m.text, 300))
  }
  return { files: files.slice(-15), errors: errors.slice(-3), requests: requests.slice(-3) }
}

/**
 * What the compaction review proposes, newest first: files written this
 * session, long messages of the person (specs, pasted documents) and long
 * answers of Claude (plans, recaps). Each keeps its verbatim text or path.
 */
export function candidates(messages: readonly Msg[], limit = 24): Candidate[] {
  const out: Candidate[] = []
  const seenFiles = new Set<string>()
  messages.forEach((m, index) => {
    if (m.role === 'user' && isPersonText(m.text) && m.text.length >= 280) {
      out.push({ id: `m${index}`, kind: 'message', title: clip(m.text, 70), text: m.text, size: m.text.length, index })
    }
    if (m.role === 'assistant' && m.text.length >= 900) {
      out.push({ id: `a${index}`, kind: 'answer', title: clip(m.text, 70), text: m.text, size: m.text.length, index })
    }
    for (const u of m.toolUses) {
      const p = WRITE_TOOLS.has(u.tool) ? pathOf(u.input) : undefined
      if (p && !u.isError && !seenFiles.has(p)) {
        seenFiles.add(p)
        out.push({ id: `f${out.length}`, kind: 'file', title: p, path: p, size: 0, index })
      }
    }
  })
  return out.sort((a, b) => b.index - a.index).slice(0, limit)
}

/** The local guess, used at once and when the model does not answer. */
export function guessActions(list: readonly Candidate[]): Record<string, 'keep' | 'repo' | 'summary'> {
  const out: Record<string, 'keep' | 'repo' | 'summary'> = {}
  let kept = 0
  for (const c of list) {
    // The person's long messages (specs, pasted documents) are the likeliest to need every word.
    if (c.kind === 'message' && kept < 3) {
      out[c.id] = 'keep'
      kept++
    } else out[c.id] = 'summary'
  }
  return out
}

/** Reads the model's pick: lines "id | keep|repo|summary | title". Unknown ids are dropped. */
export function parsePick(text: string, list: readonly Candidate[]): { id: string; action: 'keep' | 'repo' | 'summary'; title: string }[] {
  const ids = new Set(list.map(c => c.id))
  const out: { id: string; action: 'keep' | 'repo' | 'summary'; title: string }[] = []
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*[-*]?\s*([amf]\d+)\s*\|\s*(keep|repo|summary)\s*\|\s*(.+?)\s*$/i)
    const [, id = '', action = '', title = ''] = m ?? []
    if (!m || !ids.has(id) || out.some(o => o.id === id)) continue
    out.push({ id, action: action.toLowerCase() as 'keep' | 'repo' | 'summary', title: clip(title, 80) })
  }
  return out
}

/** The first fenced block of an answer, else the whole answer trimmed. */
export function fencedOrAll(answer: string): string {
  const m = answer.match(/```[a-zA-Z]*\n([\s\S]*?)```/)
  return (m?.[1] ?? answer).trim()
}

/** Joins pinned texts under a size cap, oldest pins first; reports what was cut. */
export function packPins(pins: readonly { title: string; text: string }[], maxChars: number): { text: string; cut: number } {
  let used = 0
  let cut = 0
  const parts: string[] = []
  for (const p of pins) {
    const block = `### ${p.title}\n${p.text}`
    if (used + block.length > maxChars) {
      cut++
      continue
    }
    used += block.length
    parts.push(block)
  }
  return { text: parts.join('\n\n'), cut }
}

// ------------------------------------------------------- plugins and connectors

/** A server name as its tools spell it: `claude.ai Gmail` → `claude_ai_Gmail`. */
export function mcpKey(name: string): string {
  return name.replace(/[^A-Za-z0-9_-]/g, '_')
}

/** The server key in an MCP tool's name (`mcp__claude_ai_Gmail__send` → `claude_ai_Gmail`), else undefined. */
export function serverOfTool(tool: string): string | undefined {
  return /^mcp__(.+?)__/.exec(tool)?.[1]
}

/** A short name to show: `claude.ai Gmail` → `Gmail`, `plugin:design:figma` → `figma`, `claude_ai_Google_Drive` → `Google Drive`. */
export function prettyServer(name: string): string {
  const plain = name.replace(/^plugin[:_][^:_]+[:_]/, '').replace(/^claude[._]ai[ _]/, '')
  return plain.includes(' ') ? plain : plain.replace(/_/g, ' ')
}

/** `claude plugin list --json`, read leniently: id, name, version, whether it is on. */
export function parsePluginList(stdout: string): { id: string; name: string; version: string; enabled: boolean; path?: string }[] {
  try {
    const rows: unknown = JSON.parse(stdout)
    if (!Array.isArray(rows)) return []
    return rows.flatMap(r => {
      const o = r as Record<string, unknown>
      const id = typeof o.id === 'string' ? o.id : ''
      if (!id) return []
      const version = typeof o.version === 'string' && o.version !== 'unknown' ? o.version : ''
      return [{ id, name: id.split('@')[0] ?? id, version, enabled: o.enabled !== false, ...(typeof o.installPath === 'string' ? { path: o.installPath } : {}) }]
    })
  } catch {
    return []
  }
}
