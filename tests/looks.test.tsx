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

  test('outside the desktop app, Thermique moves frame by frame on its own clock, and rests when nothing happens', async ($, on) => {
    on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }) as never)
    const { clock } = world(on, { tokens: 88_000, threshold: 160_000, files: { [CONFIG]: '{ "theme": "thermique" }' } })
    await $.session.start({ ...start, surface: 'mobile' } as never)
    const BD = (surface: string) => ({ plugin: 'cockpit', component: 'Backdrop', requestId: 'backdrop', surface, props: { scene: 'thermique', plugin: 'cockpit', glass: false } }) as never
    const ui = await $.ui.mount(BD('mobile'))
    const first = String((await ui.find({ type: 'Svg' }))?.props?.source)
    await clock.advance(3000)
    await clock.settle()
    const later = String((await ui.find({ type: 'Svg' }))?.props?.source)
    expect(later).not.toBe(first)
    await ui.unmount()
    // Eleven minutes with nothing happening: the frames stop.
    await clock.advance(11 * 60_000)
    await clock.settle()
    const rest = await $.ui.mount(BD('mobile'))
    const resting = String((await rest.find({ type: 'Svg' }))?.props?.source)
    await clock.advance(3000)
    await clock.settle()
    expect(String((await rest.find({ type: 'Svg' }))?.props?.source)).toBe(resting)
    await rest.unmount()
    // The desktop app plays the shader over a still picture instead.
    const desk = await $.ui.mount(BD('desktop'))
    expect(await desk.find({ type: 'Shader' })).toBeDefined()
    await desk.unmount()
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
