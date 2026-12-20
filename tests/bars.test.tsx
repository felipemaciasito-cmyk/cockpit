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
        expect((await ui.find({ type: 'Text', text: /cache/ }))?.text).toBe('cache chaud 41 min')
      } else {
        // One line in the apps: the limits and the cache share one Text, cut at its end if need be.
        expect((await ui.find({ type: 'Text', text: /^55%/ }))?.text).toBe('55%')
        expect(await ui.find({ type: 'Text', text: '█' })).toBeUndefined()
        const line = await ui.find({ type: 'Text', text: /5 h/ })
        expect(line?.text).toBe('◑ 5 h 47%  ◔ 7 j 34%  cache chaud 41 min')
        expect(line?.props?.wrap).toBe('truncate-end')
      }
      expect(await ui.find({ key: 'rewrite' })).toBeDefined()
      expect(await ui.find({ key: 'compact' })).toBeUndefined()
      await ui.unmount()
    }
  })

  test('Compacter appears at 70 %, hides while Claude works, the band shrinks then', async ($, on) => {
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
    await busy.unmount()
  })

  test('a cold cache says how much will be re-read; a limit near its end shows its reset', async ($, on) => {
    world(on, { recache: 146_000, five: 88, fiveResetsAt: new Date(T0 + 130 * 60_000).toISOString() })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect((await ui.find({ type: 'Text', text: /cache/ }))?.text).toBe('cache froid · 146k à relire')
    expect((await ui.find({ type: 'Text', text: /5 h/ }))?.text).toBe('● 5 h 88% ⟳2h10')
    await ui.unmount()
  })

  test('the last five minutes of cache turn orange', async ($, on) => {
    world(on, { warmFor: 4 * 60_000 })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    const cache = await ui.find({ type: 'Text', text: /cache/ })
    expect(cache?.text).toBe('cache chaud 4 min')
    expect(cache?.props.color).toBe('warning')
    await ui.unmount()
  })

  test('English and ASCII from the settings file', async ($, on) => {
    world(on, { files: { [CONFIG]: '{ "lang": "en", "icons": "ascii" }' }, warmFor: 10 * 60_000 })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect((await ui.find({ type: 'Text', text: /^Context/ }))?.text).toBe('Context ######---- 55%')
    expect((await ui.find({ type: 'Text', text: /5h/ }))?.text).toBe('[:] 5h 47%')
    expect((await ui.find({ type: 'Text', text: /cache/ }))?.text).toBe('cache warm 10 min')
    await ui.unmount()
  })

  test('/cockpit:toggle goes full, reduced, hidden', async ($, on) => {
    world(on)
    await $.session.start(start as never)
    const r1 = await $.command.run({ command: 'cockpit:toggle', args: '' } as never)
    expect(r1.text).toBe('Barre cockpit réduite.')
    let ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect((await ui.find({ type: 'Text', text: /^ctx/ }))?.text).toBe('ctx 55%')
    await ui.unmount()
    const r2 = await $.command.run({ command: 'cockpit:toggle', args: 'masquée' } as never)
    expect(r2.text).toBe('Barre cockpit masquée.')
    ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect(await ui.find({ type: 'Text', text: /ctx|Contexte/ })).toBeUndefined()
    await ui.unmount()
    const r3 = await $.command.run({ command: 'cockpit:toggle', args: 'n’importe' } as never)
    expect(r3.text).toContain('Usage')
  })
})

describe('the line under the prompt', () => {
  test('model, cost, duration, git, tools, folder', async ($, on) => {
    world(on)
    on('tool.call', () => ({ result: {} }) as never)
    await $.session.start(start as never)
    await $.tool.call({ tool: 'Read', file_path: '/x' } as never).catch(() => undefined)
    const ui = await $.ui.mount({ ...STATUS(), surface: 'terminal' } as never)
    const line = (await ui.find({ type: 'Text', text: /Opus/ }))?.text ?? ''
    expect(line).toContain('✦ Opus 5.5')
    expect(line).toContain('~$3.47')
    expect(line).toContain('◷ 1h23')
    expect(line).toContain('⎇ feat/auth ↑2 ✚1 ?1')
    expect(line).toContain('⚒ 1 outil')
    expect(line).toContain('▸ …/code/app')
    expect(await ui.keepsBeneath()).toBe(true)
    await ui.unmount()
  })

  test('in the apps, which draw no status line, a Détails button in the band shows the details above it', async ($, on) => {
    world(on)
    await $.session.start({ ...start, surface: 'desktop' } as never)
    const app = await $.ui.mount({ ...BAND(), surface: 'desktop' } as never)
    expect(await app.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
    expect((await app.find({ key: 'details' }))?.props?.label).toBe('Détails')
    expect((await app.find({ type: 'Text', text: '▾' }))?.props?.size).toBe('caption')
    await app.press({ key: 'details' })
    const line = (await app.find({ type: 'Text', text: /Opus/ }))?.text ?? ''
    expect(line).toContain('✦ Opus 5.5')
    expect(line).toContain('~$3.47')
    expect(line).toContain('▸ …/code/app')
    expect((await app.find({ key: 'details' }))?.props?.label).toBe('Masquer les détails')
    expect(await app.find({ type: 'Text', text: '▴' })).toBeDefined()
    await app.press({ key: 'details' })
    expect(await app.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
    await app.unmount()
    // The hint line under the prompt stays the engine's, and the terminal keeps its status line, with no button.
    const hint = await $.ui.mount({ ...HINT(), surface: 'desktop' } as never)
    expect(await hint.find({ type: 'Text', text: /Opus/ })).toBeUndefined()
    await hint.unmount()
    const term = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect(await term.find({ key: 'details' })).toBeUndefined()
    await term.unmount()
  })

  test('a narrow row drops the least useful segments first', async ($, on) => {
    world(on)
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...STATUS(40), surface: 'terminal' } as never)
    const line = (await ui.find({ type: 'Text', text: /Opus/ }))?.text ?? ''
    expect(line).toContain('Opus 5.5')
    expect(line).toContain('~$3.47')
    expect(line).not.toContain('~/code/app')
    expect(line.length).toBeLessThanOrEqual(40)
    expect(await ui.keepsBeneath()).toBe(true)
    await ui.unmount()
  })

  test('bottom.mode "below" keeps the statusLine command’s line above ours', async ($, on) => {
    world(on, { files: { [CONFIG]: '{ "bottom": { "mode": "below" } }' } })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ ...STATUS(140, 'their line'), surface: 'terminal' } as never)
    const tree = JSON.stringify(await ui.drawn())
    expect(tree).toContain('Opus 5.5')
    expect(await ui.keepsBeneath()).toBe(true)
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
    const app = await $.ui.mount({ ...BAND({ bodyColumns: 60 }), surface: 'desktop' } as never)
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
