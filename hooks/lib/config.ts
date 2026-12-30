// Settings: defaults, the user's file merged over them, checks, and a theme's roles.
// Pure: the caller reads and writes the files.

import type { Config, IconSet, Level } from '../../types'

export const DEFAULTS: Config = {
  lang: 'fr',
  theme: 'auto',
  look: true,
  addon: 'basic',
  icons: 'auto',
  top: { state: 'full', autoReduce: true, numbersBelow: 50 },
  thresholds: { context: { warn: 50, crit: 80 }, limits: { warn: 50, crit: 85 } },
  compact: {
    buttonAt: 0, // 0 : toujours visible
    remindAt: 75,
    review: 'model',
    model: 'sonnet',
    pinMaxChars: 24_000,
    continuity: true,
    repoDir: 'docs/cockpit',
  },
  prompt: { model: 'opus', preview: true },
  guard: { coldCacheTokens: 100_000 },
  alerts: {
    budgetUsd: 5,
    limits: true,
    cacheExpiry: true,
    cacheLeadMinutes: 2,
    taskMinSeconds: 60,
    taskToast: true,
    taskBeep: false,
  },
  bottom: { mode: 'replace', segments: ['model', 'tools', 'cost', 'errors', 'duration', 'git', 'pr', 'cwd'] },
}

export const SEGMENTS = ['model', 'tools', 'cost', 'errors', 'duration', 'git', 'pr', 'cwd'] as const
/** The order before 0.1.16: a saved copy of it moves to the new one. */
const OLD_SEGMENTS = ['model', 'cost', 'duration', 'git', 'pr', 'tools', 'cwd']

type Json = null | boolean | number | string | Json[] | { [k: string]: Json }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Strips // and /* *\/ comments outside strings, so the file may carry notes. */
export function stripComments(text: string): string {
  let out = ''
  let inStr = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inStr) {
      out += c
      if (c === '\\') out += text[++i] ?? ''
      else if (c === '"') inStr = false
    } else if (c === '"') {
      inStr = true
      out += c
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++
      out += '\n'
    } else if (c === '/' && text[i + 1] === '*') {
      i += 2
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++
      i++
    } else out += c
  }
  return out
}

/**
 * Merges `user` over `base`, key by key, keeping only keys `base` knows and
 * values of the same kind. Everything else is reported, never applied.
 */
function mergeInto(base: unknown, user: unknown, path: string, problems: string[]): unknown {
  if (user === undefined) return base
  if (isObj(base)) {
    if (!isObj(user)) {
      problems.push(`${path || 'racine'} : objet attendu`)
      return base
    }
    const out: Record<string, unknown> = { ...base }
    for (const [k, v] of Object.entries(user)) {
      const p = path ? `${path}.${k}` : k
      if (!(k in base)) {
        problems.push(`${p} : réglage inconnu`)
        continue
      }
      out[k] = mergeInto(base[k], v, p, problems)
    }
    return out
  }
  if (Array.isArray(base)) {
    if (!Array.isArray(user) || !user.every(x => typeof x === 'string')) {
      problems.push(`${path} : liste de textes attendue`)
      return base
    }
    return user
  }
  if (typeof user !== typeof base) {
    problems.push(`${path} : ${typeof base === 'number' ? 'nombre' : typeof base === 'boolean' ? 'true ou false' : 'texte'} attendu`)
    return base
  }
  return user
}

const ENUMS: Record<string, readonly string[]> = {
  lang: ['fr', 'en'],
  icons: ['auto', 'unicode', 'nerd', 'ascii'],
  'top.state': ['full', 'reduced', 'hidden'],
  'compact.review': ['model', 'local', 'off'],
  'bottom.mode': ['replace', 'below', 'off'],
}

const get = (o: unknown, path: string): unknown => path.split('.').reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o)

/** Values that parse but make no sense: out of range, unknown names. */
function check(c: Config, problems: string[]): Config {
  const out: Config = JSON.parse(JSON.stringify(c))
  for (const [path, allowed] of Object.entries(ENUMS)) {
    const v = get(out, path)
    if (typeof v === 'string' && !allowed.includes(v)) {
      problems.push(`${path} : « ${v} » inconnu (${allowed.join(', ')})`)
      const parts = path.split('.')
      const last = parts.pop() as string
      const parent = parts.reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, out as unknown as Record<string, unknown>)
      parent[last] = get(DEFAULTS, path)
    }
  }
  for (const key of ['context', 'limits'] as const) {
    const t = out.thresholds[key]
    if (!(t.warn > 0 && t.warn < t.crit && t.crit <= 100)) {
      problems.push(`thresholds.${key} : il faut 0 < warn < crit ≤ 100 (ici warn ${t.warn}, crit ${t.crit})`)
      out.thresholds[key] = { ...DEFAULTS.thresholds[key] }
    }
  }
  const pct = (path: 'buttonAt' | 'remindAt') => {
    const v = out.compact[path]
    const min = path === 'buttonAt' ? 0 : 1
    if (!(v >= min && v <= 100)) {
      problems.push(`compact.${path} : entre ${min} et 100`)
      out.compact[path] = DEFAULTS.compact[path]
    }
  }
  pct('buttonAt')
  pct('remindAt')
  if (out.compact.pinMaxChars < 0) out.compact.pinMaxChars = DEFAULTS.compact.pinMaxChars
  if (out.guard.coldCacheTokens < 0) out.guard.coldCacheTokens = 0
  if (out.alerts.budgetUsd < 0) out.alerts.budgetUsd = 0
  if (/(^|\/)\.\.(\/|$)/.test(out.compact.repoDir) || out.compact.repoDir.startsWith('/')) {
    problems.push('compact.repoDir : chemin relatif au dépôt, sans ..')
    out.compact.repoDir = DEFAULTS.compact.repoDir
  }
  if (out.bottom.segments.join() === OLD_SEGMENTS.join()) out.bottom.segments = [...DEFAULTS.bottom.segments]
  const unknown = out.bottom.segments.filter(s => !(SEGMENTS as readonly string[]).includes(s))
  if (unknown.length) {
    problems.push(`bottom.segments : inconnus ${unknown.join(', ')} (${SEGMENTS.join(', ')})`)
    out.bottom.segments = out.bottom.segments.filter(s => (SEGMENTS as readonly string[]).includes(s))
  }
  return out
}

/** A file from before 0.2.0 names the AddOn `variant`, and `fondu` what is now `basic`. */
function renamed(user: unknown): unknown {
  if (!isObj(user) || typeof user.variant !== 'string') return user
  const { variant, ...rest } = user
  return { addon: variant === 'fondu' ? 'basic' : variant, ...rest }
}

/** The settings from the file's text (or null when there is no file). Never throws. */
export function parseConfig(text: string | null): { config: Config; problems: string[] } {
  const problems: string[] = []
  if (text === null || text.trim() === '') return { config: DEFAULTS, problems }
  let user: unknown
  try {
    user = JSON.parse(stripComments(text))
  } catch (err) {
    problems.push(`JSON illisible : ${(err as Error).message}`)
    return { config: DEFAULTS, problems }
  }
  const merged = mergeInto(DEFAULTS, renamed(user), '', problems) as Config
  return { config: check(merged, problems), problems }
}

/** Reads "60", "true", "[\"a\"]" as JSON; anything else is a plain text. */
export function parseValue(raw: string): Json {
  const s = raw.trim()
  try {
    return JSON.parse(s) as Json
  } catch {
    return s
  }
}

/**
 * The file's new text with `path` set to `value` (or removed when value is
 * undefined), or a problem. Comments in the file are not kept.
 */
export function setInFile(text: string | null, path: string, value: Json | undefined): { text?: string; problem?: string } {
  if (get(DEFAULTS, path) === undefined) return { problem: `réglage inconnu : ${path}` }
  let user: Record<string, unknown> = {}
  if (text && text.trim()) {
    try {
      const parsed = JSON.parse(stripComments(text))
      if (isObj(parsed)) user = renamed(parsed) as Record<string, unknown>
    } catch {
      return { problem: 'le fichier actuel est illisible ; corrige-le ou supprime-le d’abord' }
    }
  }
  const parts = path.split('.')
  const last = parts.pop() as string
  let node = user
  for (const k of parts) {
    if (!isObj(node[k])) node[k] = {}
    node = node[k] as Record<string, unknown>
  }
  if (value === undefined) delete node[last]
  else node[last] = value
  const trial = parseConfig(JSON.stringify(user))
  // A problem about this setting or the group it belongs to (thresholds.context for its .warn).
  const own = trial.problems.find(p => {
    const key = p.split(' : ')[0] ?? ''
    return key === path || path.startsWith(`${key}.`) || key.startsWith(`${path}.`)
  })
  if (own) return { problem: own }
  return { text: `${JSON.stringify(user, null, 2)}\n` }
}

// -------------------------------------------------------------------- themes

/**
 * How a theme draws the band: the gauge's cells (full, the partial ones from fullest, empty),
 * colors along the gauge in place of the level's, the mark between pieces and the model's glyph.
 * In the apps a `scene` of its own size draws the gauge instead of a level.
 */
export type BandStyle = { full: string; part?: string[]; empty: string; ramp?: string[]; sep?: string; model?: string; scene?: object }

export type Role = 'text' | 'muted' | 'sep' | 'ok' | 'warn' | 'crit' | 'accent' | 'model' | 'git' | 'cost' | 'time' | 'cache' | 'cold'

const AUTO: Record<Role, string> = {
  text: 'text',
  muted: 'inactive',
  sep: 'subtle',
  ok: 'success',
  warn: 'warning',
  crit: 'error',
  accent: 'claude',
  model: 'claude',
  git: 'suggestion',
  cost: 'warning',
  time: 'inactive',
  cache: 'warning',
  cold: '#38bdf8',
}

/** The colors under every theme: Claude Code's own, whatever the person's theme. */
export const AUTO_THEME = { name: 'auto', description: { fr: 'suit le thème de Claude Code (clair ou sombre)', en: 'follows Claude Code’s theme (light or dark)' }, colors: AUTO }

export const ROLES = Object.keys(AUTO) as Role[]

/** The color of a level in a theme. */
export const levelColor = (t: { colors: Record<Role, string> }, l: Level) => (l === 'muted' ? t.colors.muted : t.colors[l])

/** Picks the icon set: the setting, or ASCII where the terminal says it cannot draw Unicode. */
export function resolveIcons(setting: Config['icons'], env: { TERM?: string; LANG?: string; LC_ALL?: string; LC_CTYPE?: string }): IconSet {
  if (setting !== 'auto') return setting
  if (env.TERM === 'dumb') return 'ascii'
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG || ''
  if (locale && !/utf-?8/i.test(locale) && locale !== 'C.UTF-8') return 'ascii'
  return 'unicode'
}

export type Glyphs = { model: string; cost: string; time: string; branch: string; ahead: string; behind: string; staged: string; modified: string; untracked: string; conflict: string; tools: string; dir: string; pr: string; sep: string; cache: string; reset: string }

export const GLYPHS: Record<IconSet, Glyphs> = {
  unicode: { model: '✦', cost: '', time: '◷', branch: '⎇', ahead: '↑', behind: '↓', staged: '●', modified: '✚', untracked: '?', conflict: '✖', tools: '⚒', dir: '▸', pr: '↗', sep: '│', cache: '◉', reset: '⟳' },
  // Nerd Font code points (Font Awesome and Powerline ranges); check them in your font.
  nerd: { model: '\uf2db', cost: '\uf155', time: '\uf017', branch: '\ue0a0', ahead: '\uf062', behind: '\uf063', staged: '\uf00c', modified: '\uf040', untracked: '\uf128', conflict: '\uf071', tools: '\uf0ad', dir: '\uf07c', pr: '\uf126', sep: '│', cache: '\uf1c0', reset: '\uf021' },
  ascii: { model: '*', cost: '', time: 't', branch: 'git:', ahead: '^', behind: 'v', staged: '+', modified: '~', untracked: '?', conflict: '!', tools: 'tools', dir: '>', pr: 'PR', sep: '|', cache: 'cache', reset: '@' },
}
