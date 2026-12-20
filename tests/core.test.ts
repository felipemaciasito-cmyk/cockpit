import { describe, expect, test } from 'claude-code/testing'

import {
  addCostSample,
  bar,
  candidates,
  clip,
  contextPercent,
  continuity,
  costBuckets,
  fencedOrAll,
  fmtDuration,
  fmtPct,
  fmtTokens,
  fmtUsd,
  guessActions,
  level,
  minutesLeft,
  packPins,
  parsePick,
  parsePorcelainV2,
  prettyModel,
  ring,
  shortPath,
  slug,
  sparkline,
} from '../hooks/lib/core'
import type { Msg } from '../hooks/lib/core'

describe('formats', () => {
  test('tokens, dollars, durations, percents', () => {
    expect(fmtTokens(999)).toBe('999')
    expect(fmtTokens(1234)).toBe('1.2k')
    expect(fmtTokens(93_400)).toBe('93k')
    expect(fmtTokens(1_500_000)).toBe('1.5M')
    expect(fmtTokens(undefined)).toBe('?')
    expect(fmtUsd(3.4712)).toBe('~$3.47')
    expect(fmtUsd(0.004)).toBe('<$0.01')
    expect(fmtUsd(128.4)).toBe('~$128')
    expect(fmtUsd(-1)).toBe('$?')
    expect(fmtDuration(45_000)).toBe('45s')
    expect(fmtDuration(12 * 60_000)).toBe('12m')
    expect(fmtDuration(65 * 60_000)).toBe('1h05')
    expect(fmtDuration(51 * 3_600_000)).toBe('2d3h')
    expect(fmtPct(0.4)).toBe('<1%')
    expect(fmtPct(57.6)).toBe('58%')
    expect(fmtPct(undefined)).toBe('–')
  })

  test('minutes left round up and stop at zero', () => {
    expect(minutesLeft(10_000 + 61_000, 10_000)).toBe(2)
    expect(minutesLeft(10_000 + 1000, 10_000)).toBe(1)
    expect(minutesLeft(5000, 10_000)).toBe(0)
    expect(minutesLeft(undefined, 10_000)).toBe(0)
  })

  test('model names, paths, slugs, clips', () => {
    expect(prettyModel('claude-opus-5-5')).toBe('Opus 5.5')
    expect(prettyModel('claude-sonnet-5-5[1m]')).toBe('Sonnet 5.5')
    expect(prettyModel('Opus 5.5')).toBe('Opus 5.5')
    expect(shortPath('/home/me/code/app/src', '/home/me')).toBe('…/app/src')
    expect(shortPath('/home/me/app', '/home/me')).toBe('~/app')
    expect(slug('Spéc. de l’API : v2 !')).toBe('spec-de-l-api-v2')
    expect(slug('!!!')).toBe('note')
    expect(clip('a\n  b   c', 10)).toBe('a b c')
    expect(clip('abcdefghijkl', 5)).toBe('abcd…')
  })
})

describe('gauges', () => {
  test('levels follow the thresholds', () => {
    const t = { warn: 50, crit: 80 }
    expect(level(49.9, t)).toBe('ok')
    expect(level(50, t)).toBe('warn')
    expect(level(80, t)).toBe('crit')
    expect(level(undefined, t)).toBe('muted')
  })

  test('context counts against the compaction threshold when known', () => {
    expect(contextPercent(80_000, 160_000, 40)).toBe(50)
    expect(contextPercent(80_000, undefined, 40)).toBe(40)
    expect(contextPercent(undefined, 160_000, undefined)).toBeUndefined()
  })

  test('the bar draws eighths and keeps its width', () => {
    const half = bar(55, 10)
    expect(half.filled).toBe('█████▌')
    expect((half.filled + half.empty).length).toBe(10)
    expect(bar(0, 10).filled).toBe('')
    expect(bar(100, 10).empty).toBe('')
    expect(bar(150, 10).filled).toBe('██████████')
    expect(bar(40, 10, true)).toEqual({ filled: '####', empty: '------' })
  })

  test('rings fill by quarters, ASCII has its own marks', () => {
    expect([0, 20, 50, 70, 95].map(p => ring(p))).toEqual(['○', '◔', '◑', '◕', '●'])
    expect(ring(undefined)).toBe('○')
    expect(ring(50, true)).toBe('[:]')
  })

  test('sparklines scale to the largest value', () => {
    expect(sparkline([0, 1, 2, 4])).toBe('▁▃▅█')
    expect(sparkline([0, 0])).toBe('▁▁')
    expect(sparkline([0, 5, 10], true)).toBe('059')
    expect(sparkline([])).toBe('')
  })
})

describe('cost history', () => {
  test('one sample per minute, a fresh ledger starts over', () => {
    let s = addCostSample([], 0, 1)
    s = addCostSample(s, 30_000, 1.5)
    expect(s).toEqual([{ t: 0, usd: 1.5 }])
    s = addCostSample(s, 90_000, 2)
    expect(s.length).toBe(2)
    expect(addCostSample(s, 200_000, 0.1)).toEqual([{ t: 200_000, usd: 0.1 }])
  })

  test('buckets hold the spend of each interval', () => {
    const min = 60_000
    const samples = [
      { t: 0, usd: 0 },
      { t: 5 * min, usd: 1 },
      { t: 10 * min, usd: 1 },
      { t: 15 * min, usd: 4 },
    ]
    expect(costBuckets(samples, 15 * min, 5 * min, 3)).toEqual([1, 0, 3])
  })
})

describe('git', () => {
  test('porcelain v2 into counts', () => {
    const text = [
      '# branch.oid 1234567890abcdef',
      '# branch.head feat/auth',
      '# branch.upstream origin/feat/auth',
      '# branch.ab +2 -1',
      '1 M. N... 100644 100644 100644 a b src/a.ts',
      '1 .M N... 100644 100644 100644 a b src/b.ts',
      '1 MM N... 100644 100644 100644 a b src/c.ts',
      'u UU N... 1 2 3 4 a b c src/d.ts',
      '? notes.md',
      '',
    ].join('\n')
    expect(parsePorcelainV2(text)).toEqual({ branch: 'feat/auth', ahead: 2, behind: 1, staged: 2, modified: 2, untracked: 1, conflicts: 1 })
  })

  test('a detached head keeps a short id', () => {
    const r = parsePorcelainV2('# branch.oid 1234567890abcdef\n# branch.head (detached)\n')
    expect(r.branch).toBeNull()
    expect(r.detached).toBe('1234567')
  })
})

const tool = (name: string, input: Record<string, unknown>, extra: { isError?: true; text?: string } = {}) => ({ tool: name, input, ...extra })

const transcript: Msg[] = [
  { role: 'user', text: `Voici la spec complète : ${'exigence importante. '.repeat(20)}`, toolUses: [] },
  { role: 'assistant', text: 'Je commence.', toolUses: [tool('Write', { file_path: '/repo/src/api.ts' }), tool('Bash', { command: 'npm test' }, { isError: true, text: 'FAIL api.test.ts\nexpected 2' })] },
  { role: 'user', text: '<command-name>/clear</command-name>', toolUses: [] },
  { role: 'user', text: 'Corrige le test.', toolUses: [] },
  { role: 'assistant', text: `Plan : ${'étape détaillée. '.repeat(70)}`, toolUses: [tool('Edit', { file_path: '/repo/src/api.ts' }), tool('Edit', { file_path: '/repo/src/db.ts' })] },
]

describe('transcript reading', () => {
  test('continuity lists files once, errors and the person’s requests', () => {
    const c = continuity(transcript)
    expect(c.files).toEqual(['/repo/src/api.ts', '/repo/src/db.ts'])
    expect(c.errors).toEqual(['Bash: FAIL api.test.ts expected 2'])
    expect(c.requests.length).toBe(2)
    expect(c.requests[1]).toBe('Corrige le test.')
  })

  test('candidates: long messages, long answers, written files, newest first', () => {
    const list = candidates(transcript)
    expect(list.map(c => c.kind)).toEqual(['answer', 'file', 'file', 'message'])
    expect(list.find(c => c.kind === 'message')?.text).toContain('exigence importante')
    expect(guessActions(list)).toEqual({ [list[0]!.id]: 'summary', [list[1]!.id]: 'summary', [list[2]!.id]: 'summary', [list[3]!.id]: 'keep' })
  })

  test('a compaction summary and cockpit’s own recap are neither candidates nor requests', () => {
    const later: Msg[] = [
      { role: 'user', text: `This session is being continued from a previous conversation that ran out of context. ${'résumé '.repeat(80)}`, toolUses: [] },
      { role: 'user', text: `cockpit · rappel après compaction\n\n${'détail '.repeat(60)}`, toolUses: [] },
      { role: 'user', text: 'Et maintenant ?', toolUses: [] },
    ]
    expect(candidates(later)).toEqual([])
    expect(continuity(later).requests).toEqual(['Et maintenant ?'])
  })

  test('the model’s pick keeps known ids once, in its order', () => {
    const list = candidates(transcript)
    const ids = list.map(c => c.id)
    const text = `${ids[3]} | keep | La spec\n- ${ids[0]} | repo | Le plan\nnimporte quoi\nz9 | keep | inconnu\n${ids[3]} | summary | doublon`
    expect(parsePick(text, list)).toEqual([
      { id: ids[3]!, action: 'keep', title: 'La spec' },
      { id: ids[0]!, action: 'repo', title: 'Le plan' },
    ])
  })

  test('a fenced block is taken from an answer, else the whole answer', () => {
    expect(fencedOrAll('Voici :\n```text\nFais X.\n```\n')).toBe('Fais X.')
    expect(fencedOrAll('  Fais Y.  ')).toBe('Fais Y.')
  })

  test('pins pack under the cap, the rest is counted', () => {
    const r = packPins(
      [
        { title: 'A', text: 'x'.repeat(10) },
        { title: 'B', text: 'y'.repeat(100) },
        { title: 'C', text: 'z' },
      ],
      40,
    )
    expect(r.text).toBe(`### A\n${'x'.repeat(10)}\n\n### C\nz`)
    expect(r.cut).toBe(1)
  })
})
