// What the buttons, commands and events do: everything that calls `$`.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, SessionMeasureInput } from 'claude-code'

import type { Action, Candidate, Config, CostSample, Gauges, GitInfo, IconSet, Pin, Review, ReviewItem } from '../../types'
import { DEFAULTS, parseConfig, parseThemeFile, resolveIcons, THEMES } from './config'
import type { Theme } from './config'
import { addCostSample, candidates, clip, continuity, fencedOrAll, fmtTokens, guessActions, packPins, parsePick, parsePorcelainV2, slug } from './core'
import type { Msg } from './core'
import { t } from './i18n'
import { lookArgs, sceneName } from './looks'

// The values the drawings read (types/index.d.ts), declared where they are used so the checker can read them.
const configAtom = atom({ plugin: 'cockpit', key: 'config' } as const, DEFAULTS as Config)
const costsAtom = atom({ plugin: 'cockpit', key: 'costs' } as const, [] as CostSample[])
const gaugesAtom = atom({ plugin: 'cockpit', key: 'gauges' } as const, {} as Gauges)
const gitAtom = atom({ plugin: 'cockpit', key: 'git' } as const, null as GitInfo | null)
const iconsAtom = atom({ plugin: 'cockpit', key: 'icons' } as const, 'unicode' as IconSet)
const isCompactingAtom = atom({ plugin: 'cockpit', key: 'isCompacting' } as const, false)
const isRewritingAtom = atom({ plugin: 'cockpit', key: 'isRewriting' } as const, false)
const lookAtom = atom({ plugin: 'cockpit', key: 'look' } as const, null as string | null)
const lastDraftAtom = atom({ plugin: 'cockpit', key: 'lastDraft' } as const, null as string | null)
const modelAtom = atom({ plugin: 'cockpit', key: 'model' } as const, '')
const nowAtom = atom({ plugin: 'cockpit', key: 'now' } as const, 0)
const pinsAtom = atom({ plugin: 'cockpit', key: 'pins' } as const, [] as Pin[])
const prAtom = atom({ plugin: 'cockpit', key: 'pr' } as const, null as string | null)
const problemsAtom = atom({ plugin: 'cockpit', key: 'problems' } as const, [] as string[])
const reviewAtom = atom({ plugin: 'cockpit', key: 'review' } as const, { status: 'idle', items: [] } as Review)

type $ = EngineInterface

export const REVIEW_PANE = 'cockpit-review'

// Module values: rebuilt at each load by session.start, never drawn from directly.
let extraThemes: Record<string, Theme> = {}
let themeProblems: string[] = []
let reviewCandidates: Candidate[] = []
let repoNotes: string[] = []
let sessionKey = 'default'

export const allThemes = (): Record<string, Theme> => ({ ...THEMES, ...extraThemes })
export const themeOf = (name: string): Theme => allThemes()[name] ?? (THEMES.auto as Theme)
export const getThemeProblems = () => themeProblems
export const getRepoNotes = () => repoNotes

async function configDir($: $): Promise<string> {
  const dir = await $.env.get('CLAUDE_CONFIG_DIR')
  if (dir) return dir
  return `${(await $.env.get('HOME')) ?? ''}/.claude`
}

export async function configFile($: $): Promise<string> {
  return `${await configDir($)}/cockpit.json`
}

export async function themesDir($: $): Promise<string> {
  return `${await configDir($)}/cockpit/themes`
}

async function readText($: $, path: string): Promise<string | null> {
  try {
    return await $.fs.read(path)
  } catch {
    return null
  }
}

/** Reads the settings file and the theme files; never throws. */
export async function loadConfig($: $): Promise<Config> {
  const text = await readText($, await configFile($))
  const { config: fromFile, problems } = parseConfig(text)
  // A cloud session starts on a new machine, with no settings file: its environment can name the theme.
  const envTheme = await $.env.get('COCKPIT_THEME')
  const config = envTheme && fromFile.theme === DEFAULTS.theme && !/"theme"\s*:/.test(text ?? '') ? { ...fromFile, theme: envTheme.trim() } : fromFile
  extraThemes = {}
  themeProblems = []
  const dir = await themesDir($)
  try {
    for (const entry of await $.fs.list(dir)) {
      if (!entry.name.toLowerCase().endsWith('.json')) continue
      const text = await readText($, `${dir}/${entry.name}`)
      if (text === null) continue
      const r = parseThemeFile(entry.name, text)
      if (r.theme) extraThemes[r.theme.name] = r.theme
      if (r.problem) themeProblems.push(r.problem)
    }
  } catch {
    // no themes folder: built-in themes only
  }
  if (!allThemes()[config.theme]) problems.push(`theme : « ${config.theme} » introuvable (${Object.keys(allThemes()).join(', ')})`)
  const env = {
    TERM: await $.env.get('TERM'),
    LANG: await $.env.get('LANG'),
    LC_ALL: await $.env.get('LC_ALL'),
    LC_CTYPE: await $.env.get('LC_CTYPE'),
  }
  await update($, configAtom, () => config)
  await update($, problemsAtom, () => [...problems, ...themeProblems])
  await update($, iconsAtom, () => resolveIcons(config.icons, env))
  await applyLook($, config)
  return config
}

/** What the last look call came to, for the diagnosis. */
let lookResult: { name: string | null; isDrawn?: boolean; reason?: string; refused?: string } = { name: null }
export const getLookResult = () => lookResult

/**
 * Sets the app's look the theme brings (colors, scene, messages, sounds), or clears the
 * one cockpit set when the theme brings none or `look` is off. A build that refuses a
 * part (sound, then style) gets the look without it. Never throws.
 */
export async function applyLook($: $, config: Config): Promise<void> {
  const th = allThemes()[config.theme]
  const want = config.look && th?.look ? sceneName(th.look, config.variant) : null
  const had = await read($, lookAtom)
  if (want === null) {
    if (had !== null) {
      try {
        await $.theme.clear()
      } catch {
        // nothing to clear here
      }
      await update($, lookAtom, () => null)
    }
    lookResult = { name: null }
    return
  }
  if (want === had && lookResult.name === want) return
  let refused: string | undefined
  for (const args of lookArgs(want)) {
    try {
      const r = await $.theme.set(args)
      await update($, lookAtom, () => want)
      lookResult = r.isDrawn ? { name: want, isDrawn: true, refused } : { name: want, isDrawn: false, reason: r.reason, refused }
      return
    } catch (err) {
      refused = String((err as Error)?.message ?? err)
    }
  }
  lookResult = { name: want, isDrawn: false, reason: refused, refused }
}

/** Loads what this session pinned and wrote, kept across restarts under its id. */
export async function loadSessionData($: $): Promise<void> {
  sessionKey = await $.session.id()
  const stored = await $.store.get(`pins:${sessionKey}`)
  const list = Array.isArray(stored) ? (stored as Pin[]).filter(p => typeof p?.text === 'string' && typeof p?.title === 'string') : []
  await update($, pinsAtom, () => list)
  const notes = await $.store.get(`notes:${sessionKey}`)
  repoNotes = Array.isArray(notes) ? (notes as unknown[]).filter((n): n is string => typeof n === 'string') : []
}

export async function savePins($: $, list: Pin[]): Promise<void> {
  await update($, pinsAtom, () => list)
  await $.store.set(`pins:${sessionKey}`, list)
}

async function addRepoNotes($: $, paths: string[]): Promise<void> {
  repoNotes = [...repoNotes.filter(p => !paths.includes(p)), ...paths]
  await $.store.set(`notes:${sessionKey}`, repoNotes)
}

type Measure = Pick<SessionMeasureInput, 'context' | 'rateLimits' | 'promptCache' | 'cost'>

/** Copies a measure into the gauges and the cost history. */
export async function applyMeasure($: $, u: Measure & { startedAt?: number }): Promise<void> {
  const five = u.rateLimits.find(r => r.kind === 'five_hour')
  const seven = u.rateLimits.find(r => r.kind === 'seven_day')
  const at = await $.clock.now()
  await update($, gaugesAtom, g => ({
    ...g,
    tokens: u.context.tokens,
    windowPct: u.context.percent,
    window: u.context.window,
    fiveHour: five?.percentUsed,
    fiveHourResetsAt: five?.resetsAt,
    sevenDay: seven?.percentUsed,
    sevenDayResetsAt: seven?.resetsAt,
    isWarm: u.promptCache?.isWarm,
    cacheExpiresAt: u.promptCache?.isWarm ? u.promptCache.expiresAt : undefined,
    recacheTokens: u.promptCache?.recacheTokens,
    usd: u.cost?.usd ?? g.usd,
    startedAt: u.startedAt ?? g.startedAt,
  }))
  await update($, nowAtom, () => at)
  const usd = u.cost?.usd
  if (usd !== undefined) await update($, costsAtom, c => addCostSample(c, at, usd))
}

/** The auto-compaction threshold, from a local estimate of the window (no request). */
export async function refreshThreshold($: $): Promise<void> {
  try {
    const u = await $.session.usage({ breakdown: 'summary' })
    const b = u.context.breakdown
    const threshold = b?.isAutoCompactEnabled ? b.autoCompactThreshold : undefined
    await update($, gaugesAtom, g => ({ ...g, threshold }))
  } catch {
    // no estimate: the gauge falls back to the whole window
  }
  try {
    await update($, modelAtom, () => '')
    const m = await $.session.model()
    await update($, modelAtom, () => m)
  } catch {
    // keep the gauge going without the model name
  }
}

// ------------------------------------------------------------------------ git

let gitBusy = false
let lastGitAt = 0
let lastBranch: string | null | undefined

/** Reads git status (throttled to one run per 3 s); the PR when the branch changes. */
export async function refreshGit($: $, force = false): Promise<void> {
  const at = await $.clock.now()
  if (gitBusy || (!force && at - lastGitAt < 3000)) return
  gitBusy = true
  lastGitAt = at
  try {
    const r = await $.process.run(['git', '--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-unormal'], { timeoutMs: 2000 })
    const info = r.exitCode === 0 ? parsePorcelainV2(r.stdout) : null
    await update($, gitAtom, () => info)
    const branch = info?.branch ?? null
    if (branch !== lastBranch) {
      lastBranch = branch
      await update($, prAtom, () => null)
      if (branch && (await read($, configAtom)).bottom.segments.includes('pr')) void refreshPr($).catch(() => undefined)
    }
  } catch {
    await update($, gitAtom, () => null)
  } finally {
    gitBusy = false
  }
}

async function refreshPr($: $): Promise<void> {
  try {
    const r = await $.process.run(['gh', 'pr', 'view', '--json', 'number,state', '-q', '"#" + (.number|tostring) + " " + .state'], { timeoutMs: 8000 })
    const line = r.exitCode === 0 ? r.stdout.trim() : ''
    await update($, prAtom, () => (line ? line.replace(/ OPEN$/, '').replace(/ MERGED$/, ' ✓').replace(/ CLOSED$/, ' ✗') : null))
  } catch {
    // no gh, no network or no PR: nothing drawn
  }
}

// --------------------------------------------------------------- the prompt

const REWRITE_SYSTEM = `You rewrite a draft prompt for Claude Code into a stronger, more precise prompt.
Keep the author's intent, facts, names, paths and constraints exactly. Write in the draft's language.
Make it specific: the goal, the context the draft implies, what done looks like, how to check it,
and the next level of ambition the author would want but did not ask for. No filler, no headings
unless the task has several parts. Reply with the rewritten prompt only, nothing before or after.`

/** Solution 2: rewrites the draft in the prompt box, for the person to read before sending. */
export async function rewriteDraft($: $): Promise<void> {
  const cfg = await read($, configAtom)
  const s = t(cfg.lang)
  if (await read($, isRewritingAtom)) return
  const draft = (await $.prompt.read()).text
  if (!draft.trim()) {
    $.ui.toast(s.emptyPrompt)
    return
  }
  await update($, isRewritingAtom, () => true)
  try {
    const r = await $.model.complete({ model: cfg.prompt.model, system: REWRITE_SYSTEM, prompt: draft, maxTokens: 4000, timeoutMs: 90_000 })
    if (!r.isAnswered || !r.text.trim()) {
      $.ui.toast(s.rewriteFailed(r.isAnswered ? '—' : r.reason))
      return
    }
    // The person may have typed meanwhile: replace only what we read.
    if ((await $.prompt.read()).text !== draft) {
      $.ui.toast(s.rewriteFailed(cfg.lang === 'en' ? 'the draft changed meanwhile' : 'le brouillon a changé entre-temps'))
      return
    }
    await $.prompt.fill({ text: r.text.trim(), mode: 'replace' })
    await update($, lastDraftAtom, () => draft)
    if (cfg.prompt.preview) await showDraftRow($, draft)
    $.ui.toast(s.rewritten)
  } catch (err) {
    $.ui.toast(s.rewriteFailed(String(err)))
  } finally {
    await update($, isRewritingAtom, () => false)
  }
}

/** A row in the conversation the person sees and the model never reads (a notice). */
export async function showDraftRow($: $, draft: string): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  try {
    await $.session.append({ message: { type: 'system', name: 'cockpit.draft', content: [{ type: 'text', text: `${s.draftTitle}\n\n${draft}` }] } })
  } catch {
    // no conversation to show it in: /cockpit:brouillon still has it
  }
}

/** Solution 3's last step: puts the prompt Claude wrote into an empty prompt box. */
export async function fillFromAnswer($: $, answer: string): Promise<void> {
  const text = fencedOrAll(answer)
  if (!text) return
  try {
    if ((await $.prompt.read()).text.trim()) return
    const r = await $.prompt.fill({ text, mode: 'replace' })
    if (r.isFilled) $.ui.toast(t((await read($, configAtom)).lang).promptFilled)
  } catch {
    // no prompt box (headless): the answer is in the conversation
  }
}

// --------------------------------------------------------------- compaction

const PICK_SYSTEM = `You help a person decide what must survive the compaction of a Claude Code conversation.
You get candidates: the person's long messages, Claude's long answers and files written in the session.
Pick at most 8 that matter for the rest of the work. For each, choose:
keep = must be re-read word for word later (a spec, a pasted document, exact requirements, a plan being followed);
repo = worth saving as a note in the git repository (a design, a decision record, a reusable reference);
summary = a summary is enough.
Reply with one line per pick, nothing else: <id> | <keep|repo|summary> | <short title in the conversation's language>`

const toMsgs = (rows: readonly { role: 'user' | 'assistant'; text: string; toolUses: readonly { tool: string; input: Record<string, unknown>; text?: string; isError?: true }[] }[]): Msg[] => rows.map(r => ({ role: r.role, text: r.text, toolUses: r.toolUses }))

const toItem = (c: Candidate, action: Action, title = c.title): ReviewItem => ({ id: c.id, title, action, kind: c.kind })

/** The Compact button: opens the review, or compacts at once when review is off. */
export async function openReview($: $): Promise<void> {
  const cfg = await read($, configAtom)
  if ((await read($, isCompactingAtom)) || (await read($, reviewAtom)).status !== 'idle') return
  if (cfg.compact.review === 'off') return compactNow($, { pinned: [], repo: [] })

  const rows = await $.session.messages({ last: 150 })
  reviewCandidates = 'deny' in rows ? [] : candidates(toMsgs(rows))
  const guess = guessActions(reviewCandidates)
  const items = reviewCandidates.map(c => toItem(c, guess[c.id] ?? 'summary')).slice(0, 10)
  const refine = cfg.compact.review === 'model' && reviewCandidates.length > 0
  await update($, reviewAtom, (): Review => ({ status: refine ? 'refining' : 'open', items }))

  if (refine) void refineReview($, cfg).catch(() => undefined)
  // Detached: the pane stays open while the person chooses; its close ends the review.
  void $.ui
    .open({ id: REVIEW_PANE, title: t(cfg.lang).reviewTitle, focus: true, closeOnEscape: true, holdToasts: true, wait: true })
    .then(async opened => {
      const status = (await read($, reviewAtom)).status
      if (status === 'working') return
      await update($, reviewAtom, (): Review => ({ status: 'idle', items: [] }))
      if (!opened.isPlaced) await askInstead($, items)
    })
    .catch(() => update($, reviewAtom, (): Review => ({ status: 'idle', items: [] })))
}

/** Where no pane can open: one multi-select question over the first four candidates. */
async function askInstead($: $, items: ReviewItem[]): Promise<void> {
  const s = t((await read($, configAtom)).lang)
  const top = items.slice(0, 4)
  if (top.length < 2) return compactNow($, { pinned: top.filter(i => i.action === 'keep'), repo: [] })
  let answer = ''
  try {
    answer = await $.ui.ask(s.askKeep, { options: top.map(i => clip(i.title, 60)), multiSelect: true, header: 'cockpit' })
  } catch {
    return
  }
  const chosen = top.filter(i => answer.includes(clip(i.title, 60))).map(i => ({ ...i, action: 'keep' as Action }))
  return compactNow($, { pinned: chosen, repo: [] })
}

/** Asks the model which candidates matter; keeps the local guess when it does not answer. */
async function refineReview($: $, cfg: Config): Promise<void> {
  const list = reviewCandidates
  const prompt = list
    .map(c => `${c.id} | ${c.kind === 'file' ? `file ${c.path}` : c.kind === 'message' ? 'person' : 'claude'} | ${clip(c.text ?? c.path ?? '', 400)}`)
    .join('\n')
  try {
    const r = await $.model.complete({ model: cfg.compact.model, system: PICK_SYSTEM, prompt, maxTokens: 800, timeoutMs: 30_000 })
    const picks = r.isAnswered ? parsePick(r.text, list) : []
    const current = await read($, reviewAtom)
    if (current.status !== 'refining') return
    if (picks.length === 0) {
      await update($, reviewAtom, (v): Review => ({ ...v, status: 'open' }))
      return
    }
    const byId = new Map(list.map(c => [c.id, c]))
    const picked = picks.flatMap(p => {
      const c = byId.get(p.id)
      return c ? [toItem(c, p.action, p.title)] : []
    })
    const rest = list.filter(c => !picks.some(p => p.id === c.id)).map(c => toItem(c, 'summary'))
    await update($, reviewAtom, (v): Review => (v.status === 'refining' ? { status: 'open', items: [...picked, ...rest].slice(0, 10) } : v))
  } catch {
    await update($, reviewAtom, (v): Review => (v.status === 'refining' ? { ...v, status: 'open' } : v))
  }
}

export async function setItemAction($: $, id: string, action: Action): Promise<void> {
  await update($, reviewAtom, (v): Review => ({ ...v, items: v.items.map(i => (i.id === id ? { ...i, action } : i)) }))
}

export async function cancelReview($: $): Promise<void> {
  await update($, reviewAtom, (): Review => ({ status: 'idle', items: [] }))
  try {
    await $.ui.close({ id: REVIEW_PANE })
  } catch {
    // already closed
  }
}

/** "Compact" in the review: pins, repo notes, then the compaction. */
export async function confirmReview($: $): Promise<void> {
  const v = await read($, reviewAtom)
  if (v.status === 'working') return
  await update($, reviewAtom, (x): Review => ({ ...x, status: 'working' }))
  try {
    await $.ui.close({ id: REVIEW_PANE })
  } catch {
    // closed by the person meanwhile
  }
  const pinned = v.items.filter(i => i.action === 'keep')
  const repo = v.items.filter(i => i.action === 'repo')
  try {
    await compactNow($, { pinned, repo })
  } finally {
    await update($, reviewAtom, (): Review => ({ status: 'idle', items: [] }))
  }
}

/** The verbatim text of a candidate: the message's words or the file's content. */
async function textOf($: $, c: Candidate): Promise<string> {
  if (c.text !== undefined) return c.text
  if (c.path) return (await readText($, c.path)) ?? ''
  return ''
}

/** Writes notes under the repository and commits only them. Returns the paths written. */
async function writeToRepo($: $, items: ReviewItem[], cfg: Config): Promise<{ paths: string[]; committed: boolean }> {
  const s = t(cfg.lang)
  const root = (await $.session.repo())?.root
  if (!root) return { paths: [], committed: false }
  const day = new Date(await $.clock.now()).toISOString().slice(0, 10)
  const paths: string[] = []
  for (const item of items) {
    const c = reviewCandidates.find(x => x.id === item.id)
    if (!c) continue
    if (c.kind === 'file' && c.path && (c.path === root || c.path.startsWith(`${root}/`))) {
      paths.push(c.path.slice(root.length + 1)) // already in the repo: commit it as it is
      continue
    }
    const rel = `${cfg.compact.repoDir}/${day}-${slug(item.title)}.md`
    const body = await textOf($, c)
    const source = c.kind === 'file' ? `${s.reviewFile} ${c.path}` : c.kind === 'message' ? s.reviewMessage : s.reviewAnswer
    await $.fs.write(`${root}/${rel}`, `# ${item.title}\n\n> cockpit · ${day} · ${source}\n\n${body}\n`)
    paths.push(rel)
  }
  if (paths.length === 0) return { paths, committed: false }
  const add = await $.process.run(['git', 'add', '--', ...paths], { cwd: root, timeoutMs: 10_000 })
  const commit = add.exitCode === 0 ? await $.process.run(['git', 'commit', '-m', 'cockpit: notes gardées avant compaction', '--only', '--', ...paths], { cwd: root, timeoutMs: 20_000 }) : add
  if (commit.exitCode !== 0) {
    $.ui.toast(s.commitFailed(clip(commit.stderr || commit.stdout, 160)))
    return { paths, committed: false }
  }
  $.ui.toast(s.committed(paths.join(', ')))
  return { paths, committed: true }
}

async function offerPush($: $, cfg: Config): Promise<void> {
  const s = t(cfg.lang)
  const root = (await $.session.repo())?.root
  if (!root) return
  let choice = ''
  try {
    choice = await $.ui.ask(s.pushAsk, { options: [s.pushYes, s.pushNo] })
  } catch {
    return
  }
  if (choice !== s.pushYes) return
  let r = await $.process.run(['git', 'push'], { cwd: root, timeoutMs: 120_000 })
  if (r.exitCode !== 0 && /no upstream|set-upstream/i.test(r.stderr)) {
    r = await $.process.run(['git', 'push', '-u', 'origin', 'HEAD'], { cwd: root, timeoutMs: 120_000 })
  }
  $.ui.toast(r.exitCode === 0 ? s.pushed : s.pushFailed(clip(r.stderr || r.stdout, 160)))
}

/** Pins and repo notes first, then `/compact` with instructions built from them. */
export async function compactNow($: $, plan: { pinned: ReviewItem[]; repo: ReviewItem[] }): Promise<void> {
  if (await read($, isCompactingAtom)) return
  const cfg = await read($, configAtom)
  const s = t(cfg.lang)
  await update($, isCompactingAtom, () => true)
  let committed = false
  try {
    let keep = plan.pinned
    if (plan.repo.length) {
      const r = await writeToRepo($, plan.repo, cfg)
      if (r.paths.length) await addRepoNotes($, r.paths)
      else {
        $.ui.toast(s.noRepo)
        keep = [...keep, ...plan.repo]
      }
      committed = r.committed
    }
    if (keep.length) {
      const current = await read($, pinsAtom)
      const added: Pin[] = []
      for (const item of keep) {
        const c = reviewCandidates.find(x => x.id === item.id)
        if (!c) continue
        const source = c.path ?? c.id
        if (current.some(p => p.source === source && p.text === c.text)) continue
        added.push({ title: item.title, text: await textOf($, c), source })
      }
      await savePins($, [...current, ...added])
    }
    const draft = clip((await $.prompt.read().catch(() => ({ text: '' }))).text, 400)
    const pinnedTitles = (await read($, pinsAtom)).map(p => p.title)
    const rows = await $.session.messages({ last: 150 }).catch(() => [])
    const before = 'deny' in rows ? [] : toMsgs(rows)
    const recapsBefore = recaps
    const r = await $.session.compact({ instructions: s.instructions(pinnedTitles, repoNotes, draft) })
    // A mod's own compaction may not pass through its own session.compact hook: recap here then.
    if (!('skip' in r && r.skip) && recaps === recapsBefore) {
      await update($, gaugesAtom, g => ({ ...g, threshold: undefined }))
      await recapAfterCompaction($, before)
    }
    if ('skip' in r && r.skip) $.ui.toast(s.compactSkipped(r.skip))
    else if ('tokensBefore' in r && r.tokensBefore && r.tokensAfter) $.ui.toast(s.compacted(fmtTokens(r.tokensBefore), fmtTokens(r.tokensAfter)))
    else $.ui.toast(s.compactDone)
  } catch (err) {
    $.ui.toast(s.compactFailed(String(err)))
  } finally {
    await update($, isCompactingAtom, () => false)
  }
  if (committed) await offerPush($, cfg)
}

/** What a compaction of any kind is told to keep, beside what it was already told. */
export async function compactionInstructions($: $, given: string | undefined): Promise<string | undefined> {
  const pinned = (await read($, pinsAtom)).map(p => p.title)
  if (pinned.length === 0 && repoNotes.length === 0) return given
  const s = t((await read($, configAtom)).lang)
  const ours = s.instructions(pinned, repoNotes, '')
  if (given?.includes(ours)) return given
  return given ? `${given}\n\n${ours}` : ours
}

/** How many recaps ran: tells compactNow whether the session.compact hook already did. */
let recaps = 0

/** The row the model reads after a compaction: pins verbatim, then the recap. */
export async function recapAfterCompaction($: $, before: readonly Msg[]): Promise<void> {
  recaps++
  const cfg = await read($, configAtom)
  const s = t(cfg.lang)
  const parts: string[] = [s.continuityHead]
  const list = await read($, pinsAtom)
  if (list.length) {
    const packed = packPins(list, cfg.compact.pinMaxChars)
    if (packed.text) parts.push(`${s.pinsHead}\n\n${packed.text}`)
    if (packed.cut) $.ui.toast(s.pinsCut(packed.cut))
  }
  if (repoNotes.length) parts.push(`${s.repoHead}\n${repoNotes.map(p => `- ${p}`).join('\n')}`)
  if (cfg.compact.continuity) {
    const c = continuity(before)
    if (c.files.length) parts.push(`${s.filesHead}\n${c.files.map(f => `- ${f}`).join('\n')}`)
    if (c.errors.length) parts.push(`${s.errorsHead}\n${c.errors.map(f => `- ${f}`).join('\n')}`)
    if (c.requests.length) parts.push(`${s.requestsHead}\n${c.requests.map(f => `- ${f}`).join('\n')}`)
  }
  if (parts.length === 1) return
  try {
    await $.session.append({ message: { type: 'user', content: [{ type: 'text', text: parts.join('\n\n') }] } })
  } catch {
    // the row could not join: the summary stands alone
  }
}

export { toMsgs }

/** A short beep: fx/beep.wav, shipped with the mod. */
export async function beep($: $): Promise<void> {
  try {
    await $.audio.play({ asset: 'fx/beep.wav' })
  } catch {
    // no audio on this surface
  }
}
