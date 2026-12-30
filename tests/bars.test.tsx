import { describe, expect, mock, test } from 'claude-code/testing'

import { BAND, CONFIG, HINT, STATUS, T0, world } from './helpers'

const start = { cwd: '/home/me/code/app', surface: 'terminal', isInteractive: true } as const

describe('the band above the prompt', () => {
  test('gauges, cache and buttons, on terminal and desktop', async ($, on) => {
    world(on, { tokens: 88_000, threshold: 160_000, five: 47, seven: 34, warmFor: 41 * 60_000 })
    await $.session.start(start as never)
    for (const surface of ['terminal', 'desktop'] as const) {
      const ui = await $.ui.mount({ ...BAND(), surface } as never)
      if (surface === 'terminal') {
        expect((await ui.find({ type: 'Text', text: /^Contexte/ }))?.text).toBe('Contexte █████▌░░░░ 55%')
        expect((await ui.find({ type: 'Text', text: /5 h/ }))?.text).toBe('◑ 5 h 47%')
        expect((await ui.find({ type: 'Text', text: /7 j/ }))?.text).toBe('◔ 7 j 34%')
        expect((await ui.find({ type: 'Text', text: /chaud/ }))?.text).toBe('chaud 41 min')
      } else {
        // One line in the apps: the limits and the cache share one Text, cut at its end if need be.
        expect((await ui.find({ type: 'Text', text: /^55%/ }))?.text).toBe('55%')
        expect(await ui.find({ type: 'Text', text: '█' })).toBeUndefined()
        const line = await ui.find({ type: 'Text', text: /5 h/ })
        expect(line?.text).toBe(' ‖ ◑ 5 h 47% ‖ ◔ 7 j 34% ‖ chaud 41 min')
        // Nothing cut: the row scrolls sideways when it does not fit.
        expect((await ui.find({ key: 'band-row' }))?.props?.overflowX).toBe('scroll')
      }
      expect(await ui.find({ key: 'rewrite' })).toBeDefined()
      expect(await ui.find({ key: 'compact' })).toBeDefined() // always, by default
      await ui.unmount()
    }
  })

  test('a narrow app band keeps only the figures, the buttons whole', async ($, on) => {
    world(on, { tokens: 88_000, threshold: 160_000, five: 47, seven: 34, warmFor: 41 * 60_000 })
    await $.session.start({ ...start, surface: 'desktop' } as never)
    const ui = await $.ui.mount({ ...BAND({ bodyColumns: 40 }), surface: 'desktop' } as never)
    expect(await ui.find({ type: 'Text', text: /Contexte/ })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: '47%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '34%' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: '41 min' })).toBeDefined()
    expect(await ui.find({ key: 'rewrite' })).toBeDefined()
    await ui.unmount()
  })

  test('Compacter hides while Claude works, the band shrinks then', async ($, on) => {
    world(on, { tokens: 115_000, threshold: 160_000 })
    await $.session.start(start as never)
    const idle = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect(await idle.find({ key: 'compact' })).toBeDefined()
    expect((await idle.find({ type: 'Text', text: /^Contexte/ }))?.text).toContain('72%')
    await idle.unmount()
    const busy = await $.ui.mount({ ...BAND({ isWorking: true }), surface: 'terminal' } as never)
    expect(await busy.find({ key: 'compact' })).toBeUndefined()
    expect(await busy.find({ key: 'rewrite' })).toBeUndefined()
    expect((await busy.find({ type: 'Text', text: /^ctx/ }))?.text).toBe('ctx 72%')
    // The arrow stays while Claude works, so the details can be read at any time.
    expect(await busy.find({ key: 'details' })).toBeDefined()
    await busy.unmount()
  })

  test('a cold cache says how much will be re-read; a limit near its end shows its reset', async ($, on) => {
    world(on, { recache: 146_000, five: 88, fiveResetsAt: new Date(T0 + 130 * 60_000).toISOString() })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    const cold = await ui.find({ type: 'Text', text: /froid/ })
    expect(cold?.text).toBe('froid · 146k à relire')
    expect(cold?.props.color).toBe('#38bdf8') // light blue
    // One mark between every piece of information.
    expect(await ui.findAll({ type: 'Text', text: ' ‖ ' })).toHaveLength(3)
    expect((await ui.find({ type: 'Text', text: /5 h/ }))?.text).toBe('● 5 h 88% ⟳2h10')
    await ui.unmount()
  })

  test('a warm cache is orange', async ($, on) => {
    world(on, { warmFor: 4 * 60_000 })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    const cache = await ui.find({ type: 'Text', text: /chaud/ })
    expect(cache?.text).toBe('chaud 4 min')
    expect(cache?.props.color).toBe('warning')
    await ui.unmount()
  })

  test('English and ASCII from the settings file', async ($, on) => {
    world(on, { files: { [CONFIG]: '{ "lang": "en", "icons": "ascii" }' }, warmFor: 10 * 60_000 })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect((await ui.find({ type: 'Text', text: /^Context/ }))?.text).toBe('Context ######---- 55%')
    expect((await ui.find({ type: 'Text', text: /5h/ }))?.text).toBe('[:] 5h 47%')
    expect((await ui.find({ type: 'Text', text: /warm/ }))?.text).toBe('warm 10 min')
    await ui.unmount()
  })

  test('a theme draws its own gauge in the apps, characters on the terminal; one that cannot be drawn leaves the plain level', async ($, on) => {
    const { files } = world(on, { tokens: 88_000, threshold: 160_000, files: { [CONFIG]: '{ "theme": "encens" }' } })
    await $.session.start(start as never)
    const gauge = async (surface: string) => {
      const ui = await $.ui.mount({ ...BAND(), surface } as never)
      const found = { svg: await ui.find({ type: 'Svg' }), pct: await ui.find({ type: 'Text', text: '55%' }), text: (await ui.find({ type: 'Text', text: /^Contexte/ }))?.text }
      await ui.unmount()
      return found
    }
    for (const surface of ['desktop', 'mobile']) {
      const { svg, pct } = await gauge(surface)
      expect(svg?.props).toMatchObject({ width: 112, height: 24, alt: 'Contexte 55%' })
      expect(String(svg?.props?.source).length).toBeLessThan(6000)
      expect(pct).toBeDefined()
    }
    const onTerminal = await gauge('terminal')
    expect(onTerminal.svg).toBeUndefined()
    expect(onTerminal.text).toBe('Contexte ╌╌╌╌╌●━━━━ 55%')

    const broken = { cockpit: 1, theme: 'casse', band: { full: '=', empty: '-', scene: { size: [9, 9], layers: [{ svg: '<g a="{rien}"/>' }] } }, addons: { basic: {} } }
    files['/home/me/.claude/cockpit/themes/casse.json'] = JSON.stringify(broken)
    await $.command.run({ command: 'cockpit:theme', args: 'casse' } as never)
    const plain = await gauge('desktop')
    expect(plain.svg).toBeUndefined()
    expect(plain.pct).toBeDefined()
  })

  test('/cockpit:bar goes full, reduced, hidden', async ($, on) => {
    world(on)
    await $.session.start(start as never)
    const r1 = await $.command.run({ command: 'cockpit:bar', args: '' } as never)
    expect(r1.text).toBe('Barre cockpit réduite.')
    let ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect((await ui.find({ type: 'Text', text: /^ctx/ }))?.text).toBe('ctx 55%')
    await ui.unmount()
    const r2 = await $.command.run({ command: 'cockpit:bar', args: 'hidden' } as never)
    expect(r2.text).toBe('Barre cockpit masquée.')
    ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect(await ui.find({ type: 'Text', text: /ctx|Contexte/ })).toBeUndefined()
    await ui.unmount()
    const r3 = await $.command.run({ command: 'cockpit:bar', args: 'n’importe' } as never)
    expect(r3.text).toContain('Usage')
  })
})

describe('the details behind the arrow', () => {
  for (const surface of ['terminal', 'desktop'] as const) {
    test(`on ${surface}, the arrow at the band's start shows the details above the gauges`, async ($, on) => {
      world(on)
      on('tool.call', () => ({ result: {} }) as never)
      await $.session.start({ ...start, surface } as never)
      await $.tool.call({ tool: 'Read', file_path: '/x' } as never).catch(() => undefined)
      const ui = await $.ui.mount({ ...BAND({ bodyColumns: 200 }), surface } as never)
      expect(await ui.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
      expect((await ui.find({ key: 'details' }))?.props?.label).toBe('Détails')
      expect((await ui.find({ type: 'Text', text: '▾' }))?.props?.size).toBe('caption')
      await ui.press({ key: 'details' })
      // One Text per piece, in order, with the same mark between them.
      const piece = async (re: RegExp) => (await ui.find({ type: 'Text', text: re }))?.text ?? ''
      expect(await piece(/Opus/)).toBe('✦ Opus 5.5')
      expect(await piece(/\$3\.47/)).toBe('~$3.47')
      expect(await piece(/1h23/)).toBe('◷ 1h23')
      expect(await piece(/code\/app/)).toBe('▸ …/code/app')
      const order = (await ui.findAll({ type: 'Text' })).map(x => x.text)
      const at = (re: RegExp) => order.findIndex(x => re.test(x ?? ''))
      expect(at(/plug\./)).toBeGreaterThanOrEqual(0)
      expect(at(/plug\./)).toBeLessThan(at(/\$3\.47/))
      expect(at(/\$3\.47/)).toBeLessThan(at(/erreur/))
      expect(await ui.find({ key: 'seg-tools' })).toBeDefined() // opens plugins and connectors
      expect(await ui.find({ key: 'seg-errors' })).toBeDefined()
      expect((await ui.find({ key: 'details' }))?.props?.label).toBe('Masquer les détails')
      expect(await ui.find({ type: 'Text', text: '▴' })).toBeDefined()
      await ui.press({ key: 'details' })
      expect(await ui.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
      await ui.unmount()
    })
  }

  test('plugins and connectors: counted in the details, listed in their window with a switch each', async ($, on) => {
    const { clock } = world(on)
    on('tool.list', () => ({ value: [
      { name: 'Read', description: '', mcp: false },
      { name: 'mcp__claude_ai_Gmail__send', description: '', mcp: true },
      { name: 'mcp__claude_ai_Gmail__search', description: '', mcp: true },
    ] }) as never)
    on('command.list', () => ({ value: [
      { name: 'cockpit:doctor', description: '', source: 'plugin', plugin: 'cockpit', isFullscreen: false },
      { name: 'engineering:debug', description: '', source: 'plugin', plugin: 'engineering', isFullscreen: false },
      { name: 'cc-plugin-privacy:check', description: '', source: 'plugin', plugin: 'cc-plugin-privacy', isFullscreen: false },
    ] }) as never)
    const opened: string[] = []
    on('ui.open', (_, e) => {
      opened.push(String((e as { id?: string }).id))
      return { value: { isPlaced: true } } as never
    })
    on('ui.close', () => ({ value: undefined }) as never)
    on('tool.call', () => ({ result: {} }) as never)
    await $.session.start({ ...start, surface: 'desktop' } as never)
    await $.tool.call({ tool: 'mcp__claude_ai_Gmail__send', to: 'x' } as never).catch(() => undefined)
    await clock.settle()
    const ui = await $.ui.mount({ ...BAND({ bodyColumns: 200 }), surface: 'desktop' } as never)
    await ui.press({ key: 'details' })
    expect((await ui.find({ type: 'Text', text: /plug\./ }))?.text).toBe('⚒ 2 plug. · 1 con.')
    await ui.press({ key: 'seg-tools' })
    await clock.settle()
    expect(opened).toContain('cockpit-extensions')
    const pane = await $.ui.mount({
      plugin: 'cockpit',
      surface: 'desktop',
      component: 'Pane',
      requestId: 'cockpit-extensions',
      props: { title: 'cockpit', isFocused: true, bodyColumns: 100 },
    } as never)
    expect(await pane.find({ type: 'Text', text: 'Gmail' })).toBeDefined()
    expect((await pane.find({ type: 'Text', text: /1 appel · 2 outils/ }))?.text).toBe('   1 appel · 2 outils')
    expect(await pane.find({ key: 'con-btn-claude_ai_Gmail' })).toBeDefined()
    expect(await pane.find({ key: 'plug-btn-engineering' })).toBeDefined()
    // Claude Code's own bundled plugins are left out.
    expect(await pane.find({ key: 'plug-btn-cc-plugin-privacy' })).toBeUndefined()
    // cockpit cannot switch itself off from its own window.
    expect(await pane.find({ key: 'plug-btn-cockpit' })).toBeUndefined()
    await pane.unmount()
    await ui.unmount()
  })

  test('pressing the errors opens a small window that lists only the failed tool calls', async ($, on) => {
    world(on)
    let calls = 0
    on('tool.call', () => (++calls === 2 ? { result: {}, isError: true } : { result: {} }) as never)
    const opened: string[] = []
    on('ui.open', (_, e) => {
      opened.push(String((e as { id?: string }).id))
      return { value: { isPlaced: true } } as never
    })
    on('ui.close', () => ({ value: undefined }) as never)
    await $.session.start({ ...start, surface: 'desktop' } as never)
    await $.tool.call({ tool: 'Read', file_path: '/x/a.ts' } as never).catch(() => undefined)
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never).catch(() => undefined)
    const ui = await $.ui.mount({ ...BAND({ bodyColumns: 200 }), surface: 'desktop' } as never)
    await ui.press({ key: 'details' })
    await ui.press({ key: 'seg-errors' })
    expect(opened).toContain('cockpit-tools')
    const pane = await $.ui.mount({
      plugin: 'cockpit',
      surface: 'desktop',
      component: 'Pane',
      requestId: 'cockpit-tools',
      props: { title: 'cockpit', isFocused: true, bodyColumns: 100 },
    } as never)
    expect(await pane.find({ type: 'Text', text: 'Bash' })).toBeDefined()
    expect(await pane.find({ type: 'Text', text: /npm test/ })).toBeDefined()
    expect(await pane.find({ type: 'Text', text: 'Read' })).toBeUndefined()
    expect(await pane.find({ key: 'close' })).toBeDefined()
    await pane.unmount()
    await ui.unmount()
  })

  test('the status line and the hint line under the prompt stay the engine\'s', async ($, on) => {
    world(on)
    await $.session.start(start as never)
    const status = await $.ui.mount({ ...STATUS(), surface: 'terminal' } as never)
    expect(await status.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
    expect(await status.keepsBeneath()).toBe(true)
    await status.unmount()
    const hint = await $.ui.mount({ ...HINT(), surface: 'desktop' } as never)
    expect(await hint.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
    await hint.unmount()
  })

  test('bottom.mode "off" removes the arrow', async ($, on) => {
    world(on, { files: { [CONFIG]: JSON.stringify({ bottom: { mode: 'off' } }) } } as never)
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND({ bodyColumns: 200 }), surface: 'desktop' } as never)
    expect(await ui.find({ key: 'details' })).toBeUndefined()
    await ui.unmount()
  })
})

describe('the band in less room, and the Rewrite button', () => {
  test('a band that would not fit on one line draws reduced', async ($, on) => {
    world(on, { tokens: 88_000, threshold: 160_000 })
    await $.session.start(start as never)
    const wide = await $.ui.mount({ ...BAND({ bodyColumns: 150 }), surface: 'terminal' } as never)
    expect((await wide.find({ type: 'Text', text: /^Contexte/ }))?.text).toBe('Contexte █████▌░░░░ 55%')
    await wide.unmount()
    const narrow = await $.ui.mount({ ...BAND({ bodyColumns: 80 }), surface: 'terminal' } as never)
    expect((await narrow.find({ type: 'Text', text: /^ctx/ }))?.text).toBe('ctx 55%')
    await narrow.unmount()
    // In the apps the band wraps by itself: it stays full whatever bodyColumns says.
    const app = await $.ui.mount({ ...BAND({ bodyColumns: 40 }), surface: 'desktop' } as never)
    expect(await app.find({ type: 'Text', text: /^ctx/ })).toBeUndefined()
    expect(await app.find({ key: 'rewrite' })).toBeDefined()
    await app.unmount()
  })

  test('Rewrite puts the rewritten prompt in the box and shows the draft as a note Claude does not read', async ($, on) => {
    world(on)
    const session = mock.session(on)
    let box = 'ajoute un bouton theme'
    on('prompt.read', () => ({ value: { text: box, cursor: box.length } }) as never)
    on('prompt.fill', (_, e) => {
      box = e.text
      return { isFilled: true } as never
    })
    on('model.complete', () => ({ value: { isAnswered: true, text: 'Ajoute un bouton qui fait défiler les thèmes de cockpit.' } }) as never)
    on('ui.toast', () => ({ value: undefined }) as never)
    await $.session.start(start as never)

    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    await ui.press({ key: 'rewrite' })
    expect(box).toBe('Ajoute un bouton qui fait défiler les thèmes de cockpit.')
    const note = session.appended().find(r => r.message.type === 'system')
    expect(JSON.stringify(note?.message)).toContain('ajoute un bouton theme')
    expect(await ui.find({ key: 'draft' })).toBeDefined()
    await ui.unmount()
  })
})
