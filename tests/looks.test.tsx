import { describe, expect, test } from 'claude-code/testing'

import { lookArgs, LOOKS, sceneSvg } from '../hooks/lib/looks'
import type { SceneData } from '../hooks/lib/looks'
import { BAND, CONFIG, world } from './helpers'

const start = { cwd: '/home/me/code/app', surface: 'desktop', isInteractive: true } as const
const DATA: SceneData = { ctx: 32, five: 22, seven: 58, cacheMin: 41, isWorking: false, tools: 14, errors: 2, pulses: [500, 9000], errAge: 800 }
const NAMES = ['phosphore', 'bayer', 'crepuscule', 'thermique', 'panneau']

describe('the living themes', () => {
  test('each look has a scene the app can take: vector only, well under the size the desktop app redraws', async () => {
    expect(Object.keys(LOOKS).sort()).toEqual([...NAMES].sort())
    for (const name of NAMES) {
      for (const ctx of [0, 55, 100]) {
        const svg = sceneSvg(name, { ...DATA, ctx, isWorking: ctx === 55 }) ?? ''
        expect(svg.startsWith('<svg')).toBe(true)
        expect(svg.length).toBeLessThan(55_000)
        expect(svg).not.toMatch(/<image|<script|<!\[CDATA|<text|<!--/)
        expect(svg).toMatch(/preserveAspectRatio="xMidYMid slice"/)
      }
      const args = lookArgs(name)
      expect(args.length).toBe(3) // with sound and style, with style, bare
      expect(args[2]?.backdrop).toEqual({ scene: name, glass: expect.anything() })
    }
    expect(sceneSvg('nope', DATA)).toBeUndefined()
  })

  test('the scenes follow the figures: the radar ring, the sun, the board', async () => {
    const ring = (ctx: number) => /stroke-dasharray="([\d.]+) 100"/.exec(sceneSvg('phosphore', { ...DATA, ctx }) ?? '')?.[1]
    expect(ring(32)).toBe('32')
    expect(ring(80)).toBe('80')
    const sunY = (ctx: number) => Number(/<circle cx="236" cy="([\d.]+)"/.exec(sceneSvg('crepuscule', { ...DATA, ctx }) ?? '')?.[1])
    expect(sunY(90)).toBeGreaterThan(sunY(10)) // it sets as the context fills
    // The radar sweeps faster while Claude works.
    expect(sceneSvg('phosphore', { ...DATA, isWorking: true })).toMatch(/animation:sw 2\.5s/)
    // The thermal scene heats with the context, moves with its clock, and a fresh failure flares.
    expect(sceneSvg('thermique', { ...DATA, ctx: 90 })).not.toBe(sceneSvg('thermique', { ...DATA, ctx: 10 }))
    expect(sceneSvg('thermique', { ...DATA, t: 3 })).not.toBe(sceneSvg('thermique', { ...DATA, t: 4 }))
    expect(sceneSvg('thermique', { ...DATA, t: 3 })).toBe(sceneSvg('thermique', { ...DATA, t: 3, tools: 99 }))
    expect(sceneSvg('thermique', DATA)).not.toBe(sceneSvg('thermique', { ...DATA, errAge: undefined }))
    // The board says whether Claude works.
    expect(sceneSvg('panneau', { ...DATA, isWorking: true })).toMatch(/class="bk"/)
  })

  test('choosing a living theme sets its look, draws its scene, restyles the band; leaving it clears the look', async ($, on) => {
    const sets: { backdrop?: unknown; sound?: unknown }[] = []
    let clears = 0
    on('theme.set', (_, e) => {
      sets.push(e as never)
      return { value: { isDrawn: true, requestId: 'backdrop' } } as never
    })
    on('theme.clear', () => {
      clears++
      return { value: { isDrawn: false, reason: 'cleared' } } as never
    })
    const { files } = world(on, { tokens: 88_000, threshold: 160_000, files: { [CONFIG]: '{ "theme": "phosphore" }' } })
    await $.session.start(start as never)
    expect(sets.length).toBe(1)
    expect((sets[0]?.backdrop as { scene: string }).scene).toBe('phosphore')
    expect(sets[0]?.sound).toBeDefined()

    // The scene, on the desktop app.
    const bd = await $.ui.mount({ plugin: 'cockpit', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'phosphore', plugin: 'cockpit', glass: false } } as never)
    const scene = await bd.find({ type: 'Svg' })
    expect(String(scene?.props?.source)).toMatch(/pathLength="100" stroke-dasharray="55 100"/)
    await bd.unmount()

    // The band in the terminal: the theme's cells and marks.
    const ui = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect((await ui.find({ type: 'Text', text: /^Contexte/ }))?.text).toBe('Contexte ▮▮▮▮▮▮▯▯▯▯ 55%')
    expect(await ui.find({ type: 'Text', text: ' ┊ ' })).toBeDefined()
    await ui.unmount()

    // Back to a theme with no look: cockpit clears the one it set, once.
    const r = await $.command.run({ command: 'cockpit:theme', args: 'nord' } as never)
    expect(JSON.stringify(r)).toMatch(/nord/)
    expect(files[CONFIG]).toMatch(/"theme": "nord"/)
    expect(clears).toBe(1)
  })

  test('Thermique moves frame by frame on the surface a browser gives (desktop) and on phones, and rests when nothing happens', async ($, on) => {
    on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }) as never)
    const { clock } = world(on, { tokens: 88_000, threshold: 160_000, files: { [CONFIG]: '{ "theme": "thermique" }' } })
    await $.session.start(start as never)
    const BD = (surface: string) => ({ plugin: 'cockpit', component: 'Backdrop', requestId: 'backdrop', surface, props: { scene: 'thermique', plugin: 'cockpit', glass: false } }) as never
    const ticks = async (ms: number) => {
      await clock.advance(ms)
      await clock.settle()
    }
    for (const surface of ['desktop', 'mobile']) {
      const ui = await $.ui.mount(BD(surface))
      const picture = async () => String((await ui.find({ type: 'Svg' }))?.props?.source)
      const first = await picture()
      await ticks(1000)
      const second = await picture()
      expect(first).toMatch(/^<svg/)
      expect(second).not.toBe(first)
      await ticks(1000)
      expect(await picture()).not.toBe(second)
      await ui.unmount()
    }
    // Eleven minutes with nothing happening: the frames stop. Choosing the theme again wakes them.
    await ticks(11 * 60_000)
    const rest = await $.ui.mount(BD('desktop'))
    const picture = async () => String((await rest.find({ type: 'Svg' }))?.props?.source)
    const resting = await picture()
    await ticks(3000)
    expect(await picture()).toBe(resting)
    await $.command.run({ command: 'cockpit:theme', args: 'thermique' } as never)
    await ticks(1000)
    expect(await picture()).not.toBe(resting)
    await rest.unmount()
  })

  test('a new cloud session takes its theme from COCKPIT_THEME; a theme chosen in the session wins', async ($, on) => {
    const scenes: string[] = []
    on('theme.set', (_, e) => {
      scenes.push((e as { backdrop: { scene: string } }).backdrop.scene)
      return { value: { isDrawn: true, requestId: 'backdrop' } } as never
    })
    const { files } = world(on, { env: { COCKPIT_THEME: 'thermique' } })
    await $.session.start(start as never)
    expect(scenes).toEqual(['thermique'])
    await $.command.run({ command: 'cockpit:theme', args: 'panneau' } as never)
    expect(files[CONFIG]).toMatch(/"theme": "panneau"/)
    expect(scenes).toEqual(['thermique', 'panneau'])
  })

  test('the theme list and the answer say which themes bring a background', async ($, on) => {
    on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }) as never)
    world(on)
    await $.session.start(start as never)
    const list = JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: '' } as never))
    expect(list.indexOf('Barre et fond')).toBeLessThan(list.indexOf('thermique'))
    expect(list.indexOf('thermique')).toBeLessThan(list.indexOf('Barre seule'))
    expect(list.indexOf('Barre seule')).toBeLessThan(list.indexOf('aurora'))
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'aurora' } as never))).toMatch(/barre seule, sans fond/)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'thermique' } as never))).toMatch(/barre et fond/)
  })

  test('/cockpit:theme thermique offers three variants: the arrows show one, Enter keeps it, Escape goes back', async ($, on) => {
    const sets: { scene: string; glass: { blur: number; opacity: number } }[] = []
    const toasts: string[] = []
    const opened: Record<string, unknown>[] = []
    on('theme.set', (_, e) => {
      sets.push((e as { backdrop: never }).backdrop)
      return { value: { isDrawn: true, requestId: 'backdrop' } } as never
    })
    // The pane stays open until something closes it: Escape here, or cockpit's own close.
    let close = () => {}
    on('ui.open', async (_, e) => {
      opened.push(e as never)
      await new Promise<void>(done => (close = done))
      return { value: { isPlaced: true, origin: { kind: 'person' } } } as never
    })
    on('ui.close', () => {
      close()
      return { value: undefined } as never
    })
    on('ui.focus', { plugin: '*' }, () => ({ value: {} }) as never)
    on('ui.toast', (_, e) => {
      toasts.push(JSON.stringify(e))
      return { value: undefined } as never
    })
    const { clock, files } = world(on)
    await $.session.start(start as never)
    const shown = () => sets[sets.length - 1]?.scene
    const run = (args: string) => $.command.run({ command: 'cockpit:theme', args } as never)
    const arrowTo = async (element: string) => {
      await $.ui.focus({ component: 'Pane', requestId: 'cockpit-variant', plugin: 'cockpit', element, origin: { kind: 'person' } } as never)
      await clock.settle()
    }
    expect(JSON.stringify(await run('thermique'))).toMatch(/Choisis une variante/)
    expect(opened[0]).toMatchObject({ id: 'cockpit-variant', focus: true, closeOnEscape: true })
    expect(shown()).toBe('thermique')
    const pane = await $.ui.mount({ plugin: 'cockpit', component: 'Pane', requestId: 'cockpit-variant', surface: 'desktop', props: { title: 'x', isFocused: true, bodyColumns: 80, placement: 'inline', scroll: { offset: 0, bodyRows: 9 }, view: {} } } as never)
    const label = async (key: string) => (await pane.find({ key }))?.props?.label
    expect([await label('fondu'), await label('bandes'), await label('organic')]).toEqual(['● Fondu', '○ Bandes', '○ Organic'])

    // Moving shows, and keeps nothing.
    await arrowTo('bandes')
    expect(shown()).toBe('thermique-bandes')
    expect(await label('bandes')).toBe('● Bandes')
    await arrowTo('organic')
    expect(shown()).toBe('thermique-organic')
    expect(sets[sets.length - 1]?.glass.blur).toBe(0)
    expect(files[CONFIG]).not.toMatch(/variant/)

    // Escape: back to the one in use, and a late move of the ring changes nothing.
    close()
    await clock.settle()
    expect(shown()).toBe('thermique')
    expect(files[CONFIG]).not.toMatch(/variant/)
    const shownSoFar = sets.length
    await arrowTo('organic')
    expect(sets.length).toBe(shownSoFar)

    // Asked twice, the second choice stands. Enter on the one shown keeps it.
    await run('thermique')
    await run('thermique')
    await clock.settle()
    await arrowTo('bandes')
    await pane.press({ key: 'bandes' } as never)
    await clock.settle()
    expect(files[CONFIG]).toMatch(/"variant": "bandes"/)
    expect(shown()).toBe('thermique-bandes')
    expect(toasts.join()).toMatch(/Variante Bandes gardée/)

    // A press on another one, with no word of the ring: shown first, kept by the next press.
    await run('thermique')
    await pane.press({ key: 'organic' } as never)
    await clock.settle()
    expect(shown()).toBe('thermique-organic')
    expect(files[CONFIG]).toMatch(/"variant": "bandes"/)
    await pane.press({ key: 'organic' } as never)
    await clock.settle()
    expect(files[CONFIG]).toMatch(/"variant": "organic"/)
    await pane.unmount()

    // Named outright, no choice is asked.
    const before = opened.length
    expect(JSON.stringify(await run('thermique fondu'))).not.toMatch(/Choisis/)
    expect(opened.length).toBe(before)
    expect(shown()).toBe('thermique')
    expect(JSON.stringify(await run('thermique vagues'))).toMatch(/inconnue/)
  })

  test('the three variants draw three scenes, each under the size an app takes', async () => {
    const at = (scene: string, ctx: number) => sceneSvg(scene, { ...DATA, errAge: undefined, ctx, t: 3 }) ?? ''
    for (const ctx of [0, 39, 100]) {
      const all = ['thermique', 'thermique-bandes', 'thermique-organic'].map(n => at(n, ctx))
      expect(new Set(all).size).toBe(3)
      for (const svg of all) expect(svg.length).toBeLessThan(55_000)
    }
    expect(at('thermique-bandes', 10)).toMatch(/xMidYMax slice/)
  })

  test('look false keeps the band theme and leaves the app as it is', async ($, on) => {
    let sets = 0
    on('theme.set', () => {
      sets++
      return { value: { isDrawn: true, requestId: 'backdrop' } } as never
    })
    world(on, { files: { [CONFIG]: '{ "theme": "panneau", "look": false }' } })
    await $.session.start(start as never)
    expect(sets).toBe(0)
  })

  test('a build that refuses sound gets the look without it', async ($, on) => {
    const sets: { sound?: unknown; style?: unknown }[] = []
    on('theme.set', (_, e) => {
      const args = e as { sound?: unknown; style?: unknown }
      if (args.sound) throw new Error('sound: unknown attribute')
      sets.push(args)
      return { value: { isDrawn: true, requestId: 'backdrop' } } as never
    })
    world(on, { files: { [CONFIG]: '{ "theme": "crepuscule" }' } })
    await $.session.start(start as never)
    expect(sets.length).toBe(1)
    expect(sets[0]?.style).toBeDefined()
  })
})
