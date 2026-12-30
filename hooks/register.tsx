// cockpit: the band above the prompt (gauges and buttons), the line under it
// (model, cost, time, git, PR, tools), the review before compaction, pins,
// the recap after it, the cold-cache guard and the alerts.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderNode } from 'claude-code'

import type { Config, Connector, CostSample, Counters, Extensions, Gauges, GitInfo, IconSet, Pin, PluginRow, Review, ToolRun, TopState } from '../types'
import {
  allThemes,
  filePathIn,
  importThemes,
  liveScene,
  lookOf,
  applyMeasure,
  beep,
  cancelReview,
  compactionInstructions,
  configFile,
  confirmReview,
  fillFromAnswer,
  getLookResult,
  getRepoNotes,
  loadConfig,
  loadSessionData,
  openReview,
  recapAfterCompaction,
  refreshGit,
  refreshThreshold,
  REVIEW_PANE,
  rewriteDraft,
  savePins,
  setItemAction,
  showDraftRow,
  skinOf,
  toMsgs,
} from './lib/actions'
import { DEFAULTS, GLYPHS, levelColor, parseValue, setInFile } from './lib/config'
import type { Role } from './lib/config'
import { mcpKey, parsePluginList, prettyServer, serverOfTool } from './lib/core'
import { bar, styledBar, clockTime, contextPercent, costBuckets, fmtDuration, fmtPct, fmtTokens, fmtUsd, isNum, level, minutesLeft, prettyModel, ring, shortPath, sparkline } from './lib/core'
import { STATE_WORDS, t } from './lib/i18n'
import type { Strings } from './lib/i18n'
import { BASIC, findAddOn, findTheme } from './lib/packs'
import type { AddOn, Look, Skin, Theme } from './lib/packs'
import type { SceneData } from './lib/scene'
import { VERSION } from './lib/version'

// The values the drawings read (types/index.d.ts), declared where they are used so the checker can read them.
const configAtom = atom({ plugin: 'cockpit', key: 'config' } as const, DEFAULTS as Config)
const detailsOpenAtom = atom({ plugin: 'cockpit', key: 'detailsOpen' } as const, false)
const costsAtom = atom({ plugin: 'cockpit', key: 'costs' } as const, [] as CostSample[])
const countersAtom = atom({ plugin: 'cockpit', key: 'counters' } as const, { tools: 0, errors: 0, recent: [] } as Counters)
const extAtom = atom({ plugin: 'cockpit', key: 'extensions' } as const, { connectors: [], plugins: [], calls: {}, disabled: [], isLoaded: false } as Extensions)
const modelMenuAtom = atom({ plugin: 'cockpit', key: 'modelMenu' } as const, false)
const toolsPaneAtom = atom({ plugin: 'cockpit', key: 'toolsPane' } as const, 'all' as 'all' | 'errors')
const cwdAtom = atom({ plugin: 'cockpit', key: 'cwd' } as const, '')
const gaugesAtom = atom({ plugin: 'cockpit', key: 'gauges' } as const, {} as Gauges)
const gitAtom = atom({ plugin: 'cockpit', key: 'git' } as const, null as GitInfo | null)
const homeAtom = atom({ plugin: 'cockpit', key: 'home' } as const, '')
const iconsAtom = atom({ plugin: 'cockpit', key: 'icons' } as const, 'unicode' as IconSet)
const isCompactingAtom = atom({ plugin: 'cockpit', key: 'isCompacting' } as const, false)
const sceneFrameAtom = atom({ plugin: 'cockpit', key: 'sceneFrame' } as const, { t: 0, energy: 0 })
const isWorkingAtom = atom({ plugin: 'cockpit', key: 'isWorking' } as const, false)
const isRewritingAtom = atom({ plugin: 'cockpit', key: 'isRewriting' } as const, false)
const lastDraftAtom = atom({ plugin: 'cockpit', key: 'lastDraft' } as const, null as string | null)
const modelAtom = atom({ plugin: 'cockpit', key: 'model' } as const, '')
const nowAtom = atom({ plugin: 'cockpit', key: 'now' } as const, 0)
const pinsAtom = atom({ plugin: 'cockpit', key: 'pins' } as const, [] as Pin[])
const prAtom = atom({ plugin: 'cockpit', key: 'pr' } as const, null as string | null)
const problemsAtom = atom({ plugin: 'cockpit', key: 'problems' } as const, [] as string[])
const reviewAtom = atom({ plugin: 'cockpit', key: 'review' } as const, { status: 'idle', items: [] } as Review)
const topStateAtom = atom({ plugin: 'cockpit', key: 'topState' } as const, 'full' as TopState)

type $ = EngineInterface

const EXT_PANE = 'cockpit-extensions'
const DISABLED_KEY = 'connectors:disabled'

/** The connectors cockpit holds back at a session's start (their keys), kept across sessions. */
async function disabledServers($: $): Promise<string[]> {
  const v = await $.store.get(DISABLED_KEY).catch(() => undefined)
  return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : []
}

/** Records how a connector's connection went, by its key. */
async function noteServer($: $, name: string, state: Connector['state'], message?: string): Promise<void> {
  const key = mcpKey(name)
  await update($, extAtom, x => ({
    ...x,
    connectors: [...x.connectors.filter(k => k.key !== key), { key, name, state, tools: x.connectors.find(k => k.key === key)?.tools ?? 0, ...(message ? { message } : {}) }],
  }))
}

/** Reads the connected servers (from the tools), the plugins (the CLI, else the commands) and what cockpit holds back. */
async function refreshExtensions($: $): Promise<void> {
  const tools = await $.tool.list().catch(() => [])
  const perServer: Record<string, number> = {}
  for (const tool of tools) {
    const key = tool.mcp ? serverOfTool(tool.name) : undefined
    if (key) perServer[key] = (perServer[key] ?? 0) + 1
  }
  const commands = await $.command.list().catch(() => [])
  const perPlugin: Record<string, number> = {}
  for (const c of commands) if (c.plugin) perPlugin[c.plugin] = (perPlugin[c.plugin] ?? 0) + 1
  let listed: ReturnType<typeof parsePluginList> = []
  try {
    const r = await $.process.run(['claude', 'plugin', 'list', '--json'], { timeoutMs: 10_000 })
    if (r.exitCode === 0) listed = parsePluginList(r.stdout)
  } catch {
    // no CLI here: the commands name the plugins that are on
  }
  // Claude Code's own bundled plugins (cc-plugin-…) are not the person's to manage here.
  const plugins: PluginRow[] = (
    listed.length
      ? listed.map(p => ({ ...p, commands: perPlugin[p.name] ?? 0 }))
      : Object.entries(perPlugin).map(([name, n]) => ({ id: name, name, version: '', enabled: true, commands: n }))
  ).filter(p => !p.name.startsWith('cc-plugin-'))
  const disabled = await disabledServers($)
  await update($, extAtom, x => {
    // A server noted as connected whose tools are gone was renamed or dropped: only what serves tools now counts as on.
    const known = tools.length > 0 ? x.connectors.filter(k => k.state !== 'on' || perServer[k.key] !== undefined) : x.connectors
    const byKey = new Map(known.map(k => [k.key, k] as const))
    for (const [key, n] of Object.entries(perServer)) byKey.set(key, { ...(byKey.get(key) ?? { key, name: key }), key, state: 'on', tools: n })
    const connectors = [...byKey.values()].sort((a, b) => prettyServer(a.name).localeCompare(prettyServer(b.name)))
    return { ...x, connectors, plugins: plugins.sort((a, b) => a.name.localeCompare(b.name)), disabled, isLoaded: true }
  })
}

/** How many choices Claude's question holds. */
const MAX_CHOICES = 4

/**
 * Asks which of a theme's AddOns to keep, in Claude's own question: the arrows move, Enter
 * keeps. Null when it was left, or when nobody can be asked.
 */
async function askAddOn($: $, theme: Theme): Promise<AddOn | null> {
  const s = t((await read($, configAtom)).lang)
  const all = Object.values(theme.addons)
  if (all.length < 2 || all.length > MAX_CHOICES) return null
  try {
    return findAddOn(theme, await $.ui.ask(s.addonQuestion(theme.title), { options: all.map(a => a.name), header: theme.title.slice(0, 12) })) ?? null
  } catch {
    return null
  }
}

/** The themes in the order they are listed: those that dress the app, then the bar alone, each by name. */
function listedThemes(): { living: Theme[]; plain: Theme[] } {
  const all = Object.values(allThemes()).sort((a, b) => a.title.localeCompare(b.title))
  const isLiving = (th: Theme) => Object.values(th.addons).some(a => a.look)
  return { living: all.filter(isLiving), plain: all.filter(th => !isLiving(th)) }
}

/** The themes as Claude's questions can hold them: all in one, or pages that each keep a choice to turn to the next. */
function themePages(): Theme[][] {
  const { living, plain } = listedThemes()
  const all = [...living, ...plain]
  if (all.length <= MAX_CHOICES) return [all]
  const size = MAX_CHOICES - 1
  return Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size))
}

/** What each choice of a page of themes is, by its label; undefined for any other question. */
function themeHints(cfg: Config, s: Strings, question: string): Record<string, string> | undefined {
  const pages = themePages()
  const i = pages.findIndex((_, k) => s.themeQuestion(k + 1, pages.length) === question)
  if (i < 0) return undefined
  const themes = (pages[i] ?? []).map(th => [th.title, `${th.description[cfg.lang]}${th.name === cfg.theme ? s.addonCurrent : ''}`] as const)
  return Object.fromEntries([...themes, ...(pages.length > 1 ? [[s.themeMore, s.themeMoreHint(i + 1 === pages.length)] as const] : [])])
}

/**
 * Asks which theme to put on, in Claude's own question: the arrows move, Enter puts it on. A name
 * typed instead is taken as after the command. Null when it was left, when there is nothing to
 * choose, or when nobody can be asked.
 */
async function askTheme($: $, cfg: Config, s: Strings): Promise<string | null> {
  const pages = themePages()
  if (pages.length === 1 && (pages[0]?.length ?? 0) < 2) return null
  try {
    for (let i = 0; ; i = (i + 1) % pages.length) {
      const question = s.themeQuestion(i + 1, pages.length)
      const answer = await $.ui.ask(question, { options: Object.keys(themeHints(cfg, s, question) ?? {}), header: 'cockpit' })
      if (answer !== s.themeMore) return pages[i]?.find(th => th.title === answer)?.name ?? answer.trim()
    }
  } catch {
    return null
  }
}

/** What each choice of a /cockpit:cmd question does, by its label; undefined for any other question. */
function cmdHints(s: Strings, question: string): Record<string, string> | undefined {
  if (question === s.cmdFamilyQuestion) return Object.fromEntries(s.cmdFamilies.map(f => [f.name, Object.keys(f.commands).join(', ')]))
  const family = s.cmdFamilies.find(f => s.cmdQuestion(f.name) === question)
  return family && { ...family.commands, [s.cmdBack]: s.cmdBackHint }
}

/**
 * Asks which of cockpit's commands to run, in Claude's own question, the one thing an app gives the
 * arrows to without a click: a family, then a command. What is typed instead of picked is taken as a
 * command line. Null when it was left, or when nobody can be asked.
 */
async function askCommand($: $, s: Strings): Promise<string | null> {
  const ask = (question: string, header: string) => $.ui.ask(question, { options: Object.keys(cmdHints(s, question) ?? {}), header })
  try {
    for (;;) {
      const picked = await ask(s.cmdFamilyQuestion, 'cockpit')
      const family = s.cmdFamilies.find(f => f.name === picked)
      const answer = family ? await ask(s.cmdQuestion(family.name), family.name) : picked
      if (answer !== s.cmdBack) return answer.trim().replace(/^\/?(?:cockpit:)?/, '')
    }
  } catch {
    return null
  }
}

/** Opens the window of plugins and connectors, read afresh. */
async function openExtPane($: $): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  await $.ui.close({ id: EXT_PANE }).catch(() => undefined)
  void $.ui.open({ id: EXT_PANE, title: s.extTitle, focus: true, closeOnEscape: true }).catch(() => undefined)
  await refreshExtensions($)
}

/** Turns a connector off (held back from the next session) or on again (connected now when it can be). */
async function toggleConnector($: $, k: Connector): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  const disabled = await disabledServers($)
  const isOff = disabled.includes(k.key)
  const next = isOff ? disabled.filter(x => x !== k.key) : [...disabled, k.key]
  await $.store.set(DISABLED_KEY, next)
  await update($, extAtom, x => ({ ...x, disabled: next }))
  if (!isOff || k.state === 'on') return
  const r = await $.mcp.connect(k.name).catch(() => undefined)
  if (r?.isConnected) {
    await noteServer($, k.name, 'on')
    $.ui.toast(s.extConnected(prettyServer(k.name)))
  } else if (r) $.ui.toast(s.extToggleFailed(prettyServer(k.name), r.message))
  await refreshExtensions($)
}

/** Turns a plugin on or off with the CLI; it changes at the next session. */
async function togglePlugin($: $, p: PluginRow): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  const r = await $.process.run(['claude', 'plugin', p.enabled ? 'disable' : 'enable', p.id], { timeoutMs: 20_000 }).catch(() => undefined)
  if (!r || r.exitCode !== 0) {
    $.ui.toast(s.extToggleFailed(p.name, (r?.stderr || r?.stdout || '?').trim().slice(0, 160)))
    return
  }
  await update($, extAtom, x => ({ ...x, plugins: x.plugins.map(q => (q.id === p.id ? { ...q, enabled: !p.enabled } : q)) }))
}

const TOOLS_PANE = 'cockpit-tools'
/** The band's last width in the apps, for the doctor (helps set top.numbersBelow). */
let lastAppColumns: number | undefined
const RECENT_RUNS = 50

/** A short reminder of what a tool call worked on: its command, file, pattern or address (the arguments sit on the event itself). */
function toolLabel(input: unknown): string {
  if (!input || typeof input !== 'object') return ''
  const o = input as Record<string, unknown>
  for (const k of ['command', 'file_path', 'notebook_path', 'path', 'pattern', 'url', 'query', 'description', 'prompt']) {
    const v = o[k]
    if (typeof v === 'string' && v.trim()) {
      const one = v.trim().replace(/\s+/g, ' ')
      return one.length > 80 ? `${one.slice(0, 79)}…` : one
    }
  }
  return ''
}

/** The models offered under the model's name: `/model` alias and the id the bar names them by (to update with the models). */
const MODELS = [
  { alias: 'opus', id: 'claude-opus-5-6' },
  { alias: 'sonnet', id: 'claude-sonnet-5-6' },
  { alias: 'haiku', id: 'claude-haiku-5-5' },
] as const

/** One color a family, in the theme's own roles: the model's name and its choices share them. */
function familyColor(th: { colors: Record<Role, string> }, id: string): string {
  const family = /(opus|sonnet|haiku)/i.exec(id)?.[1]?.toLowerCase()
  return family === 'sonnet' ? th.colors.git : family === 'haiku' ? th.colors.ok : th.colors.model
}

/** Closes the choices, then runs `/model <alias>`, as typing it would. */
async function pickModel($: $, alias: string): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  await update($, modelMenuAtom, () => false)
  try {
    await $.command.run({ command: 'model', args: alias })
  } catch {
    $.ui.toast(s.modelFailed(alias))
    return
  }
  await refreshThreshold($)
}

/** Opens the small window that lists the tool calls, or only the failed ones. */
async function openToolsPane($: $, which: 'all' | 'errors'): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  await update($, toolsPaneAtom, () => which)
  await $.ui.close({ id: TOOLS_PANE }).catch(() => undefined)
  void $.ui.open({ id: TOOLS_PANE, title: which === 'errors' ? s.errorsTitle : s.toolsTitle, focus: true, closeOnEscape: true }).catch(() => undefined)
}

/** Compacter: always at 0, else from that share of the context. */
function compactShown(ctx: number | undefined, cfg: Config): boolean {
  return cfg.compact.buttonAt === 0 || (isNum(ctx) && ctx >= cfg.compact.buttonAt)
}

const NEXT_STATE: Record<TopState, TopState> = { full: 'reduced', reduced: 'hidden', hidden: 'full' }

/** The plugin's markdown commands. All but `prompt` are answered here, so no model turn runs. */
const CMD = {
  bar: 'cockpit:bar',
  draft: 'cockpit:draft',
  theme: 'cockpit:theme',
  addon: 'cockpit:ao',
  import: 'cockpit:import',
  settings: 'cockpit:settings',
  doctor: 'cockpit:doctor',
  pins: 'cockpit:pins',
  compress: 'cockpit:compress',
  prompt: 'cockpit:prompt',
  cmd: 'cockpit:cmd',
} as const

// Module values: they start over at each reload, which session.start refills.
let working = false
let reminded = false
let budgetStep = 0
const limitAlerted = new Set<string>()
let cacheTimer: { cancel: () => void } | undefined
let pendingFill = false
let sawStatusCommand = false
/** The scenes' timer, when the person or Claude last did something, and when letters last came from either. */
let sceneTimer: { cancel: () => void } | undefined
let lastActivity = 0
let lastLetters = -Infinity
/**
 * The scene's time and energy, and when it was last redrawn. For a theme that reads `eased`: the
 * context as shown, against which threshold, and when it passed each of its last whole percents,
 * newest first.
 */
const scene = { t: 0, energy: 0, drawnAt: 0, isEased: false, eased: undefined as number | undefined, threshold: undefined as number | undefined, passed: [] as number[] }
/**
 * Four pictures a second while letters come, one otherwise: each is a download. Never more than
 * four, so that no spot of a peak can flash over twice a second. After ten minutes with nothing
 * happening the scene rests.
 */
const BEAT_MS = 250
const CALM_MS = 1000
const REST_AFTER_MS = 10 * 60_000
/** While the shown context rises, and until what a percent sets off has ended, two pictures a second. */
const RISE_MS = 500
const RISE_ENDS_MS = 5000
const PASSED_KEPT = 12
/** How long after the last letter the peaks hold, before they fall. */
const LETTERS_MS = 900
/** A sent message is one event, not a stream of letters: its peak holds this much longer. */
const SENT_EXTRA_MS = 700
/** Claude at work with nothing to read yet: a discreet stir. */
const PREPARING = 0.15
/** The draft's length at the last autocomplete ask, to tell a letter from a move of the caret. */
let draftLength = 0
/** Where the scene was last drawn, for the diagnosis. */
let lastDrawn: { scene: string; surface: string } | undefined
/** The last picture of each scene, by the pack's own object, and why one could not be drawn, for the diagnosis. */
const pictures = new WeakMap<object, { key: string; svg: string }>()
const sceneProblems = new Map<string, string>()
/** What a still picture shows beside the context. */
const STILL: SceneData = { ctx: 0, cacheMin: 0, isWorking: false, tools: 0, errors: 0, pulses: [], t: 0, energy: 0 }
/** The last theme's file a message named: what an import without a name takes. */
let lastFile: string | undefined

/** Runs work in the background; a failure there (the session ended) is dropped. */
const bg = (p: Promise<unknown>) => void p.catch(() => undefined)

/** The band: full, reduced or hidden; the next of them when none is named. */
async function runBar($: $, args: string): Promise<string> {
  const s = t((await read($, configAtom)).lang)
  const word = args.toLowerCase()
  const current = await read($, topStateAtom)
  const target = word === '' ? NEXT_STATE[current] : STATE_WORDS[word]
  if (!target) return s.stateUsage
  await update($, topStateAtom, () => target)
  await $.store.set('topState', target)
  return s.stateSet(s.stateNames[target])
}

/** Shows the draft the person wrote first, and puts it back in an empty box. */
async function runDraft($: $): Promise<string> {
  const s = t((await read($, configAtom)).lang)
  const draft = await read($, lastDraftAtom)
  if (!draft) return s.noDraft
  let isBack = false
  try {
    if (!(await $.prompt.read()).text.trim()) isBack = (await $.prompt.fill({ text: draft, mode: 'replace' })).isFilled
  } catch {
    // no prompt box: the output still shows it
  }
  return `${s.draftTitle}\n\n${draft}${isBack ? `\n\n${s.draftBack}` : ''}`
}

/** Puts on the theme named, or the one picked with the arrows; the list when none was. */
async function runTheme($: $, args: string): Promise<string> {
  // Read again: a theme may have been installed or removed since.
  const cfg = await loadConfig($)
  const s = t(cfg.lang)
  const typed = args || (await askTheme($, cfg, s))
  if (typed) {
    const { theme, addon } = findTheme(allThemes(), typed)
    if (!theme) return s.themeUnknown(typed, Object.keys(allThemes()).join(', '))
    return await chooseTheme($, theme, addon)
  }
  const line = (th: Theme) => {
    const others = Object.values(th.addons)
    return `${th.name === cfg.theme ? '●' : '○'} ${th.name.padEnd(10)} ${th.description[cfg.lang]}${others.length > 1 ? `\n  ${' '.repeat(10)} AddOns : ${others.map(a => `${a.name}${th.name === cfg.theme && a.id === skinOf(cfg).id ? ' ●' : ''}`).join(', ')}` : ''}`
  }
  const { living, plain } = listedThemes()
  const part = (head: string, lines: string[]) => (lines.length ? ['', head, ...lines] : [])
  return [s.themesHead, ...part(s.themesLiving, living.map(line)), ...part(s.themesPlain, plain.map(line)), '', living.length + plain.length > 1 ? s.themeFilesHint : s.themesNone].join('\n')
}

/** Chooses among the AddOns of the theme that is on. */
async function runAddOn($: $, args: string): Promise<string> {
  const cfg = await loadConfig($)
  const s = t(cfg.lang)
  const { theme, id } = skinOf(cfg)
  const typed = args
  if (typed) return await chooseTheme($, theme, typed)
  const kept = await askAddOn($, theme)
  if (kept) return await chooseTheme($, theme, kept.id)
  return [s.addonsHead(theme.title), ...Object.values(theme.addons).map(a => `${a.id === id ? '●' : '○'} ${a.name}${a.description[cfg.lang] ? `, ${a.description[cfg.lang]}` : ''}`)].join('\n')
}

/** Shows the settings, or changes one. */
async function runSettings($: $, args: string): Promise<string> {
  const cfg = await read($, configAtom)
  const s = t(cfg.lang)
  if (!args) {
    const problems = await read($, problemsAtom)
    const tail = problems.length ? ['', s.configProblems, ...problems.map(p => `- ${p}`)] : []
    return [s.configPath(await configFile($)), '', JSON.stringify(cfg, null, 2), ...tail].join('\n')
  }
  const [first = '', ...rest] = args.split(/\s+/)
  if (first === 'reset' && rest[0]) {
    const problem = await writeSettings($, [[rest[0], undefined]])
    return problem ?? s.configRemoved(rest[0])
  }
  if (!rest.length) return s.configUsage
  const value = parseValue(rest.join(' '))
  const problem = await writeSettings($, [[first, value]])
  return problem ?? s.configSet(first, JSON.stringify(value))
}

/** Lists the pins, or takes some off. */
async function runPins($: $, args: string): Promise<string> {
  const s = t((await read($, configAtom)).lang)
  const list = await read($, pinsAtom)
  const [word = '', n] = args.toLowerCase().split(/\s+/)
  if (word === 'vider' || word === 'clear') {
    await savePins($, [])
    return s.pinsCleared
  }
  if (word === 'retirer' || word === 'remove') {
    const i = Number(n) - 1
    if (!Number.isInteger(i) || i < 0 || i >= list.length) return s.pinsUsage
    await savePins($, list.filter((_, k) => k !== i))
    return s.pinRemoved(i + 1)
  }
  if (word) return s.pinsUsage
  if (list.length === 0) return s.pinsNone
  return [s.pinsHeadCmd, ...list.map((p, i) => `${i + 1}. ${p.title} (${p.text.length} car., ${p.source})`)].join('\n')
}

/** What a command of cockpit's own does, and the text it shows; the two others are prompts for Claude. */
async function runOwn($: $, command: string, args: string): Promise<string | void> {
  switch (command) {
    case CMD.bar:
      return runBar($, args)
    case CMD.draft:
      return runDraft($)
    case CMD.theme:
      return runTheme($, args)
    case CMD.addon:
      return runAddOn($, args)
    case CMD.import:
      return runImport($, args)
    case CMD.settings:
      return runSettings($, args)
    case CMD.pins:
      return runPins($, args)
    case CMD.compress:
      return openReview($)
    case CMD.doctor:
      return doctor($)
  }
}

/** Command output the person sees and the model never reads. */
const display = { isTextDisplayOnly: true } as const

export const register: Register = on => {
  // ------------------------------------------------------------------ start
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const cfg = await loadConfig($)
    lastActivity = await $.clock.now()
    syncSceneClock($, cfg)
    await loadSessionData($)
    const stored = await $.store.get('topState')
    await update($, topStateAtom, () => (stored === 'full' || stored === 'reduced' || stored === 'hidden' ? stored : cfg.top.state))
    const home = (await $.env.get('HOME')) ?? ''
    await update($, homeAtom, () => home)
    const dir = await $.session.cwd()
    await update($, cwdAtom, () => dir)
    await applyMeasure($, await $.session.usage())
    await refreshThreshold($)
    bg(refreshGit($, true))
    bg(refreshExtensions($))
    $.clock.every(30_000, () => {
      bg(
        (async () => {
          const at = await $.clock.now()
          await update($, nowAtom, () => at)
          if (!working) await refreshGit($)
        })(),
      )
    })
    return result
  })

  // --------------------------------------------------------------- measures
  on('session.measure', async ($, e, next) => {
    const before = await read($, gaugesAtom)
    await applyMeasure($, e)
    if (e.changed.includes('context') && before.threshold === undefined) await refreshThreshold($)
    await alerts($, e.changed.includes('promptCache'))
    return next(e)
  })

  // ---------------------------------------------------------------- prompts
  on('prompt.submit', async ($, e, next) => {
    lastActivity = await $.clock.now()
    if (e.command?.name === CMD.prompt) pendingFill = true
    const kind = e.origin?.kind
    // A file joined to a message shows as its path: a pack among them waits for an import.
    const joined = filePathIn(e.text)
    if (joined) lastFile = joined
    // An app that writes the path before the command hides it from Claude Code: cockpit runs it all the same.
    // Only file references may stand before it: a sentence that speaks of the command is a message like any other.
    const [, given] = e.command ? [] : (/^(?:\s*@(?:"[^"]*"|\S+))+\s*\/cockpit:import\b([^]*)$/i.exec(e.text) ?? [])
    if (given !== undefined) return { drop: await runImport($, given) }
    if (e.command || e.isMeta || !(kind === undefined || kind === 'composer' || kind === 'sdk' || kind === 'bridge')) return next(e)
    return coldCacheGuard($, e.text, () => {
      // The message lands in the conversation: a leap a browser can show, since it keeps the typing to itself.
      bg(noteLetters($, SENT_EXTRA_MS))
      return next(e)
    })
  })

  // Letters the person types, in the terminal or in an app's own box: a bare move of the caret
  // brings none. Nothing here waits, so typing never does either.
  on('prompt.edit', ($, e, next) => {
    if (e.inputText !== '') bg(noteLetters($))
    return next(e)
  })
  // For an app that reports its box through its autocomplete alone: the draft grew.
  on('prompt.autocomplete', ($, e, next) => {
    if (e.text.length > draftLength) bg(noteLetters($))
    draftLength = e.text.length
    return next(e)
  })
  // Claude's answer as it is sent, passed on untouched: its text only, not its thinking or a tool's arguments.
  on('turn.step', async function* ($, e, next) {
    for await (const chunk of next(e)) {
      if (chunk.kind === 'text' && e.agentId === undefined) bg(noteLetters($))
      yield chunk
    }
  })

  on('turn.start', async ($, e, next) => {
    lastActivity = await $.clock.now()
    if (e.agentId === undefined) {
      working = true
      await update($, isWorkingAtom, () => true)
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined) return result
    working = false
    await update($, isWorkingAtom, () => false)
    const cfg = await read($, configAtom)
    if (pendingFill) {
      pendingFill = false
      if (!e.isAborted) await fillFromAnswer($, e.answer)
    }
    if (!e.isAborted && e.durationMs >= cfg.alerts.taskMinSeconds * 1000) {
      if (cfg.alerts.taskToast) $.ui.toast(t(cfg.lang).taskDone(fmtDuration(e.durationMs)))
      if (cfg.alerts.taskBeep) bg(beep($))
    }
    if (!e.isAborted && lookOf(cfg)?.horizon) bg(placeHorizon($))
    bg(refreshGit($, true))
    return result
  })

  // ------------------------------------------------------------------ tools
  on('tool.call', async ($, e, next) => {
    const r = await next(e)
    const isError = 'deny' in r || r.isError === true
    const used = serverOfTool(String(e.tool))
    const skill = e.tool === 'Skill' ? String((e as { skill?: unknown }).skill ?? '') : ''
    const usedKey = used ? `mcp:${used}` : skill.includes(':') ? `plugin:${skill.split(':')[0]}` : ''
    if (usedKey) await update($, extAtom, x => ({ ...x, calls: { ...x.calls, [usedKey]: (x.calls[usedKey] ?? 0) + 1 } }))
    const run: ToolRun = { tool: String(e.tool), label: toolLabel(e), isError, at: await $.clock.now() }
    await update($, countersAtom, c => ({ tools: c.tools + 1, errors: c.errors + (isError ? 1 : 0), recent: [...(c.recent ?? []), run].slice(-RECENT_RUNS) }))
    if (['Bash', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(String(e.tool))) bg(refreshGit($))
    return r
  })

  // ------------------------------------------------------------- compaction
  on('session.compact', async ($, e, next) => {
    if (e.trigger === 'precompute' || e.agentId !== undefined) return next(e)
    let rows = Array.isArray(e.messages) ? e.messages : []
    if (rows.length === 0) {
      const got = await $.session.messages({ last: 150 }).catch(() => [])
      rows = 'deny' in got ? [] : got
    }
    const before = toMsgs(rows)
    const instructions = await compactionInstructions($, e.instructions)
    const r = await next(instructions === e.instructions ? e : { ...e, instructions })
    if (!r.skip) {
      reminded = false
      await update($, gaugesAtom, g => ({ ...g, threshold: undefined }))
      await recapAfterCompaction($, before)
    }
    return r
  })

  // --------------------------------------------------------------- commands
  on('command.run', { command: [CMD.bar, CMD.draft, CMD.theme, CMD.addon, CMD.import, CMD.settings, CMD.pins, CMD.compress, CMD.doctor] }, async ($, e) => {
    const text = await runOwn($, e.command, (e.args ?? '').trim())
    return text === undefined ? { ...display } : { text, ...display }
  })

  // The directory of the commands: one is picked, and runs.
  on('command.run', { command: CMD.cmd }, async $ => {
    const s = t((await read($, configAtom)).lang)
    const line = await askCommand($, s)
    if (!line) return { ...display }
    const [, name = '', args = ''] = /^(\S+)\s*([^]*)$/.exec(line) ?? []
    if (!s.cmdFamilies.some(f => Object.hasOwn(f.commands, name))) return { text: s.cmdUnknown(name), ...display }
    if (name === 'prompt' && !args) {
      // It rewrites what follows it: the person writes that first.
      await $.prompt.fill({ text: `/${CMD.prompt} `, mode: 'replace' }).catch(() => undefined)
      return { text: s.cmdDraftFirst, ...display }
    }
    const command = `cockpit:${name}`
    if (name === 'prompt' || name === 'transfert') {
      // Claude's to answer. A command cannot start another while it runs: this one goes once it is over.
      if (name === 'prompt') pendingFill = true
      $.clock.after(50, () => bg($.command.run({ command, args })))
      return { ...display }
    }
    // Run here: a plugin's own hooks do not hear the commands it calls.
    const text = await runOwn($, command, args)
    return { text: `❯ /${command}${args && ` ${args}`}${text ? `\n${text}` : ''}`, ...display }
  })


  // ------------------------------------------- the draft row in the conversation
  on('ui.render', { plugin: 'cockpit', component: 'draft' }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const s = t((await read($, configAtom)).lang)
    const text = typeof e.props.text === 'string' ? e.props.text : ''
    const body = text.startsWith(`${s.draftTitle}\n\n`) ? text.slice(s.draftTitle.length + 2) : text
    return (
      <Box flexDirection="column">
        <Text bold color="warning">
          {s.draftTitle}
        </Text>
        <Text dimColor>{body}</Text>
      </Box>
    )
  })

  // --------------------------------------------------------- the review pane
  // A connector turned off in cockpit stays out of the session; the others are noted as they connect.
  on('mcp.connect', async ($, e, next) => {
    const s = t((await read($, configAtom)).lang)
    if ((await disabledServers($)).includes(mcpKey(e.server))) {
      await noteServer($, e.server, 'off')
      return { value: { isConnected: false, reason: 'disabled', message: s.extDisabledMsg } } as never
    }
    const r = await next(e)
    const v = (r as { value?: { isConnected: boolean; reason?: string; message?: string } }).value
    if (v) await noteServer($, e.server, v.isConnected ? 'on' : v.reason === 'auth' ? 'auth' : v.reason === 'disabled' ? 'off' : 'failed', v.isConnected ? undefined : v.message)
    return r
  })

  on('ui.render', { component: 'Pane', requestId: EXT_PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const cfg = await read($, configAtom)
    const s = t(cfg.lang)
    const th = skinOf(cfg)
    const ascii = (await read($, iconsAtom)) === 'ascii'
    const x = await read($, extAtom)
    const dot = (isOn: boolean) => <Text color={isOn ? th.colors.ok : th.colors.muted}>{isOn ? (ascii ? '*' : '●') : ascii ? 'o' : '○'} </Text>
    const facts = (parts: string[]) => {
      const text = parts.filter(Boolean).join(' · ')
      return text ? <Text color={th.colors.muted}>{`   ${text}`}</Text> : null
    }
    // Two lines a row: the name and its switch, then what it holds, so nothing is cut in a narrow window.
    const row = (key: string, left: unknown[], button: unknown, details?: unknown) => (
      <Box key={key} flexDirection="column">
        <Box justifyContent="space-between" alignItems="center" columnGap={2}>
          <Text wrap="truncate-end">{left as never}</Text>
          {button as never}
        </Box>
        {details as never}
      </Box>
    )
    return (
      <Box flexDirection="column" gap="sm">
        {x.isLoaded ? null : <Text dimColor>{s.extLoading}</Text>}
        <Text bold>{s.extConnectors}</Text>
        {x.connectors.length === 0 ? <Text dimColor>{s.extEmpty}</Text> : null}
        {x.connectors.map(k => {
          const off = x.disabled.includes(k.key)
          const calls = x.calls[`mcp:${k.key}`] ?? 0
          const state = off ? (k.state === 'on' ? s.extOffNext : s.extOff) : k.state === 'auth' ? s.extAuth : k.state === 'failed' ? s.extFailed : k.state === 'off' ? s.extOff : ''
          const canToggle = k.state !== 'auth'
          return row(
            `con-${k.key}`,
            [dot(k.state === 'on' && !off), <Text>{prettyServer(k.name)}</Text>],
            canToggle ? <Button key={`con-btn-${k.key}`} label={off ? s.extEnable : s.extDisable} onPress={() => void toggleConnector($, k)} /> : null,
            facts([state, k.state === 'on' ? s.extCalls(calls) : '', k.tools ? s.extTools(k.tools) : '']),
          )
        })}
        <Text bold>{s.extPlugins}</Text>
        {x.plugins.length === 0 ? <Text dimColor>{s.extEmpty}</Text> : null}
        {x.plugins.map(p => {
          const isSelf = p.name === 'cockpit'
          const calls = x.calls[`plugin:${p.name}`] ?? 0
          return row(
            `plug-${p.id}`,
            [dot(p.enabled), <Text>{p.version ? `${p.name} ${p.version}` : p.name}</Text>],
            isSelf ? null : <Button key={`plug-btn-${p.id}`} label={p.enabled ? s.extDisable : s.extEnable} onPress={() => void togglePlugin($, p)} />,
            facts([p.enabled ? '' : s.extOff, p.commands ? s.extCommands(p.commands) : '', calls ? s.extCalls(calls) : '', isSelf ? s.extSelf : '']),
          )
        })}
        <Text dimColor>{s.extNote}</Text>
        <Box>
          <Button key="close" hotkey="x" autoFocus label={s.close} onPress={() => void $.ui.close({ id: EXT_PANE })} />
        </Box>
      </Box>
    )
  })

  // `$.ui.ask` takes the choices' names alone: cockpit's own questions, and no other, are drawn
  // with what each choice does, and a small picture of it for an AddOn.
  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const cfg = await read($, configAtom)
    const s = t(cfg.lang)
    const [q, ...others] = e.props.questions as { question?: string; options?: { label: string }[] }[]
    const { theme, id } = skinOf(cfg)
    const hints = q?.question && others.length === 0 ? (cmdHints(s, q.question) ?? themeHints(cfg, s, q.question)) : undefined
    if (q && hints) return next({ ...e, props: { ...e.props, questions: [{ ...q, options: (q.options ?? []).map(o => ({ ...o, description: hints[o.label] ?? '' })) }] } })
    if (!q || others.length > 0 || q.question !== s.addonQuestion(theme.title)) return next(e)
    const options = (q.options ?? []).map(o => {
      const a = Object.values(theme.addons).find(x => x.name === o.label)
      // No-break spaces: a drawing's indent is not a code block's.
      return a ? { ...o, description: `${a.description[cfg.lang]}${a.id === id ? s.addonCurrent : ''}`, ...(a.preview ? { preview: a.preview.replaceAll(' ', '\u00a0') } : {}) } : o
    })
    return next({ ...e, props: { ...e.props, questions: [{ ...q, options }] } })
  })
  on('ui.render', { component: 'Pane', requestId: TOOLS_PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const cfg = await read($, configAtom)
    const s = t(cfg.lang)
    const th = skinOf(cfg)
    const ascii = (await read($, iconsAtom)) === 'ascii'
    const which = await read($, toolsPaneAtom)
    const c = await read($, countersAtom)
    const runs = (c.recent ?? []).filter(r => which === 'all' || r.isError).slice().reverse()
    const room = Math.max(20, e.props.bodyColumns - 18)
    const cut = (x: string) => (x.length > room ? `${x.slice(0, room - 1)}…` : x)
    return (
      <Box flexDirection="column" gap="sm">
        <Text dimColor>
          {which === 'errors' ? s.errors(c.errors) : s.tools(c.tools)} {runs.length > 0 && runs.length < (which === 'errors' ? c.errors : c.tools) ? s.toolsMore(runs.length) : ''}
        </Text>
        {runs.length === 0 ? <Text>{(which === 'errors' ? c.errors : c.tools) > 0 ? s.toolsBefore : s.toolsEmpty}</Text> : null}
        {runs.map((r, i) => (
          <Text key={`run-${i}`} wrap="truncate-end">
            <Text color={r.isError ? th.colors.crit : th.colors.ok}>{r.isError ? (ascii ? 'x' : '✘') : ascii ? 'v' : '✔'} </Text>
            <Text bold>{r.tool}</Text>
            {r.label ? <Text color={th.colors.muted}>  {cut(r.label)}</Text> : null}
          </Text>
        ))}
        <Box>
          <Button key="close" hotkey="x" autoFocus label={s.close} onPress={() => void $.ui.close({ id: TOOLS_PANE })} />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: REVIEW_PANE }, async ($, e) => {
    const { Box, Button, Progress, Select, Text } = $.ui.resolve(e)
    const s = t((await read($, configAtom)).lang)
    const v = await read($, reviewAtom)
    const ascii = (await read($, iconsAtom)) === 'ascii'
    const mark = ascii ? { message: '>', answer: '*', file: '#' } : { message: '›', answer: '✦', file: '▤' }
    const groups = (['message', 'answer', 'file'] as const).map(kind => ({ kind, items: v.items.filter(i => i.kind === kind) })).filter(g => g.items.length > 0)
    const options = [
      { value: 'keep', label: s.reviewKeep },
      { value: 'repo', label: s.reviewRepo },
      { value: 'summary', label: s.reviewSummary },
    ]
    const room = Math.max(20, e.props.bodyColumns - 20)
    const cut = (x: string) => (x.length > room ? `${x.slice(0, room - 1)}…` : x)
    return (
      <Box flexDirection="column" gap="sm">
        <Text dimColor>{s.reviewIntro}</Text>
        {v.status === 'refining' ? <Progress label={s.reviewRefining} /> : null}
        {v.status === 'working' ? <Progress label={s.reviewWorking} /> : null}
        {v.items.length === 0 ? <Text>{s.reviewEmpty}</Text> : null}
        {groups.map(g => (
          <Box key={`group-${g.kind}`} flexDirection="column">
            <Text bold>
              {mark[g.kind]} {s.reviewGroups[g.kind]}
            </Text>
            {g.items.map(item => (
              <Select
                key={`item-${item.id}`}
                label={`  ${cut(item.title)}`}
                options={options}
                value={item.action}
                onSelect={value => void setItemAction($, item.id, value === 'keep' || value === 'repo' ? value : 'summary')}
              />
            ))}
          </Box>
        ))}
        <Box gap="sm">
          <Button key="go" variant="primary" hotkey="c" autoFocus label={s.reviewGo} onPress={() => void confirmReview($)} />
          <Button key="cancel" hotkey="x" label={s.reviewCancel} onPress={() => void cancelReview($)} />
        </Box>
      </Box>
    )
  })

  // ------------------------------------------------ the scene behind the app
  // The look's moving scene (desktop and mobile apps), redrawn when the figures it shows change.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== 'cockpit') return next(e)
    const look = lookOf(await read($, configAtom))
    const svg = look?.id === e.props.scene && look.place === 'fond' ? await drawScene($, look, e.surface) : undefined
    if (!look || svg === undefined) return next(e)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={svg} alt={look.alt} isInteractive />
  })

  // The horizon that closes an answer, under a look drawn in the conversation (`placeHorizon`).
  on('ui.render', { component: 'Placed' }, async ($, e, next) => {
    const ctx = e.props.plugin === 'cockpit' ? /^horizon-(\d+)-/.exec(e.props.id)?.[1] : undefined
    if (ctx === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) return next(e)
    const cfg = await read($, configAtom)
    const look = lookOf(cfg)
    if (!look?.horizon) return next(e)
    const { scene, runs } = await liveScene($, look.horizon, `${look.id}.horizon`)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={scene.draw({ ...STILL, ctx: Number(ctx) }, runs)} alt={`${t(cfg.lang).context} ${fmtPct(Number(ctx))}`} height={scene.height} />
  })

  // ---------------------------------------------------- the band above prompt
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const state = await read($, topStateAtom)
    if (e.props.hasSurvey || state === 'hidden') return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const cfg = await read($, configAtom)
    const s = t(cfg.lang)
    const th = skinOf(cfg)
    const ascii = (await read($, iconsAtom)) === 'ascii'
    // The same mark and spacing between every piece of information.
    const bandSep = ascii ? ' || ' : ` ${th.band?.sep ?? '‖'} `
    const g = await read($, gaugesAtom)
    const at = (await read($, nowAtom)) || (await $.clock.now())
    const ctx = contextPercent(g.tokens, g.threshold, g.windowPct)
    // Counting cells means something only on the terminal; app surfaces wrap the band themselves.
    const isTerminal = e.surface === 'terminal'
    const narrow = isTerminal && e.props.bodyColumns < (await fullWidth($, cfg, g, ctx, at, ascii))
    const reduced = state === 'reduced' || narrow || (cfg.top.autoReduce && e.props.isWorking)
    const ctxLevel = level(ctx, cfg.thresholds.context)
    // A look drawn in the conversation has its scene here, over the figures; folding the band folds it too.
    let sky: RenderNode | null = null
    const look = lookOf(cfg)
    if ((e.surface === 'desktop' || e.surface === 'mobile') && state === 'full' && !e.props.isCollapsed && look?.scene && look.place === 'conversation') {
      const { Svg } = $.ui.resolve(e)
      const svg = await drawScene($, look, e.surface)
      if (svg) sky = <Svg source={svg} alt={look.alt} height={(await liveScene($, look.scene, look.id)).scene.height} />
    }

    // Cache: orange while warm, light blue when cold.
    const left = g.isWarm ? minutesLeft(g.cacheExpiresAt, at) : 0
    const cacheColor = left === 0 ? th.colors.cold : th.colors.cache
    const cacheText = left > 0 ? (reduced ? s.cacheWarmShort(left) : s.cacheWarm(left)) : s.cacheCold
    const cold = left === 0 && isNum(g.recacheTokens) && g.recacheTokens > 0 ? ` · ${s.toReread(fmtTokens(g.recacheTokens))}` : ''

    const limit = (label: string, pct: number | undefined, resetsAt: string | undefined) => {
      const l = level(pct, cfg.thresholds.limits)
      const reset = l === 'warn' || l === 'crit' ? untilReset(resetsAt, at) : ''
      return (
        <Text color={levelColor(th, l)}>
          {ring(pct, ascii)} {label} {fmtPct(pct)}
          {reset ? <Text color={th.colors.muted}> {GLYPHS[ascii ? 'ascii' : 'unicode'].reset}{reset}</Text> : null}
        </Text>
      )
    }

    const compacting = (await read($, isCompactingAtom)) || (await read($, reviewAtom)).status !== 'idle'
    const showCompact = compactShown(ctx, cfg) && !e.props.isWorking
    const compactButton = showCompact ? (
      <Button key="compact" variant={ctxLevel === 'crit' ? 'primary' : undefined} label={compacting ? s.compacting : s.compact} onPress={() => void openReview($)} />
    ) : null

    // The details sit behind an arrow at the band's start, shown above the gauges.
    const d = cfg.bottom.mode !== 'off' ? await details($, cfg) : null
    const hasDetails = !!d && d.shown.length > 0
    const detailsOpen = hasDetails && (await read($, detailsOpenAtom))
    // Every piece the same: one mark with one space each side; tools and errors open their list.
    const detailsLine = detailsOpen && d ? (
      <Box key="details-row" flexWrap="nowrap" alignItems="center" {...(isTerminal ? { minWidth: 0, overflow: 'hidden' as const } : { overflowX: 'scroll' as const })}>
        {d.shown.flatMap((x, i) => {
          const body = (
            <Text wrap="truncate-end">
              {x.parts.map(([text, color, bold]) => (
                <Text color={color} bold={bold}>
                  {text}
                </Text>
              ))}
            </Text>
          )
          const open = x.opens
          // A piece and the mark before it never shrink apart: what does not fit is cut at the end.
          // A Button keeps its own margin in the apps: the mark drops the space on that side.
          const before = d.shown[i - 1]?.opens !== undefined && !isTerminal
          const mark = (before ? bandSep.trimStart() : bandSep).replace(/ $/, open && !isTerminal ? '' : ' ')
          return [
            <Box key={`piece-${x.name}`} flexShrink={0} alignItems="center">
              {i > 0 ? <Text color={d.sepColor}>{mark}</Text> : null}
              {open ? (
                <Button
                  key={`seg-${x.name}`}
                  plain
                  label={open === 'model' ? s.modelChange : open === 'ext' ? s.extTitle : open === 'errors' ? s.errorsTitle : s.toolsTitle}
                  onPress={() => void (open === 'model' ? update($, modelMenuAtom, o => !o) : open === 'ext' ? openExtPane($) : openToolsPane($, open))}
                >
                  {body}
                </Button>
              ) : (
                body
              )}
            </Box>,
          ]
        })}
      </Box>
    ) : null
    const arrow = hasDetails ? (
      // Just an arrow, no chrome: the label stays the control's accessible name.
      <Button
        key="details"
        plain
        label={detailsOpen ? s.hideDetails : s.details}
        onPress={() => {
          void update($, modelMenuAtom, () => false)
          void update($, detailsOpenAtom, open => !open)
        }}
      >
        <Box>
          <Text size="caption" color={th.colors.muted}>
            {detailsOpen ? (ascii ? '^' : '▴') : ascii ? 'v' : '▾'}
          </Text>
        </Box>
      </Button>
    ) : null
    // The other models, one above the other over the model's name, looking like it: only the color varies.
    const menuOpen = detailsOpen && (await read($, modelMenuAtom))
    const current = /(opus|sonnet|haiku)/i.exec(await read($, modelAtom))?.[1]?.toLowerCase()
    const glyph = ascii ? GLYPHS.ascii.model : (th.band?.model ?? GLYPHS.unicode.model)
    const menu = menuOpen ? (
      <Box flexDirection="column">
        {MODELS.filter(m => m.alias !== current).map(m => (
          <Button key={`model-${m.alias}`} plain label={s.modelPick(prettyModel(m.id))} onPress={() => void pickModel($, m.alias)}>
            <Text bold color={familyColor(th, m.id)}>
              {glyph} {prettyModel(m.id)}
            </Text>
          </Button>
        ))}
      </Box>
    ) : null
    const above = detailsLine && menu ? (
      <Box flexDirection="column">
        {menu}
        {detailsLine}
      </Box>
    ) : (
      detailsLine
    )
    if (reduced) {
      const sep = <Text color={th.colors.sep}>{bandSep}</Text>
      const small = (
        <Box justifyContent="space-between" flexWrap="wrap">
          <Box columnGap={1} alignItems="center">
            {arrow}
            <Text color={levelColor(th, ctxLevel)}>
              {s.contextShort} {fmtPct(ctx)}
            </Text>
            {sep}
            <Text color={levelColor(th, level(g.fiveHour, cfg.thresholds.limits))}>
              {s.five} {fmtPct(g.fiveHour)}
            </Text>
            {sep}
            <Text color={levelColor(th, level(g.sevenDay, cfg.thresholds.limits))}>
              {s.seven} {fmtPct(g.sevenDay)}
            </Text>
            {sep}
            <Text color={cacheColor}>{cacheText}</Text>
          </Box>
          {compactButton}
        </Box>
      )
      if (!detailsLine && !sky) return small
      return (
        <Box flexDirection="column">
          {sky}
          {above}
          {small}
        </Box>
      )
    }

    const b = bar(ctx, 10, ascii)
    const rewriting = await read($, isRewritingAtom)
    const draft = await read($, lastDraftAtom)
    const pct = (
      <Text color={levelColor(th, ctxLevel)} bold={ctxLevel === 'crit'}>
        {fmtPct(ctx)}
      </Text>
    )
    const styled = !ascii && th.band ? styledBar(ctx, 10, th.band) : null
    // A theme may draw its gauge; when that fails the plain one shows.
    let drawnGauge: RenderNode | null = null
    if ((e.surface === 'desktop' || e.surface === 'mobile') && th.band?.scene) {
      const { Svg } = $.ui.resolve(e)
      const drawn = await picture($, th.band.scene, `${th.theme.name}.band`)
      if (drawn) drawnGauge = <Svg source={drawn.svg} alt={`${s.context} ${fmtPct(ctx)}`} width={drawn.width} height={drawn.height} />
    }
    const gauge = isTerminal ? (
      styled ? (
        <Text color={th.colors.text}>
          {s.context}{' '}
          {styled.map(c => (
            <Text color={c.on ? (c.color ?? levelColor(th, ctxLevel)) : th.colors.sep}>{c.ch}</Text>
          ))}{' '}
          {pct}
        </Text>
      ) : (
        <Text color={th.colors.text}>
          {s.context} <Text color={levelColor(th, ctxLevel)}>{b.filled}</Text>
          <Text color={th.colors.muted}>{b.empty}</Text> {pct}
        </Text>
      )
    ) : drawnGauge ? (
      <Box columnGap={1} alignItems="center" flexShrink={0}>
        <Text color={th.colors.text}>{s.context}</Text>
        {drawnGauge}
        {pct}
      </Box>
    ) : th.band?.ramp ? (
      // A theme colored along its gauge: the lit part shows the colors it reaches.
      <Box columnGap={1} alignItems="center" flexShrink={0}>
        <Text color={th.colors.text}>{s.context}</Text>
        <Box width={12} height={0.3} backgroundColor="promptBorder">
          {isNum(ctx) && ctx > 0 ? (
            <Box width={`${Math.max(1, Math.min(100, Math.round(ctx)))}%`} height={0.3}>
              {th.band.ramp.slice(0, Math.max(1, Math.ceil((Math.min(100, ctx) / 100) * th.band.ramp.length))).map(c => (
                <Box flexGrow={1} height={0.3} backgroundColor={c} />
              ))}
            </Box>
          ) : null}
        </Box>
        {pct}
      </Box>
    ) : (
      // App surfaces: a drawn level rather than block characters in a proportional font.
      <Box columnGap={1} alignItems="center" flexShrink={0}>
        <Text color={th.colors.text}>{s.context}</Text>
        <Box width={12} height={0.3} backgroundColor="promptBorder">
          {isNum(ctx) && ctx > 0 ? <Box width={`${Math.max(1, Math.min(100, Math.round(ctx)))}%`} height={0.3} backgroundColor={levelColor(th, ctxLevel)} /> : null}
        </Box>
        {pct}
      </Box>
    )
    const cache = (
      <Text color={cacheColor}>
        {cacheText}
        {cold}
      </Text>
    )
    const buttons = (
      <Box gap="sm" flexShrink={0}>
        {compactButton}
        <Button key="transfer" label={s.transfer} onPress={() => void $.prompt.submit({ text: s.transferPrompt, consent: 'Pressed Transférer' })} />
        <Button key="rewrite" label={rewriting ? s.rewriting : s.rewrite} onPress={() => void rewriteDraft($)} />
        {draft ? <Button key="draft" label={s.draft} onPress={() => void showDraftRow($, draft)} /> : null}
      </Box>
    )
    // The terminal reduces the band before it would wrap; the apps keep one line and cut
    // the end of the limits and cache text instead, the buttons staying whole at the right.
    const sepText = <Text color={th.colors.sep}>{bandSep}</Text>
    if (!isTerminal) lastAppColumns = e.props.bodyColumns
    // Narrow app band: only the figures, in their colors, so nothing is cut or covered.
    const figures = !isTerminal && e.props.bodyColumns < cfg.top.numbersBelow
    const figure = (pct: number | undefined) => (
      <Text color={levelColor(th, level(pct, cfg.thresholds.limits))}>
        {fmtPct(pct)}
      </Text>
    )
    // In the apps the band scrolls sideways when it does not fit: a swipe shows the rest, nothing is cut.
    const row = figures ? (
      <Box key="band-row" justifyContent="space-between" flexWrap="nowrap" columnGap={2} alignItems="center" overflowX="scroll">
        <Box flexWrap="nowrap" alignItems="center" flexShrink={0}>
          {arrow}
          {arrow ? <Text> </Text> : null}
          {pct}
          {isNum(g.fiveHour) ? sepText : null}
          {isNum(g.fiveHour) ? figure(g.fiveHour) : null}
          {isNum(g.sevenDay) ? sepText : null}
          {isNum(g.sevenDay) ? figure(g.sevenDay) : null}
          {sepText}
          <Text color={cacheColor}>{left > 0 ? s.minutes(left) : s.cacheCold}</Text>
        </Box>
        {buttons}
      </Box>
    ) : isTerminal ? (
      <Box justifyContent="space-between" flexWrap="wrap" columnGap={2}>
        <Box flexWrap="wrap" alignItems="center">
          {arrow}
          {arrow ? <Text> </Text> : null}
          {gauge}
          {sepText}
          {limit(s.five, g.fiveHour, g.fiveHourResetsAt)}
          {sepText}
          {limit(s.seven, g.sevenDay, g.sevenDayResetsAt)}
          {sepText}
          {cache}
        </Box>
        {buttons}
      </Box>
    ) : (
      <Box key="band-row" justifyContent="space-between" flexWrap="nowrap" columnGap={2} alignItems="center" overflowX="scroll">
        <Box flexWrap="nowrap" alignItems="center" flexShrink={0}>
          {arrow}
          {arrow ? <Text> </Text> : null}
          {gauge}
          <Box flexShrink={0}>
            <Text>
              <Text color={th.colors.sep}>{bandSep}</Text>
              {limit(s.five, g.fiveHour, g.fiveHourResetsAt)}
              <Text color={th.colors.sep}>{bandSep}</Text>
              {limit(s.seven, g.sevenDay, g.sevenDayResetsAt)}
              <Text color={th.colors.sep}>{bandSep}</Text>
              {cache}
            </Text>
          </Box>
        </Box>
        {buttons}
      </Box>
    )
    if (!detailsLine && !sky) return row
    return (
      <Box flexDirection="column" rowGap={1}>
        {sky}
        {above}
        {row}
      </Box>
    )
  })

  // ----------------------------------------------------- the line under it
  // The details live behind the band's arrow now: the status line stays the engine's.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    if (e.props.text !== null) sawStatusCommand = true
    return next(e)
  })
}

type Part = [text: string, color: string, bold?: boolean]
type Detail = { name: string; prio: number; parts: Part[]; opens?: 'all' | 'errors' | 'model' | 'ext' }

/** Letters are appearing, typed by the person or sent by Claude: the scene's energy leaps at the next beat. */
async function noteLetters($: $, extraMs = 0): Promise<void> {
  lastActivity = await $.clock.now()
  lastLetters = Math.max(lastLetters, lastActivity + extraMs)
}

/**
 * Runs the scenes' clock while a theme with a background is on. Its energy leaps when letters
 * come and falls back in about two seconds; time runs faster with it, and pictures come closer.
 */
function syncSceneClock($: $, cfg: Config): void {
  const scenes = [lookOf(cfg)?.scene, skinOf(cfg).band?.scene].filter(raw => raw !== undefined)
  scene.isEased = /\b(eased|rise)\b/.test(JSON.stringify(scenes))
  if (!scene.isEased) easeTo(undefined, 0, 0)
  if (scenes.length === 0) {
    sceneTimer?.cancel()
    sceneTimer = undefined
    return
  }
  if (sceneTimer) return
  sceneTimer = $.clock.every(BEAT_MS, () => bg(beat($)))
}

/**
 * Brings the shown context closer to the true one: little by little when it rises, so that a scene
 * can show what each percent sets off; at once when it falls (a compaction) or was not known.
 */
function easeTo(ctx: number | undefined, at: number, ms: number): void {
  const from = scene.eased
  if (ctx === undefined || from === undefined || ctx < from) {
    scene.eased = ctx
    scene.passed = []
    return
  }
  const step = Math.max(0.45, (ctx - from) * 0.12) * (ms / RISE_MS)
  const to = Math.min(ctx, Math.round((from + step) * 100) / 100)
  for (let whole = Math.floor(from) + 1; whole <= to; whole++) scene.passed.unshift(at)
  scene.passed = scene.passed.slice(0, PASSED_KEPT)
  scene.eased = to
}

async function beat($: $): Promise<void> {
  const at = await $.clock.now()
  const g = scene.isEased ? await read($, gaugesAtom) : undefined
  const exact = g && contextPercent(g.tokens, g.threshold, g.windowPct)
  const ctx = isNum(exact) ? Math.max(0, Math.min(100, Math.round(exact))) : undefined
  // Another threshold (a new model, or it was only now known) is no rise of the context.
  if (g?.threshold !== scene.threshold) easeTo(undefined, at, 0)
  scene.threshold = g?.threshold
  const isMoving = ctx !== scene.eased
  if (!isMoving && at - lastActivity > REST_AFTER_MS) return
  const goal = at - lastLetters < LETTERS_MS ? 1 : working ? PREPARING : 0
  scene.energy += (goal - scene.energy) * (goal > scene.energy ? 0.75 : 0.3)
  if (scene.energy < 0.02) scene.energy = 0
  const since = at - scene.drawnAt
  const isFalling = at - (scene.passed[0] ?? -Infinity) < RISE_ENDS_MS
  if (since < (scene.energy > PREPARING + 0.05 ? BEAT_MS : isMoving || isFalling ? RISE_MS : CALM_MS)) return
  scene.drawnAt = at
  if (isMoving) easeTo(ctx, at, Math.min(since, CALM_MS))
  scene.t = (scene.t + (Math.min(since, CALM_MS) / 1000) * (1 + 1.6 * scene.energy)) % 100_000
  const eased = scene.eased === undefined ? {} : { eased: scene.eased, rises: scene.passed.map(ms => (at - ms) / 1000) }
  const frame = { t: Math.round(scene.t * 100) / 100, energy: Math.round(scene.energy * 20) / 20, ...eased }
  await update($, sceneFrameAtom, () => frame)
}

/**
 * A scene's picture of this moment. A browser tab calls itself `desktop` too, and holds shaders
 * and CSS animations still there: the scenes move by being redrawn, frame by frame, on every surface.
 */
async function picture($: $, raw: object, place: string): Promise<{ svg: string; width: number; height: number } | undefined> {
  const data: SceneData = { ...(await sceneData($)), ...(await read($, sceneFrameAtom)) }
  const key = JSON.stringify(data)
  try {
    const { scene, runs } = await liveScene($, raw, place)
    const last = pictures.get(raw)
    const svg = last?.key === key ? last.svg : scene.draw(data, runs)
    pictures.set(raw, { key, svg })
    sceneProblems.delete(place)
    return { svg, width: scene.width, height: scene.height }
  } catch (err) {
    sceneProblems.set(place, (err as Error).message)
    return undefined
  }
}

/** A look's picture, for the backdrop or over the band. */
async function drawScene($: $, look: Look, surface: string): Promise<string | undefined> {
  const drawn = look.scene && (await picture($, look.scene, look.id))
  if (drawn) lastDrawn = { scene: look.id, surface }
  return drawn?.svg
}

/** Closes an answer with a horizon row, for the apps alone: its id carries the context it was placed at. */
async function placeHorizon($: $): Promise<void> {
  const surfaces: readonly string[] = await $.session.surfaces()
  if (!surfaces.includes('desktop') && !surfaces.includes('mobile')) return
  const { ctx } = await sceneData($)
  await $.ui.place({ id: `horizon-${ctx}-${(await $.clock.now()).toString(36)}` })
}

/** The figures a scene shows, rounded so that small changes do not redraw it. */
async function sceneData($: $): Promise<SceneData> {
  const g = await read($, gaugesAtom)
  const c = await read($, countersAtom)
  const at = await $.clock.now()
  const ctx = contextPercent(g.tokens, g.threshold, g.windowPct)
  const recent = [...(c.recent ?? [])].reverse()
  const lastErr = recent.find(r => r.isError)
  // Only fresh events animate: older ones are drawn at rest, so a later redraw does not replay them.
  const fresh = (ms: number) => (ms < 8000 ? Math.round(ms / 1000) * 1000 : 8000)
  return {
    ctx: isNum(ctx) ? Math.round(ctx) : 0,
    five: isNum(g.fiveHour) ? Math.round(g.fiveHour) : undefined,
    seven: isNum(g.sevenDay) ? Math.round(g.sevenDay) : undefined,
    cacheMin: g.isWarm ? minutesLeft(g.cacheExpiresAt, at) : 0,
    isWorking: await read($, isWorkingAtom),
    tools: c.tools,
    errors: c.errors,
    pulses: recent.slice(0, 8).map(r => fresh(at - r.at)),
    errAge: lastErr && at - lastErr.at < 3000 ? Math.round((at - lastErr.at) / 500) * 500 : undefined,
  }
}

/** The bottom line's segments with something to say, in the configured order. */
async function details($: $, cfg: Config): Promise<{ shown: Detail[]; sep: string; sepColor: string }> {
  const th = skinOf(cfg)
  const s = t(cfg.lang)
  const set = await read($, iconsAtom)
  const gl = set === 'unicode' && th.band?.model ? { ...GLYPHS[set], model: th.band.model } : GLYPHS[set]
  const ascii = set === 'ascii'
  const g = await read($, gaugesAtom)
  const at = (await read($, nowAtom)) || (await $.clock.now())

  const built: Detail[] = []
  const add = (name: string, prio: number, parts: (Part | null | false | '')[], opens?: 'all' | 'errors' | 'model' | 'ext') => {
    const kept = parts.filter((p): p is Part => !!p && p[0] !== '')
    if (kept.length) built.push({ name, prio, parts: kept, ...(opens ? { opens } : {}) })
  }

  const modelName = await read($, modelAtom)
  if (modelName) add('model', 9, [[`${gl.model} ${prettyModel(modelName)}`, familyColor(th, modelName), true]], 'model')
  if (isNum(g.usd)) {
    const history = await read($, costsAtom)
    const buckets = costBuckets(history, at)
    const spark = history.length >= 2 && buckets.some(x => x > 0) ? sparkline(buckets, ascii) : ''
    add('cost', 8, [[`${gl.cost ? `${gl.cost} ` : ''}${fmtUsd(g.usd)}`, th.colors.cost], spark !== '' && [` ${spark}`, th.colors.muted]])
  }
  if (isNum(g.startedAt)) add('duration', 6, [[`${gl.time} ${fmtDuration(at - g.startedAt)}`, th.colors.time]])
  const gi = await read($, gitAtom)
  if (gi) {
    add('git', 7, [
      [`${gl.branch} ${gi.branch ?? gi.detached ?? '?'}`, th.colors.git],
      gi.ahead > 0 && [` ${gl.ahead}${gi.ahead}`, th.colors.muted],
      gi.behind > 0 && [` ${gl.behind}${gi.behind}`, th.colors.warn],
      gi.conflicts > 0 && [` ${gl.conflict}${gi.conflicts}`, th.colors.crit, true],
      gi.staged > 0 && [` ${gl.staged}${gi.staged}`, th.colors.ok],
      gi.modified > 0 && [` ${gl.modified}${gi.modified}`, th.colors.warn],
      gi.untracked > 0 && [` ${gl.untracked}${gi.untracked}`, th.colors.muted],
    ])
  }
  const prLabel = await read($, prAtom)
  if (prLabel) add('pr', 4, [[`${gl.pr} ${prLabel}`, th.colors.accent]])
  const c = await read($, countersAtom)
  const x = await read($, extAtom)
  if (x.isLoaded) add('tools', 5, [[`${gl.tools} ${s.extShort(x.plugins.filter(p => p.enabled).length, x.connectors.filter(k => k.state === 'on').length)}`, th.colors.muted]], 'ext')
  if (c.tools > 0) {
    add('errors', 5, [[s.errors(c.errors), c.errors > 0 ? th.colors.crit : th.colors.muted]], 'errors')
  }
  const dir = await read($, cwdAtom)
  if (dir) add('cwd', 3, [[`${gl.dir} ${shortPath(dir, await read($, homeAtom))}`, th.colors.muted]])

  return {
    shown: cfg.bottom.segments.flatMap(name => built.filter(x => x.name === name)),
    sep: gl.sep,
    sepColor: th.colors.sep,
  }
}

/** "2h10", "4d3h" or "" until an ISO time. */
function untilReset(iso: string | undefined, at: number): string {
  if (!iso) return ''
  const ms = Date.parse(iso) - at
  if (!Number.isFinite(ms) || ms <= 0) return ''
  return fmtDuration(ms)
}

/** Columns the full band needs on one line; narrower than that, it draws reduced. */
async function fullWidth($: $, cfg: Config, g: Gauges, ctx: number | undefined, at: number, ascii: boolean): Promise<number> {
  const s = t(cfg.lang)
  const b = bar(ctx, 10, ascii)
  const limit = (label: string, pct: number | undefined, resetsAt: string | undefined) => {
    const l = level(pct, cfg.thresholds.limits)
    const reset = l === 'warn' || l === 'crit' ? untilReset(resetsAt, at) : ''
    return `${ring(pct, ascii)} ${label} ${fmtPct(pct)}${reset ? ` ${GLYPHS[ascii ? 'ascii' : 'unicode'].reset}${reset}` : ''}`.length
  }
  const left = g.isWarm ? minutesLeft(g.cacheExpiresAt, at) : 0
  const cold = left === 0 && isNum(g.recacheTokens) && g.recacheTokens > 0 ? ` · ${s.toReread(fmtTokens(g.recacheTokens))}` : ''
  const parts = [
    `${s.context} ${b.filled}${b.empty} ${fmtPct(ctx)}`.length,
    limit(s.five, g.fiveHour, g.fiveHourResetsAt),
    limit(s.seven, g.sevenDay, g.sevenDayResetsAt),
    `${left > 0 ? s.cacheWarm(left) : s.cacheCold}${cold}`.length,
  ]
  const buttons = [compactShown(ctx, cfg) ? s.compact : '', s.transfer, s.rewrite, (await read($, lastDraftAtom)) ? s.draft : '']
    .filter(Boolean)
    .reduce((n, label) => n + label.length + 5, 0)
  // two columns between items and two before the buttons (bodyColumns already leaves out the [-])
  const arrow = cfg.bottom.mode !== 'off' ? 3 : 0
  return parts.reduce((n, w) => n + w, 0) + 2 * (parts.length - 1) + 2 + buttons + arrow
}

/** Alerts: compaction reminder, budget, limits, cache expiry. Each fires once per crossing. */
async function alerts($: $, cacheMoved: boolean): Promise<void> {
  const cfg = await read($, configAtom)
  const s = t(cfg.lang)
  const g = await read($, gaugesAtom)
  const ctx = contextPercent(g.tokens, g.threshold, g.windowPct)
  if (isNum(ctx)) {
    if (ctx >= cfg.compact.remindAt && !reminded) {
      reminded = true
      $.ui.toast(s.remindCompact(Math.round(ctx)))
    } else if (ctx < cfg.compact.remindAt - 5) reminded = false
  }
  if (cfg.alerts.budgetUsd > 0 && isNum(g.usd)) {
    const step = Math.floor(g.usd / cfg.alerts.budgetUsd)
    if (step > budgetStep) {
      budgetStep = step
      $.ui.toast(s.budget(fmtUsd(g.usd)))
    }
  }
  if (cfg.alerts.limits) {
    const windows: [string, number | undefined, string | undefined][] = [
      [s.five, g.fiveHour, g.fiveHourResetsAt],
      [s.seven, g.sevenDay, g.sevenDayResetsAt],
    ]
    for (const [label, pct, resetsAt] of windows) {
      const key = `${label}:${resetsAt ?? ''}`
      if (isNum(pct) && pct >= cfg.thresholds.limits.crit && !limitAlerted.has(key)) {
        limitAlerted.add(key)
        $.ui.toast(s.limitNear(label, Math.round(pct), clockTime(resetsAt)))
      }
    }
  }
  if (cacheMoved && cfg.alerts.cacheExpiry) await armCacheReminder($)
}

/** Schedules the reminder for `cacheLeadMinutes` before the cache expires. */
async function armCacheReminder($: $): Promise<void> {
  cacheTimer?.cancel()
  cacheTimer = undefined
  const cfg = await read($, configAtom)
  const lead = cfg.alerts.cacheLeadMinutes * 60_000
  const g = await read($, gaugesAtom)
  if (!g.isWarm || !isNum(g.cacheExpiresAt)) return
  const wait = g.cacheExpiresAt - (await $.clock.now()) - lead
  if (wait <= 0) return
  const expected = g.cacheExpiresAt
  cacheTimer = $.clock.after(wait, () => {
    void (async () => {
      const latest = await read($, gaugesAtom)
      if (working || !latest.isWarm || latest.cacheExpiresAt !== expected) return
      const typed = (await $.prompt.read().catch(() => ({ text: '' }))).text.trim()
      if (typed) $.ui.toast(t(cfg.lang).cacheSoon(cfg.alerts.cacheLeadMinutes))
    })()
  })
}

/** The cold-cache guard: asks before a send that would re-read many tokens uncached. */
async function coldCacheGuard<R>($: $, text: string, send: () => Promise<R>): Promise<R | { drop: string }> {
  const cfg = await read($, configAtom)
  if (cfg.guard.coldCacheTokens <= 0) return send()
  const cache = (await $.session.usage()).promptCache
  const tokens = cache?.recacheTokens
  if (!cache || cache.isWarm || tokens === undefined || tokens < cfg.guard.coldCacheTokens) return send()
  const s = t(cfg.lang)
  let choice: string
  try {
    choice = await $.ui.ask(s.guardAsk(fmtTokens(tokens)), { options: [s.guardSend, s.guardCompact, s.guardCancel] })
  } catch {
    return send() // nobody to ask (headless) or the dialog went away: let it through
  }
  if (choice === s.guardSend) return send()
  void (async () => {
    try {
      await $.clock.sleep(300)
      if (!(await $.prompt.read()).text.trim()) await $.prompt.fill({ text, mode: 'replace' })
      if (choice === s.guardCompact) await openReview($)
    } catch {
      // the session ended meanwhile
    }
  })()
  return { drop: choice === s.guardCompact ? s.guardDropCompact : s.guardDropCancel }
}

/** Writes settings to the file together, then reloads once; a problem text, or undefined when done. */
async function writeSettings($: $, changes: readonly (readonly [path: string, value: ReturnType<typeof parseValue> | undefined])[]): Promise<string | undefined> {
  const file = await configFile($)
  let text: string | null = null
  try {
    text = await $.fs.read(file)
  } catch {
    // no file yet
  }
  for (const [path, value] of changes) {
    const r = setInFile(text, path, value)
    if (r.problem !== undefined || r.text === undefined) return r.problem ?? '?'
    text = r.text
  }
  await $.fs.write(file, text ?? '')
  lastActivity = await $.clock.now()
  syncSceneClock($, await loadConfig($))
  return undefined
}

/**
 * Puts a theme on, and says so. An AddOn named is taken as it is; otherwise the theme keeps
 * the one it had, or its basic, and a theme that has several asks over itself which to keep.
 */
async function chooseTheme($: $, theme: Theme, typed?: string): Promise<string> {
  const cfg = await read($, configAtom)
  const s = t(cfg.lang)
  const named = typed ? findAddOn(theme, typed) : undefined
  if (typed && !named) return s.addonUnknown(typed, theme.title, Object.values(theme.addons).map(a => a.name).join(', '))
  const addon = named ?? (theme.name === cfg.theme ? skinOf(cfg) : (theme.addons[BASIC] as AddOn))
  const problem = await writeSettings($, [['theme', theme.name], ['addon', addon.id]])
  if (problem) return problem
  const place = addon.look?.scene ? addon.look.place : addon.look ? 'app' : 'bar'
  const said = s.themeSet(theme.title, place)
  if (Object.keys(theme.addons).length < 2 || !cfg.look) return said
  if (named) return `${said}\n${s.addonKept(named.name)}`
  const kept = await askAddOn($, theme)
  const refused = kept && kept.id !== addon.id ? await writeSettings($, [['addon', kept.id]]) : undefined
  return `${said}\n${refused ?? (kept ? s.addonKept(kept.name) : s.addonLeft(addon.name, theme.name, Object.keys(theme.addons)))}`
}

/** Imports themes and AddOns, puts the theme on when they are all of one, and says what came of it. */
async function runImport($: $, given: string): Promise<string> {
  const s = t((await read($, configAtom)).lang)
  const r = await importThemes($, given, lastFile)
  if ('looked' in r) return s.importNone(r.looked)
  const { taken, problems } = r
  const first = taken[0]
  if (!first) return s.importRefused(problems)
  lastFile = undefined
  const refused = problems.length ? `\n${s.importPartly(problems)}` : ''
  if (taken.some(x => x.theme.name !== first.theme.name)) {
    await loadConfig($)
    const themes = taken.filter(x => !x.isAddOn).map(x => x.theme.title)
    const addons = taken.filter(x => x.isAddOn).map(x => x.theme.addons[x.addon]?.name ?? x.addon)
    return `${s.importMany(themes, addons, first.theme.name)}${refused}`
  }
  const { theme, addon, isNew } = first
  const problem = await writeSettings($, [['theme', theme.name], ['addon', addon]])
  const what = taken.every(x => x.isAddOn) ? taken.map(x => theme.addons[x.addon]?.name ?? x.addon) : undefined
  return problem ?? `${s.importDone(theme.title, isNew, Object.values(theme.addons).map(a => a.name), theme.addons[addon]?.name ?? '', what)}${refused}`
}

/** The diagnosis's line on the app's look: which, and whether an app draws it. */
function lookLine(cfg: Config, en: boolean): string {
  const th = skinOf(cfg)
  const r = getLookResult()
  const head = en ? '  app look' : '  apparence de l’app'
  if (!th.look) return `${head} : ${en ? 'none with this theme' : 'aucune avec ce thème'}`
  if (!cfg.look) return `${head} : ${en ? 'off (look false)' : 'désactivée (look false)'}`
  const name = th.look.id
  if (r.name !== name) return `${head} : ${name} · ${en ? 'not set yet' : 'pas encore appliquée'}`
  const drawn = r.isDrawn ? (en ? 'an app draws it' : 'une app la dessine') : `${en ? 'not drawn here' : 'non dessinée ici'}${r.reason ? ` (${r.reason})` : ''}`
  const where = lastDrawn?.scene === name ? ` · ${en ? 'scene drawn for' : 'scène dessinée pour'} ${lastDrawn.surface}` : ''
  const problem = sceneProblems.get(name) ?? sceneProblems.get(`${th.theme.name}.band`)
  const trouble = problem ? ` · ${en ? 'scene refused' : 'dessin refusé'} : ${problem}` : ''
  return `${head} : ${name} · ${drawn}${where}${trouble}${r.refused ? ` · ${en ? 'refused part' : 'partie refusée'} : ${r.refused}` : ''}`
}

async function doctor($: $): Promise<string> {
  const cfg = await read($, configAtom)
  const en = cfg.lang === 'en'
  const s = t(cfg.lang)
  const g = await read($, gaugesAtom)
  const problems = await read($, problemsAtom)
  const pins = await read($, pinsAtom)
  const c = await read($, countersAtom)
  const ok = (b: boolean) => (b ? '✔' : '✘')
  const runs = async (argv: string[]) => {
    try {
      return (await $.process.run(argv, { timeoutMs: 3000 })).exitCode === 0
    } catch {
      return false
    }
  }
  const version = await $.session.version().catch(() => ({ version: '?' }))
  const repo = await $.session.repo().catch(() => null)
  const surfaces = await $.session.surfaces().catch(() => [] as readonly string[])
  return [
    `cockpit ${VERSION} · Claude Code ${version.version}`,
    `${ok(problems.length === 0)} ${s.configPath(await configFile($))}`,
    ...problems.map(p => `   - ${p}`),
    `  theme ${cfg.theme} · lang ${cfg.lang} · icons ${await read($, iconsAtom)} · ${en ? 'bar' : 'barre'} ${s.stateNames[await read($, topStateAtom)]} · bottom ${cfg.bottom.mode}`,
    lookLine(cfg, en),
    `  surfaces : ${surfaces.join(', ') || '—'}${lastAppColumns !== undefined ? ` · ${en ? 'app band' : 'barre (app)'} : ${lastAppColumns} col. (${en ? 'figures only under' : 'chiffres seuls sous'} ${cfg.top.numbersBelow})` : ''}`,
    `${ok(g.threshold !== undefined)} ${en ? 'auto-compaction threshold' : 'seuil de compaction auto'} : ${g.threshold ? fmtTokens(g.threshold) : en ? 'unknown (the gauge uses the whole window)' : 'inconnu (la jauge utilise la fenêtre entière)'} · ${en ? 'window' : 'fenêtre'} ${fmtTokens(g.window)}`,
    `  ${en ? 'model' : 'modèle'} : ${(await read($, modelAtom)) || '?'}`,
    `${ok(await runs(['git', '--version']))} git · ${repo ? `${en ? 'repo' : 'dépôt'} ${repo.root}` : en ? 'not in a repository' : 'hors dépôt'}`,
    `${ok(await runs(['gh', '--version']))} gh (PR)`,
    `  ${en ? 'pins' : 'épingles'} : ${pins.length} (${pins.reduce((n, p) => n + p.text.length, 0)} car.) · ${en ? 'repo notes' : 'notes dépôt'} : ${getRepoNotes().length}`,
    `  ${s.tools(c.tools)} · ${s.errors(c.errors)}`,
    `  statusLine : ${sawStatusCommand ? (en ? 'a command is set (cockpit leaves it as is)' : 'une commande est réglée (cockpit la laisse telle quelle)') : en ? 'no command' : 'aucune commande'}`,
  ].join('\n')
}
