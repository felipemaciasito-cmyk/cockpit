// Settings: defaults, the user's file merged over them, checks, and themes.
// Pure: the caller reads and writes the files.

import type { Config, IconSet, Level } from '../../types'

export const DEFAULTS: Config = {
  lang: 'fr',
  theme: 'auto',
  look: true,
  variant: 'fondu',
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
  variant: ['fondu', 'bandes', 'organic'],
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
  const merged = mergeInto(DEFAULTS, user, '', problems) as Config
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
      if (isObj(parsed)) user = parsed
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
 */
export type BandStyle = { full: string; part?: string[]; empty: string; ramp?: string[]; sep?: string; model?: string }

/**
 * A theme maps roles to colors: a Claude Code theme key (follows the person's theme) or a raw color.
 * `band` restyles the band's gauge and marks; `look` names the app's look (looks.ts) it brings.
 */
export type Theme = { name: string; description: { fr: string; en: string }; colors: Record<Role, string>; band?: BandStyle; look?: string }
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

const AUTO_THEME: Theme = { name: 'auto', description: { fr: 'suit le thème de Claude Code (clair ou sombre)', en: 'follows Claude Code’s theme (light or dark)' }, colors: AUTO }

export const THEMES: Record<string, Theme> = {
  auto: AUTO_THEME,
  aurora: {
    name: 'aurora',
    description: { fr: 'sombre, violet et turquoise', en: 'dark, violet and teal' },
    colors: { text: '#d8dee9', muted: '#7b8496', sep: '#4c566a', ok: '#5fd7a7', warn: '#ffb86c', crit: '#ff6e6e', accent: '#bd93f9', model: '#bd93f9', git: '#8be9fd', cost: '#f1fa8c', time: '#9aa5b8', cache: '#ffb86c', cold: '#8be9fd' },
  },
  nord: {
    name: 'nord',
    description: { fr: 'bleus froids et pastel', en: 'cool blues and pastels' },
    colors: { text: '#d8dee9', muted: '#7b88a1', sep: '#4c566a', ok: '#a3be8c', warn: '#ebcb8b', crit: '#bf616a', accent: '#88c0d0', model: '#88c0d0', git: '#81a1c1', cost: '#ebcb8b', time: '#8fbcbb', cache: '#d08770', cold: '#88c0d0' },
  },
  gruvbox: {
    name: 'gruvbox',
    description: { fr: 'chaud et rétro', en: 'warm and retro' },
    colors: { text: '#ebdbb2', muted: '#928374', sep: '#665c54', ok: '#b8bb26', warn: '#fabd2f', crit: '#fb4934', accent: '#fe8019', model: '#d3869b', git: '#8ec07c', cost: '#fabd2f', time: '#a89984', cache: '#fe8019', cold: '#83a598' },
  },
  daylight: {
    name: 'daylight',
    description: { fr: 'pour fond clair', en: 'for light backgrounds' },
    colors: { text: 'text', muted: 'inactive', sep: 'subtle', ok: '#1a7f37', warn: '#9a6700', crit: '#cf222e', accent: '#8250df', model: '#8250df', git: '#0969da', cost: '#9a6700', time: '#57606a', cache: '#bc4c00', cold: '#0969da' },
  },
  phosphore: {
    name: 'phosphore',
    description: { fr: 'écran cathodique vert ; dans les apps, un radar en fond', en: 'green CRT; in the apps, a radar behind' },
    colors: { text: '#a8ffbc', muted: '#4f8f5d', sep: '#2a5a36', ok: '#39ff7a', warn: '#e8ff6a', crit: '#ff5a4e', accent: '#39ff7a', model: '#c6ffd3', git: '#6effd2', cost: '#e8ff6a', time: '#5fae73', cache: '#ffc25a', cold: '#7af0ff' },
    band: { full: '▮', empty: '▯', sep: '┊', model: '◈' },
    look: 'phosphore',
  },
  bayer: {
    name: 'bayer',
    description: { fr: '1 bit, deux tons ; dans les apps, fond noir, lune et mer tramées dans la conversation', en: '1-bit, two tones; in the apps, black behind, a dithered moon and sea in the conversation' },
    colors: { text: '#e8e4d8', muted: '#8a877d', sep: '#4a4840', ok: '#e8e4d8', warn: '#e8e4d8', crit: '#ff3b1f', accent: '#e8e4d8', model: '#e8e4d8', git: '#b9b5a8', cost: '#e8e4d8', time: '#8a877d', cache: '#e8e4d8', cold: '#8a877d' },
    band: { full: '█', part: ['▓', '▒'], empty: '░', sep: '╎', model: '◐' },
    look: 'bayer',
  },
  crepuscule: {
    name: 'crepuscule',
    description: { fr: 'coucher de soleil électronique ; dans les apps, un soleil qui se couche avec le contexte', en: 'electronic sunset; in the apps, a sun that sets as the context fills' },
    colors: { text: '#ffe6f4', muted: '#a88bbd', sep: '#55337a', ok: '#5ff2c1', warn: '#ffb347', crit: '#ff3f7f', accent: '#ff5fa2', model: '#ff9ad5', git: '#7ad7ff', cost: '#ffd166', time: '#b49acb', cache: '#ffb347', cold: '#7ad7ff' },
    band: { full: '▰', empty: '▱', sep: '╱', model: '✧', ramp: ['#ff3f9f', '#ff5a86', '#ff7a66', '#ff9e3d'] },
    look: 'crepuscule',
  },
  thermique: {
    name: 'thermique',
    description: { fr: 'caméra infrarouge ; dans les apps, des taches de chaleur en fond', en: 'thermal camera; in the apps, drifting heat behind' },
    colors: { text: '#f1ecff', muted: '#8f8aab', sep: '#3a3554', ok: '#8b7cff', warn: '#fd9b3f', crit: '#ff3d5a', accent: '#fd9b3f', model: '#ffcf6b', git: '#8b7cff', cost: '#fd9b3f', time: '#8a85a3', cache: '#ff7a3d', cold: '#4fb6ff' },
    band: { full: '▆', empty: '▁', sep: '┆', model: '✹', ramp: ['#3a1a7a', '#8b1fa9', '#e8384f', '#fd9b3f', '#fff2a8'] },
    look: 'thermique',
  },
  panneau: {
    name: 'panneau',
    description: { fr: 'LED ambre ; dans les apps, un panneau qui affiche tes chiffres', en: 'amber LEDs; in the apps, a board showing your figures' },
    colors: { text: '#ffcf85', muted: '#a8743a', sep: '#4a2a08', ok: '#ffa31a', warn: '#ffd166', crit: '#ff4b2b', accent: '#ffa31a', model: '#ffb84d', git: '#e0b98a', cost: '#ffd166', time: '#a8743a', cache: '#ff8c1a', cold: '#7fb8c9' },
    band: { full: '●', empty: '·', sep: '╏', model: '◉' },
    look: 'panneau',
  },
  mono: {
    name: 'mono',
    description: { fr: 'sans couleur, seuils en gras', en: 'no color, thresholds in bold' },
    colors: { text: 'text', muted: 'inactive', sep: 'subtle', ok: 'text', warn: 'text', crit: 'text', accent: 'text', model: 'text', git: 'text', cost: 'text', time: 'inactive', cache: 'text', cold: 'inactive' },
  },
}

export const ROLES = Object.keys(AUTO) as Role[]

/** A theme file: `{ "name"?, "base"?, "description"?, "colors": { role: color } }` over a base theme. */
export function parseThemeFile(fileName: string, text: string): { theme?: Theme; problem?: string } {
  let raw: unknown
  try {
    raw = JSON.parse(stripComments(text))
  } catch (err) {
    return { problem: `${fileName} : JSON illisible (${(err as Error).message})` }
  }
  if (!isObj(raw) || !isObj(raw.colors)) return { problem: `${fileName} : il manque "colors"` }
  const name = typeof raw.name === 'string' && raw.name ? raw.name : fileName.replace(/\.json$/i, '')
  const baseName = typeof raw.base === 'string' ? raw.base : 'auto'
  const base = THEMES[baseName] ?? AUTO_THEME
  const colors = { ...base.colors }
  const bad: string[] = []
  for (const [k, v] of Object.entries(raw.colors)) {
    if (!(ROLES as string[]).includes(k)) bad.push(k)
    else if (typeof v === 'string' && v) colors[k as Role] = v
  }
  const d = typeof raw.description === 'string' ? raw.description : `${fileName}`
  return {
    theme: { name, description: { fr: d, en: d }, colors, band: base.band, look: base.look },
    problem: bad.length ? `${fileName} : rôles inconnus ${bad.join(', ')} (${ROLES.join(', ')})` : undefined,
  }
}

/** The color of a level in a theme. */
export const levelColor = (t: Theme, l: Level) => (l === 'muted' ? t.colors.muted : t.colors[l])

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
