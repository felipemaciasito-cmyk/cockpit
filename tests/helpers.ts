// What a test needs beneath the mod: a session that started, figures, git, files.

import { mock } from 'claude-code/testing'
import type { On } from 'claude-code'

import { ADDONS, THEMES } from './installed'

export const T0 = Date.parse('2026-12-20T10:00:00Z')

export const PORCELAIN = ['# branch.oid 1234567890', '# branch.head feat/auth', '# branch.ab +2 -0', '1 .M N... 1 1 1 a b src/a.ts', '? notes.md', ''].join('\n')

/** The themes of the tests: cockpit's, and one with no look, as a person may import. */
export const KNOWN: Record<string, string> = {
  ...THEMES,
  sobre: '{ "cockpit": 1, "theme": "sobre", "description": "la barre seule", "colors": { "git": "#81a1c1" }, "addons": { "basic": {} } }',
}

/** Where the skills of a claude.ai account are kept. */
export const SKILLS = '/home/me/.claude/skills/synced/account'

export type World = {
  tokens?: number
  window?: number
  threshold?: number
  five?: number
  seven?: number
  fiveResetsAt?: string
  warmFor?: number // ms of cache left; undefined = cold
  recache?: number
  usd?: number
  files?: Record<string, string>
  env?: Record<string, string>
  store?: Record<string, unknown>
  model?: string
  /** The themes and AddOns installed, each a skill of its own: all of them unless said. */
  installed?: string[]
  /** Where the session draws, asked at each call: the desktop app unless said. */
  surfaces?: () => string[]
}

export const usageOf = (w: World) => ({
  startedAt: T0 - 83 * 60_000,
  context: { tokens: w.tokens ?? 88_000, window: w.window ?? 200_000, percent: Math.round(((w.tokens ?? 88_000) / (w.window ?? 200_000)) * 100) },
  rateLimits: [
    { kind: 'five_hour', percentUsed: w.five ?? 47, resetsAt: w.fiveResetsAt ?? new Date(T0 + 130 * 60_000).toISOString() },
    { kind: 'seven_day', percentUsed: w.seven ?? 34, resetsAt: new Date(T0 + 4 * 86_400_000).toISOString() },
  ],
  cost: { usd: w.usd ?? 3.47 },
  promptCache:
    w.warmFor === undefined
      ? { isWarm: false, ttl: '1h' as const, recacheTokens: w.recache ?? 146_000 }
      : { isWarm: true, ttl: '1h' as const, expiresAt: T0 + w.warmFor, ...(w.recache === undefined ? {} : { recacheTokens: w.recache }) },
})

/** Answers every `$` call the mod makes at start, then starts the session. */
export function world(on: On, w: World = {}) {
  const clock = mock.clock(on, { now: T0 })
  mock.store(on, w.store ?? {})
  mock.env(on, { HOME: '/home/me', LANG: 'fr_FR.UTF-8', ...(w.env ?? {}) })
  const files: Record<string, string> = { ...(w.files ?? {}) }
  const installed = w.installed ?? [...Object.keys(KNOWN), ...Object.keys(ADDONS)]
  /** Every file there is: the test's, and those of the skills installed, a plain one among them. */
  const paths = () => [...Object.keys(files), `${SKILLS}/pdf/SKILL.md`, ...installed.map(name => (name in ADDONS ? `${SKILLS}/cockpit-addon-${name}/cockpit-addon.json` : `${SKILLS}/cockpit-theme-${name}/cockpit-theme.json`))]
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 's1' }))
  on('session.cwd', () => ({ value: '/home/me/code/app' }))
  on('session.surfaces', () => ({ value: w.surfaces?.() ?? ['desktop'] }) as never)
  on('session.model', () => ({ value: w.model ?? 'claude-opus-5-5' }))
  on('session.usage', (_, e) => {
    const u = usageOf(w)
    const wantsBreakdown = typeof e === 'object' && e !== null && 'breakdown' in e && e.breakdown !== undefined
    if (!wantsBreakdown) return { value: u }
    const threshold = w.threshold ?? 160_000
    return { value: { ...u, context: { ...u.context, breakdown: { isAutoCompactEnabled: true, autoCompactThreshold: threshold } } } } as never
  })
  on('process.run', (_, e) => {
    const argv = (e as { argv: readonly string[] }).argv
    if (argv[0] === 'git' && argv.includes('status')) return { value: { exitCode: 0, stdout: PORCELAIN, stderr: '' } } as never
    return { value: { exitCode: 1, stdout: '', stderr: 'not here' } } as never
  })
  on('fs.read', (_, e) => {
    const path = e.path
    if (path in files) return { value: (e as { as?: string }).as === 'bytes' ? { base64: files[path] } : files[path] } as never
    const [, kind, name] = /\/cockpit-(theme|addon)-([^/]+)\/cockpit-\1\.json$/.exec(path) ?? []
    if (name && paths().includes(path)) return { value: (kind === 'theme' ? KNOWN : ADDONS)[name] } as never
    throw new Error(`ENOENT: ${path}`)
  })
  on('fs.exists', (_, e) => ({ value: paths().includes(e.path) }) as never)
  on('fs.list', (_, e) => {
    const dir = String((e as { path?: string }).path)
    const inside = paths().filter(f => f.startsWith(`${dir}/`)).map(f => f.slice(dir.length + 1))
    if (inside.length === 0) throw new Error(`ENOENT: ${dir}`)
    const names = [...new Set(inside.map(f => f.split('/')[0] ?? ''))]
    return { value: names.map((name, i) => ({ name, kind: inside.includes(name) ? 'file' : 'dir', size: 1, mtimeMs: i, isLink: false })) } as never
  })
  on('fs.write', (_, e) => {
    files[e.path] = e.text
    return { value: undefined } as never
  })
  return { clock, files }
}

export const CONFIG = '/home/me/.claude/cockpit.json'

export const BAND = (over: Partial<{ isWorking: boolean; bodyColumns: number }> = {}) =>
  ({
    plugin: 'cockpit',
    component: 'AbovePrompt',
    requestId: 'band',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: over.isWorking ?? false,
      maxRows: 10,
      bodyColumns: over.bodyColumns ?? 160,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
      rows: [],
    },
  }) as const

export const STATUS = (columns = 140, text: string | null = null) =>
  ({
    plugin: 'cockpit',
    component: 'StatusLine',
    requestId: 'status',
    props: { text, isManaged: false, isWorking: false, maxRows: 3, columns },
  }) as const

export const HINT = (isWorking = false) =>
  ({
    plugin: 'cockpit',
    component: 'PromptHint',
    requestId: 'hint',
    props: { isDraft: false, isWorking, hint: '' },
  }) as const
