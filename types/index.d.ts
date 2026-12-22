export type Level = 'ok' | 'warn' | 'crit' | 'muted'
export type Thresholds = { warn: number; crit: number }
export type Lang = 'fr' | 'en'
export type IconSet = 'unicode' | 'nerd' | 'ascii'
export type TopState = 'full' | 'reduced' | 'hidden'
export type Action = 'keep' | 'repo' | 'summary'

export type CostSample = { t: number; usd: number }

export type GitInfo = {
  branch: string | null
  detached?: string
  ahead: number
  behind: number
  staged: number
  modified: number
  untracked: number
  conflicts: number
}

/** Something the compaction review may keep: a message's words or a file's path. */
export type Candidate = {
  id: string
  kind: 'message' | 'answer' | 'file'
  title: string
  text?: string
  path?: string
  size: number
  index: number
}

export type Pin = { title: string; text: string; source: string }

export type Config = {
  lang: Lang
  theme: string
  /** Whether a theme that brings a look also restyles the app (colors, moving scene, messages, sounds). */
  look: boolean
  /** How Thermique's background meets the conversation. */
  variant: 'fondu' | 'bandes' | 'organic'
  icons: 'auto' | IconSet
  top: { state: TopState; autoReduce: boolean; numbersBelow: number }
  thresholds: { context: Thresholds; limits: Thresholds }
  compact: {
    buttonAt: number
    remindAt: number
    review: 'model' | 'local' | 'off'
    model: string
    pinMaxChars: number
    continuity: boolean
    repoDir: string
  }
  prompt: { model: string; preview: boolean }
  guard: { coldCacheTokens: number }
  alerts: {
    budgetUsd: number
    limits: boolean
    cacheExpiry: boolean
    cacheLeadMinutes: number
    taskMinSeconds: number
    taskToast: boolean
    taskBeep: boolean
  }
  bottom: { mode: 'replace' | 'below' | 'off'; segments: string[] }
}

/** The figures the bars draw, refreshed at each measure. */
export type Gauges = {
  tokens?: number
  windowPct?: number
  window?: number
  threshold?: number
  fiveHour?: number
  fiveHourResetsAt?: string
  sevenDay?: number
  sevenDayResetsAt?: string
  isWarm?: boolean
  cacheExpiresAt?: number
  recacheTokens?: number
  usd?: number
  startedAt?: number
}

export type ReviewItem = { id: string; title: string; action: Action; kind: Candidate['kind'] }
export type Review = { status: 'idle' | 'open' | 'refining' | 'working'; items: ReviewItem[]; note?: string }

export type Connector = { key: string; name: string; state: 'on' | 'off' | 'auth' | 'failed'; tools: number; message?: string }
export type PluginRow = { id: string; name: string; version: string; enabled: boolean; commands: number }
export type Extensions = { connectors: Connector[]; plugins: PluginRow[]; calls: Record<string, number>; disabled: string[]; isLoaded: boolean }
export type ToolRun = { tool: string; label: string; isError: boolean; at: number }
export type Counters = { tools: number; errors: number; recent: ToolRun[] }

declare module 'claude-code' {
  interface PluginState {
    cockpit: {
      config: Config
      problems: string[]
      gauges: Gauges
      now: number
      git: GitInfo | null
      pr: string | null
      costs: CostSample[]
      counters: Counters
      topState: TopState
      isRewriting: boolean
      isCompacting: boolean
      lastDraft: string | null
      review: Review
      pins: Pin[]
      model: string
      cwd: string
      home: string
      icons: IconSet
      detailsOpen: boolean
      toolsPane: 'all' | 'errors'
      modelMenu: boolean
      extensions: Extensions
      isWorking: boolean
      sceneClock: number
      /** The variant shown while the person chooses one; null when no choice is open. */
      variantPick: Config['variant'] | null
      look: string | null
    }
  }
}
