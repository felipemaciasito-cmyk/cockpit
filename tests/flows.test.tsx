// Whole flows: settings commands, the cold-cache guard, the compaction with pins.

import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'
import { t } from '../hooks/lib/i18n'
import { BAND, CONFIG, T0, world } from './helpers'

const start = { cwd: '/home/me/code/app', surface: 'terminal', isInteractive: true }

/** Records toasts and answers each AskUserQuestion with what `pick` chooses among its labels. */
function people(on: On, pick: (labels: string[], question: string) => string) {
  const toasts: string[] = []
  const asked: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined } as never
  })
  on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
    const input = e as unknown as { questions: { question: string; options: { label: string }[] }[] }
    const q = input.questions[0]
    if (!q) return { deny: 'no question' }
    asked.push(q.question)
    const answer = pick(
      q.options.map(o => o.label),
      q.question,
    )
    return { result: { questions: input.questions, answers: { [q.question]: answer } } } as never
  })
  return { toasts, asked }
}

describe('/cockpit:cmd', () => {
  const NAMES = ['theme', 'ao', 'import', 'bar', 'settings', 'doctor', 'compress', 'pins', 'transfert', 'prompt', 'draft']
  /** Answers the questions one after the other, then leaves; records the commands cockpit leaves to Claude, and what the box was filled with. */
  const visit = async ($: Engine, on: On, answers: string[]) => {
    const ran: string[] = []
    const filled: string[] = []
    for (const name of NAMES)
      on('command.run', { command: `cockpit:${name}` }, (_, e) => {
        ran.push(`${e.command} ${e.args}`.trim())
        return { text: '' }
      })
    on('prompt.fill', (_, e) => {
      filled.push(e.text)
      return { isFilled: true, text: e.text, cursor: e.text.length } as never
    })
    const offered: string[][] = []
    const { asked } = people(on, labels => {
      offered.push(labels)
      const next = answers.shift()
      if (next === undefined) throw new Error('left')
      return next
    })
    const { clock, files } = world(on)
    await $.session.start(start as never)
    const run = async () => {
      const r = (await $.command.run({ command: 'cockpit:cmd', args: '' } as never)) as { text?: string }
      await clock.advance(100)
      await clock.settle()
      return r.text ?? ''
    }
    return { ran, filled, offered, asked, files, run, text: await run() }
  }

  test('a family, then a command: it runs as if it had been typed', async ($, on) => {
    const r = await visit($, on, ['Barre', '‹ Retour', 'Contexte', 'transfert'])
    expect(r.asked).toEqual(['Quelle famille de commandes ?', 'Barre : quelle commande lancer ?', 'Quelle famille de commandes ?', 'Contexte : quelle commande lancer ?'])
    expect(r.offered[3]).toEqual(['compress', 'pins', 'transfert', '‹ Retour'])
    expect(r.ran).toEqual(['cockpit:transfert'])
  })
  test('typed instead of picked, with what follows it', async ($, on) => {
    const r = await visit($, on, ['/cockpit:theme thermique bandes', 'prompt refais la page', 'Contexte', 'pins'])
    expect(r.text).toMatch(/^❯ \/cockpit:theme thermique bandes\nThème Thermique appliqué/)
    expect(JSON.parse(r.files[CONFIG] ?? '{}')).toEqual({ theme: 'thermique', addon: 'bandes' })
    await r.run()
    expect(r.ran).toEqual(['cockpit:prompt refais la page'])
    expect(await r.run()).toMatch(/^❯ \/cockpit:pins\n/)
  })
  test('left, unknown, or prompt with no draft yet: nothing runs', async ($, on) => {
    const answers = ['Brouillon', 'prompt']
    const r = await visit($, on, answers)
    expect(r.ran).toEqual([])
    expect(r.filled).toEqual(['/cockpit:prompt '])
    answers.push('constructor')
    expect(await r.run()).toMatch(/« constructor » introuvable/)
    expect(await r.run()).toBe('')
    expect(r.ran).toEqual([])
  })
  test('every command has its place, and no question holds more than four choices', async () => {
    for (const lang of ['fr', 'en'] as const) {
      const { cmdFamilies } = t(lang)
      expect(cmdFamilies.flatMap(f => Object.keys(f.commands))).toEqual(NAMES)
      expect(Math.max(cmdFamilies.length, ...cmdFamilies.map(f => Object.keys(f.commands).length + 1))).toBe(4)
    }
  })
})

describe('/cockpit:theme', () => {
  const visit = ($: Engine, on: On, answers: string[], w: Parameters<typeof world>[1] = {}) => {
    const offered: string[][] = []
    const { asked } = people(on, labels => {
      offered.push(labels)
      const next = answers.shift()
      if (next === undefined) throw new Error('left')
      return next
    })
    const { files } = world(on, w)
    return { asked, offered, theme: () => JSON.parse(files[CONFIG] ?? '{}').theme, run: async (command = 'theme') => ((await $.command.run({ command: `cockpit:${command}`, args: '' } as never)) as { text?: string }).text ?? '' }
  }

  test('the themes come by pages, and the one picked is put on', async ($, on) => {
    const r = visit($, on, ['Suite ›', 'Pluie'])
    await $.session.start(start as never)
    expect(await r.run()).toMatch(/^Thème Pluie appliqué/)
    expect(r.theme()).toBe('pluie')
    expect(r.asked).toEqual(['Quel thème veux-tu ? (1 sur 3)', 'Quel thème veux-tu ? (2 sur 3)'])
    expect(r.offered[0]).toEqual(['Bayer', 'Crépuscule', 'Encens', 'Suite ›'])
    expect(r.offered[1]).toEqual(['Panneau', 'Phosphore', 'Pluie', 'Suite ›'])
  })
  test('every theme is on one page, and the last page turns to the first', async ($, on) => {
    const r = visit($, on, ['Suite ›', 'Suite ›', 'Suite ›', 'Bayer'])
    await $.session.start(start as never)
    await r.run()
    expect(r.theme()).toBe('bayer')
    expect(r.offered[3]).toEqual(r.offered[0] ?? [])
    expect(r.offered.slice(0, 3).flat().filter(l => l !== 'Suite ›').length).toBe(9) // the seven, `sobre` and `auto`
    expect(Math.max(...r.offered.map(o => o.length))).toBe(4)
  })
  test('four at most: one question, with nothing to turn', async ($, on) => {
    const r = visit($, on, ['Encens'], { installed: ['encens', 'pluie', 'bayer'] })
    await $.session.start(start as never)
    await r.run()
    expect(r.asked).toEqual(['Quel thème veux-tu ?'])
    expect(r.offered[0]?.length).toBe(4)
    expect(r.offered[0]).not.toContain('Suite ›')
    expect(r.theme()).toBe('encens')
  })
  test('a theme with several AddOns asks for one next; a name can be typed; left, the list is shown and nothing changes', async ($, on) => {
    const answers = ['Suite ›', 'Suite ›', 'Thermique', 'Bandes']
    const r = visit($, on, answers)
    await $.session.start(start as never)
    expect(await r.run()).toMatch(/Thème Thermique appliqué[^]*AddOn Bandes gardé/)
    answers.push('crépuscule')
    expect(await r.run()).toMatch(/^Thème Crépuscule appliqué/)
    expect(await r.run()).toMatch(/^Thèmes \(actuel marqué ●\)[^]*● crepuscule[^]*○ thermique/)
    expect(r.theme()).toBe('crepuscule')
    // From the directory of the commands, the same question.
    answers.push('Thèmes', 'theme', 'Encens')
    expect(await r.run('cmd')).toMatch(/Thème Encens appliqué/)
  })
})

describe('settings commands', () => {
  test('/cockpit:settings writes a valid value and refuses an incoherent one', async ($, on) => {
    const { files } = world(on)
    await $.session.start(start as never)

    const ok = await $.command.run({ command: 'cockpit:settings', args: 'thresholds.context.warn 60' } as never)
    expect(JSON.stringify(ok)).toContain('thresholds.context.warn')
    expect(JSON.parse(files[CONFIG] ?? '{}')).toEqual({ thresholds: { context: { warn: 60 } } })

    const bad = await $.command.run({ command: 'cockpit:settings', args: 'thresholds.context.warn 95' } as never)
    expect(JSON.stringify(bad)).toContain('80')
    expect(JSON.parse(files[CONFIG] ?? '{}')).toEqual({ thresholds: { context: { warn: 60 } } })
  })

  test('/cockpit:theme applies a known theme and lists them for an unknown one', async ($, on) => {
    const { files } = world(on)
    await $.session.start(start as never)

    await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never)
    expect(JSON.parse(files[CONFIG] ?? '{}').theme).toBe('sobre')

    const unknown = JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'zzz' } as never))
    expect(unknown).toContain('thermique')
    expect(JSON.parse(files[CONFIG] ?? '{}').theme).toBe('sobre')
  })

  test('/cockpit:pins lists, clears and says how to use it', async ($, on) => {
    world(on)
    await $.session.start(start as never)
    const run = async (args: string) => JSON.stringify(await $.command.run({ command: 'cockpit:pins', args } as never))
    expect(await run('')).toContain('Aucune épingle')
    expect(await run('remove 1')).toContain('/cockpit:pins [remove N | clear]')
    expect(await run('clear')).toContain('Épingles vidées')
  })

  test('the language setting switches every text to English', async ($, on) => {
    world(on, { files: { [CONFIG]: '{ "lang": "en" }' } })
    await $.session.start(start as never)
    const r = JSON.stringify(await $.command.run({ command: 'cockpit:draft', args: '' } as never))
    expect(r).toContain('No draft')
  })
})

describe('the cold-cache guard', () => {
  test('a cold cache over the threshold asks first, and Cancel drops the message', async ($, on) => {
    world(on, { recache: 146_000 })
    const { asked } = people(on, labels => labels.find(l => l === 'Annuler') ?? '')
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
    on('prompt.fill', () => ({ isFilled: true }) as never)
    await $.session.start(start as never)

    const r = await $.prompt.submit({ text: 'on reprend ?', origin: { kind: 'composer' } } as never)
    expect(asked[0]).toContain('146k')
    expect('drop' in r && typeof r.drop === 'string').toBe(true)
  })

  test('a warm cache sends without asking', async ($, on) => {
    world(on, { warmFor: 30 * 60_000, recache: 146_000 })
    const { asked } = people(on, () => 'Annuler')
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    await $.session.start(start as never)

    const r = await $.prompt.submit({ text: 'on reprend ?', origin: { kind: 'composer' } } as never)
    expect(asked).toEqual([])
    expect(r).toEqual({ text: 'on reprend ?' })
  })
})

describe('the compaction', () => {
  const SPEC = `Cahier des charges : ${'la barre doit afficher les jauges, le cache et les boutons sans décaler la saisie. '.repeat(6)}`

  test('Compact keeps the chosen item, compacts with instructions, then re-injects it verbatim', async ($, on) => {
    const { clock } = world(on, { files: { [CONFIG]: '{ "compact": { "review": "local" } }' } })
    const session = mock.session(on)
    const { toasts } = people(on, labels => labels[0] ?? '')
    let instructions: string | undefined
    on('session.messages', () => ({ value: [{ role: 'user', text: SPEC, toolUses: [] }] }) as never)
    on('ui.open', () => ({ value: { isPlaced: false, reason: 'no pane here' } }) as never)
    on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
    on('session.repo', () => ({ value: null }) as never)
    on('session.compact', (_, e) => {
      instructions = e.instructions
      return { messages: [{ role: 'user', text: 'résumé', toolUses: [] }], tokensBefore: 140_000, tokensAfter: 30_000 } as never
    })
    await $.session.start(start as never)

    await $.command.run({ command: 'cockpit:compress', args: '' } as never)
    await clock.settle()

    expect(instructions).toContain('mot pour mot')
    expect(toasts.some(x => x.includes('140k') && x.includes('30k'))).toBe(true)
    const recap = session.appended().map(r => JSON.stringify(r.message))
    expect(recap.some(x => x.includes('la barre doit afficher les jauges'))).toBe(true)
  })

  test('a compaction Claude Code starts on its own also gets the pins back', async ($, on) => {
    const pins = [{ title: 'Cahier des charges', text: SPEC, source: 'm1' }]
    world(on, { store: { 'pins:s1': pins } })
    const session = mock.session(on)
    let instructions: string | undefined
    on('session.compact', (_, e) => {
      instructions = e.instructions
      return { messages: [{ role: 'user', text: 'résumé', toolUses: [] }] } as never
    })
    await $.session.start(start as never)

    await $.session.compact({
      trigger: 'auto',
      messages: [
        { role: 'user', text: 'corrige le test', toolUses: [] },
        { role: 'assistant', text: 'ok', toolUses: [{ tool_use_id: 't1', tool: 'Edit', input: { file_path: '/home/me/code/app/src/a.ts' } }] },
      ],
    } as never)

    expect(instructions).toContain('Cahier des charges')
    const recap = session.appended().map(r => JSON.stringify(r.message)).join('\n')
    expect(recap).toContain('la barre doit afficher les jauges')
    expect(recap).toContain('src/a.ts')
    expect(recap).toContain('corrige le test')
  })
})

describe('the review pane', () => {
  const LONG = `Spécification : ${'chaque jauge garde sa place et sa couleur selon les seuils réglés. '.repeat(6)}`

  for (const surface of ['terminal', 'desktop'] as const) {
    test(`${surface}: one choice per item, pre-set; Compact pins what is on Keep`, async ($, on) => {
      const { clock } = world(on, { files: { [CONFIG]: '{ "compact": { "review": "local" } }' } })
      const session = mock.session(on)
      let release: (v: unknown) => void = () => undefined
      on('session.messages', () => ({ value: [{ role: 'user', text: LONG, toolUses: [] }] }) as never)
      on('ui.open', () => new Promise(res => (release = v => res({ value: v }))) as never)
      on('ui.close', () => {
        release({ isPlaced: true })
        return { value: undefined } as never
      })
      on('ui.toast', () => ({ value: undefined }) as never)
      on('prompt.read', () => ({ value: { text: '', cursor: 0 } }) as never)
      on('session.compact', () => ({ messages: [{ role: 'user', text: 'résumé', toolUses: [] }] }) as never)
      await $.session.start({ ...start, surface } as never)
      await $.command.run({ command: 'cockpit:compress', args: '' } as never)

      const ui = await $.ui.mount({
        plugin: 'cockpit',
        surface,
        component: 'Pane',
        requestId: 'cockpit-review',
        props: { title: 'cockpit', isFocused: true, bodyColumns: 100 },
      } as never)
      const selects = await ui.findAll({ type: 'Select' })
      expect(selects.length).toBe(1)
      // Grouped by type: a header with its mark, then the title alone.
      expect((await ui.find({ type: 'Text', text: /Tes messages/ }))?.text).toBe('› Tes messages')
      expect(String(selects[0]?.props?.label)).not.toContain('ton message')
      expect(await ui.find({ key: 'go', text: 'Compacter' })).toBeDefined()

      await ui.press({ key: 'go' })
      await clock.settle()
      const recap = session.appended().map(r => JSON.stringify(r.message)).join('\n')
      expect(recap).toContain('chaque jauge garde sa place')
      await ui.unmount()
    })
  }
})

describe('alerts', () => {
  test('crossing the budget and a red limit each toast once', async ($, on) => {
    world(on, { usd: 4.9, five: 70 })
    const { toasts } = people(on, () => '')
    on('session.measure', (_, e) => e as never)
    await $.session.start(start as never)

    const measure = (usd: number, five: number) =>
      $.session.measure({
        context: { tokens: 88_000, window: 200_000, percent: 44 },
        rateLimits: [{ kind: 'five_hour', percentUsed: five, resetsAt: new Date(T0 + 60 * 60_000).toISOString() }],
        cost: { usd },
        changed: ['cost', 'rateLimits'],
      } as never)
    await measure(5.2, 86)
    await measure(5.4, 88)

    expect(toasts.filter(x => x.startsWith('Budget')).length).toBe(1)
    expect(toasts.filter(x => x.startsWith('Limite')).length).toBe(1)
  })
})

describe('the model', () => {
  test('pressing the model name lists the others above it; a choice closes the list and switches with /model', async ($, on) => {
    const { clock } = world(on)
    const ran: string[] = []
    on('command.run', { command: 'model' }, (_, e) => {
      ran.push(`/${e.command} ${e.args}`)
      return { text: '' } as never
    })
    await $.session.start({ ...start, surface: 'desktop' } as never)
    const ui = await $.ui.mount({ ...BAND({ bodyColumns: 200 }), surface: 'desktop' } as never)
    await ui.press({ key: 'details' })
    // Closed until the name is pressed.
    expect(await ui.find({ key: 'model-sonnet' })).toBeUndefined()
    await ui.press({ key: 'seg-model' })
    // The other models, not the current one, each looking like the name (bold, the glyph); only the color differs.
    expect(await ui.find({ key: 'model-opus' })).toBeUndefined()
    const sonnet = await ui.find({ type: 'Text', text: '✦ Sonnet 5.6' })
    const haiku = await ui.find({ type: 'Text', text: '✦ Haiku 5.5' })
    expect(sonnet?.props.bold).toBe(true)
    expect(haiku?.props.bold).toBe(true)
    expect((await ui.findAll({ type: 'Text', text: '✦ Opus 5.5' })).some(x => x.props.bold === true)).toBe(true)
    expect(sonnet?.props.color).not.toBe(haiku?.props.color)
    await ui.press({ key: 'model-sonnet' })
    await clock.settle()
    expect(ran).toEqual(['/model sonnet'])
    expect(await ui.find({ key: 'model-sonnet' })).toBeUndefined()
    await ui.unmount()
  })
})

describe('the handoff', () => {
  test('the Transférer button sends the handoff prompt (the /cockpit:transfert command holds the same words), which keeps one TRANSFERT.md', async ($, on) => {
    world(on)
    const sent: string[] = []
    on('prompt.submit', (_, e) => {
      sent.push(e.text)
      return { text: e.text } as never
    })
    await $.session.start(start as never)
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ ...BAND({ bodyColumns: 200 }), surface } as never)
      expect((await ui.find({ key: 'transfer' }))?.props?.label).toBe('transfert')
      await ui.press({ key: 'transfer' })
      await ui.unmount()
    }
    expect(sent).toHaveLength(2)
    for (const text of sent) {
      expect(text).toContain('TRANSFERT.md')
      expect(text).toContain('ne crée jamais un autre fichier de transfert')
      expect(text).toContain('## Prompt à envoyer')
      expect(text).toContain('## Paramètres de la nouvelle conversation')
      expect(text).toContain('Ne la lance qu’après mon accord')
    }
  })
})
