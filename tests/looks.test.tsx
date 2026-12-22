import { describe, expect, test } from 'claude-code/testing'

import { horizonSvg, lookArgs, LOOKS, sceneSvg } from '../hooks/lib/looks'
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
        // Bayer's lies along the band, its moon kept in view at the right.
        expect(svg).toMatch(name === 'bayer' ? /preserveAspectRatio="xMaxYMid slice"/ : /preserveAspectRatio="xMidYMid slice"/)
      }
      const args = lookArgs(name)
      expect(args.length).toBe(3) // with sound and style, with style, bare
      expect(args[2]?.backdrop).toEqual(name === 'bayer' ? { color: '#000000' } : { scene: name, glass: expect.anything() })
    }
    expect(sceneSvg('nope', DATA)).toBeUndefined()
  })

  test('the scenes follow the figures: the radar ring, the sun, the board', async () => {
    const ring = (ctx: number) => /stroke-dasharray="([\d.]+) 100"/.exec(sceneSvg('phosphore', { ...DATA, ctx }) ?? '')?.[1]
    expect(ring(32)).toBe('32')
    expect(ring(80)).toBe('80')
    const sunY = (ctx: number) => Number(/<circle cx="236" cy="([\d.]+)"/.exec(sceneSvg('crepuscule', { ...DATA, ctx }) ?? '')?.[1])
    expect(sunY(90)).toBeGreaterThan(sunY(10)) // it sets as the context fills
    // The thermal scene heats with the context, moves with its clock, and a fresh failure flares.
    expect(sceneSvg('thermique', { ...DATA, ctx: 90 })).not.toBe(sceneSvg('thermique', { ...DATA, ctx: 10 }))
    expect(sceneSvg('thermique', { ...DATA, t: 3 })).not.toBe(sceneSvg('thermique', { ...DATA, t: 4 }))
    expect(sceneSvg('thermique', { ...DATA, t: 3 })).toBe(sceneSvg('thermique', { ...DATA, t: 3, tools: 99 }))
    expect(sceneSvg('thermique', DATA)).not.toBe(sceneSvg('thermique', { ...DATA, errAge: undefined }))
    // The board says whether Claude works.
    expect(sceneSvg('panneau', { ...DATA, isWorking: true })).not.toBe(sceneSvg('panneau', DATA))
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

  test('Bayer: plain black behind, its moon and sea in the conversation, over the band and at each answer’s end', async ($, on) => {
    const sets: { backdrop?: unknown; style?: unknown }[] = []
    on('theme.set', (_, e) => {
      sets.push(e as never)
      return { value: { isDrawn: true, requestId: 'theme' } } as never
    })
    const placed: string[] = []
    on('ui.place', (_, e) => {
      placed.push((e as { id: string }).id)
      return { value: { isPlaced: true, requestId: 'r' } } as never
    })
    let surfaces = ['terminal']
    on('session.surfaces', () => ({ value: surfaces }) as never)
    on('turn.start', (_, e) => ({ turnId: e.turnId }))
    on('turn.complete', () => ({ text: 'ok' }))
    const { clock } = world(on, { tokens: 88_000, threshold: 160_000, files: { [CONFIG]: '{ "theme": "bayer" }' } })
    await $.session.start(start as never)
    expect(sets.map(x => x.backdrop)).toEqual([{ color: '#000000' }])

    // The scene sits over the figures in the apps, moves with the clock, and never shows in the terminal.
    const ui = await $.ui.mount({ ...BAND(), surface: 'desktop' } as never)
    const picture = async () => String((await ui.find({ type: 'Svg' }))?.props?.source ?? '')
    const first = await picture()
    expect(first).toMatch(/^<svg/)
    expect(await ui.find({ type: 'Text', text: 'Contexte' })).toBeDefined()
    await clock.advance(1000)
    await clock.settle()
    expect(await picture()).not.toBe(first)
    await ui.unmount()
    const term = await $.ui.mount({ ...BAND(), surface: 'terminal' } as never)
    expect(await term.find({ type: 'Svg' })).toBeUndefined()
    await term.unmount()

    // Each answer closes on a horizon with the context's figure; an aborted one, or a terminal alone, gets none.
    const turn = async (over: object = {}) => {
      await $.turn.complete({ turnId: 't', answer: 'ok', durationMs: 10, isAborted: false, ...over } as never)
      await clock.settle()
    }
    await turn()
    expect(placed).toEqual([])
    surfaces = ['desktop']
    await turn({ isAborted: true })
    await turn({ agentId: 'a1' })
    expect(placed).toEqual([])
    await turn()
    expect(placed.length).toBe(1)
    expect(placed[0]).toMatch(/^horizon-55-[0-9a-z]+$/)
    const ROW = (id: string, plugin = 'cockpit') => ({ plugin: 'cockpit', component: 'Placed', requestId: 'r', surface: 'desktop', props: { id, plugin } }) as never
    const row = await $.ui.mount(ROW(placed[0] ?? ''))
    expect((await row.find({ type: 'Svg' }))?.props?.source).toBe(horizonSvg(55))
    await row.unmount()

    // Another theme: no scene over the band, and the rows already placed draw nothing.
    await $.command.run({ command: 'cockpit:theme', args: 'nord' } as never)
    const plain = await $.ui.mount({ ...BAND(), surface: 'desktop' } as never)
    expect(await plain.find({ type: 'Svg' })).toBeUndefined()
    await plain.unmount()
    const gone = await $.ui.mount(ROW(placed[0] ?? ''))
    expect(await gone.find({ type: 'Svg' })).toBeUndefined()
    await gone.unmount()
    await turn()
    expect(placed.length).toBe(1)
  })

  test('Bayer’s moon waxes with the context, its waves rear up with the letters, its bubble keeps within what a style takes', async () => {
    const at = (over: Partial<SceneData>) => sceneSvg('bayer', { ...DATA, t: 5, energy: 0, ...over }) ?? ''
    /** The inked pixels between two columns and two rows. */
    const ink = (svg: string, x0: number, x1: number, y0: number, y1: number) => {
      let n = 0
      let x = 0
      let y = 0
      for (const [, move, a, b, h] of svg.matchAll(/([Mm])([\d.]+) ([\d.]+)h(\d+)/g)) {
        if (move === 'M') [x, y] = [Number(a), Math.floor(Number(b))]
        else x += Number(a)
        for (let i = 0; i < Number(h); i++, x++) if (x >= x0 && x < x1 && y >= y0 && y < y1) n++
      }
      return n
    }
    const moon = [0, 25, 50, 75, 100].map(ctx => ink(at({ ctx }), 725, 772, 3, 36))
    expect(moon).toEqual([...moon].sort((a, b) => a - b))
    expect(moon[4]).toBeGreaterThan((moon[0] ?? 0) * 4)
    const sky = (energy: number) => ink(at({ energy }), 0, 700, 0, 30)
    expect(sky(0)).toBeLessThan(90) // stars alone
    expect(sky(1)).toBeGreaterThan(sky(0) * 5)
    expect(horizonSvg(12)).not.toBe(horizonSvg(80))

    const rule = LOOKS.bayer?.style.UserMessage as { fill?: { vector?: { viewBox: number[]; slice: number[]; paths: { d: string }[] } } }
    const v = rule.fill?.vector
    expect(v?.slice.every(n => n <= 48)).toBe(true)
    expect(v?.viewBox.every(n => n <= 256)).toBe(true)
    for (const path of v?.paths ?? []) expect(path.d.length).toBeLessThan(16_384)
    expect(JSON.stringify(LOOKS.bayer?.style).length).toBeLessThan(65_536)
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

  test('/cockpit:theme thermique asks in the conversation which of three variants to keep', async ($, on) => {
    const scenes: string[] = []
    on('theme.set', (_, e) => {
      scenes.push((e as { backdrop: { scene: string } }).backdrop.scene)
      return { value: { isDrawn: true, requestId: 'backdrop' } } as never
    })
    type Asked = { question: string; options: { label: string }[] }
    const asked: Asked[] = []
    const over: (string | undefined)[] = [] // what stood behind each question
    let answer: string | null = 'Bandes'
    on('tool.call', { tool: 'AskUserQuestion' }, (_, e) => {
      const q = (e as unknown as { questions: Asked[] }).questions[0] as Asked
      asked.push(q)
      over.push(scenes[scenes.length - 1])
      return (answer === null ? { deny: 'dismissed' } : { result: { questions: [q], answers: { [q.question]: answer } } }) as never
    })
    const opened: unknown[] = []
    on('ui.open', (_, e) => {
      opened.push(e)
      return { value: { isPlaced: true } } as never
    })
    const { files } = world(on)
    await $.session.start(start as never)
    const run = async (args: string) => JSON.stringify(await $.command.run({ command: 'cockpit:theme', args } as never))

    expect(await run('thermique')).toMatch(/Variante Bandes gardée/)
    expect(asked[0]?.options.map(o => o.label)).toEqual(['Fondu', 'Bandes', 'Organic'])
    expect(over[0]).toBe('thermique') // the theme is on before the question
    expect(scenes[scenes.length - 1]).toBe('thermique-bandes')
    expect(files[CONFIG]).toMatch(/"variant": "bandes"/)
    expect(opened).toEqual([]) // no side pane

    // Left without an answer: nothing changes, and the direct way is named.
    answer = null
    expect(await run('thermique')).toMatch(/Variante inchangée : Bandes/)
    expect(files[CONFIG]).toMatch(/"variant": "bandes"/)
    // Typed under “Other”.
    answer = 'plutôt organic'
    expect(await run('thermique')).toMatch(/Variante Organic gardée/)

    // Named outright, or another theme: no question.
    const before = asked.length
    expect(await run('thermique fondu')).toMatch(/Variante Fondu gardée/)
    expect(scenes[scenes.length - 1]).toBe('thermique')
    expect(await run('thermique vagues')).toMatch(/inconnue/)
    expect(await run('panneau')).not.toMatch(/Variante/)
    expect(asked.length).toBe(before)
  })

  test('the question about the variants is drawn with descriptions and pictures, any other as it was asked', async ($, on) => {
    on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }) as never)
    type Q = { question: string; options: { label: string; description?: string; preview?: string }[] }
    const drawn: Q[] = []
    on('ui.render', { component: 'AskUserQuestion' }, (_, e, next) => {
      drawn.push((e.props.questions as Q[])[0] as Q)
      return next(e)
    })
    world(on, { files: { [CONFIG]: '{ "theme": "thermique", "variant": "bandes" }' } })
    await $.session.start(start as never)
    const draw = async (question: string, labels: string[]) => {
      const questions = [{ question, header: 'x', multiSelect: false, options: labels.map(label => ({ label, description: '' })) }]
      const ui = await $.ui.mount({ plugin: 'cockpit', component: 'AskUserQuestion', requestId: 'q', surface: 'desktop', props: { tool: 'AskUserQuestion', questions } } as never)
      await ui.unmount()
      return drawn[drawn.length - 1]
    }
    const q = await draw('Quel fond veux-tu pour Thermique ?', ['Fondu', 'Bandes', 'Organic'])
    expect(q?.options.map(o => o.description)).toEqual(['flouté derrière le texte', 'la chaleur monte avec le contexte (actuel)', 'tout le fond, assombri'])
    for (const o of q?.options ?? []) expect(new Set((o.preview ?? '').split('\n').map(l => l.length)).size).toBe(1)
    const other = await draw('Et ceci ?', ['Fondu', 'Autre'])
    expect(other?.options.every(o => o.preview === undefined && o.description === '')).toBe(true)
  })

  test('every scene moves with time alone, no animation of its own, and swells with energy within the size an app takes', async () => {
    for (const scene of [...NAMES, 'thermique-bandes', 'thermique-organic']) {
      const at = (t: number, energy: number) => sceneSvg(scene, { ...DATA, errAge: undefined, ctx: 64, t, energy }) ?? ''
      expect(at(3, 0)).not.toBe(at(4, 0))
      expect(at(3, 1)).not.toBe(at(3, 0))
      expect(at(3, 1)).not.toBe(at(3.4, 1))
      expect(at(3, 1)).not.toMatch(/animation|@keyframes|<animate|NaN|undefined/)
      for (const t of [3, 5.5, 9]) expect(at(t, 1).length).toBeLessThan(55_000)
    }
  })

  test('letters make the background leap, typed by the person or sent by Claude; preparing only stirs it', async ($, on) => {
    on('theme.set', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }) as never)
    on('prompt.edit', (_, e) => ({ text: e.text + e.inputText, cursor: 0 }))
    on('prompt.autocomplete', () => ({ suggestions: [] }))
    on('turn.start', (_, e) => ({ turnId: e.turnId }))
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    const pieces = [{ kind: 'thinking', index: 0, text: 'hm' }, { kind: 'text', index: 1, text: 'Bon' }, { kind: 'text', index: 1, text: 'jour' }]
    let only = pieces.length
    on('turn.step', async function* () {
      for (const p of pieces.slice(0, only)) yield p as never
      return { turnId: 't', index: 0, answer: 'Bonjour', toolUses: [], stopReason: 'end_turn', usage: null } as never
    })
    const { clock } = world(on, { warmFor: 40 * 60_000, files: { [CONFIG]: '{ "theme": "crepuscule" }' } })
    await $.session.start(start as never)
    const ui = await $.ui.mount({ plugin: 'cockpit', component: 'Backdrop', requestId: 'backdrop', surface: 'desktop', props: { scene: 'crepuscule', plugin: 'cockpit', glass: false } } as never)
    const wait = async (ms: number) => {
      await clock.advance(ms)
      await clock.settle()
    }
    // The tallest bar of the meter on the horizon: what the energy lifts.
    const tallest = async () => Math.max(0, ...[...String((await ui.find({ type: 'Svg' }))?.props?.source).matchAll(/M[\d.]+ 130v-([\d.]+)/g)].map(m => Number(m[1])))
    const calm = async () => {
      await wait(8000)
      expect(await tallest()).toBe(0)
    }
    const prompt = $.prompt as unknown as Record<'edit' | 'autocomplete', (e: unknown) => Promise<unknown>>
    const edit = (inputText: string) => prompt.edit({ origin: { kind: 'composer' }, text: 'a', cursor: 1, start: 1, end: 1, inputText })
    await calm()

    // A move of the caret is nothing; a letter leaps within half a second, then falls back.
    await edit('')
    await wait(500)
    expect(await tallest()).toBe(0)
    await edit('b')
    await wait(500)
    expect(await tallest()).toBeGreaterThan(40)
    await calm()

    // An app that reports its box by its autocomplete alone.
    await prompt.autocomplete({ text: 'salut', cursor: 5, token: 'salut', start: 0 })
    await wait(500)
    expect(await tallest()).toBeGreaterThan(40)
    await calm()

    // A message the person sends leaps too; a command does not.
    await $.prompt.submit({ text: '/x', origin: { kind: 'composer' }, command: { name: 'x', args: '' } } as never)
    await wait(500)
    expect(await tallest()).toBe(0)
    expect(await $.prompt.submit({ text: 'Bonjour', origin: { kind: 'sdk' } } as never)).toEqual({ text: 'Bonjour' })
    await wait(1250)
    expect(await tallest()).toBeGreaterThan(40)
    await calm()

    // Claude prepares: a stir. Its text comes: a leap, and the answer goes through untouched.
    const step = async () => {
      const got: unknown[] = []
      const stream = ($ as unknown as { turn: { step: (e: unknown) => AsyncGenerator<unknown, unknown> } }).turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 })
      let r = await stream.next()
      while (!r.done) {
        got.push(r.value)
        r = await stream.next()
      }
      return { got, result: r.value }
    }
    await $.turn.start({ turnId: 't', prompt: 'x' } as never)
    only = 1
    await step()
    await wait(3000)
    const stir = await tallest()
    expect(stir).toBeGreaterThan(0)
    expect(stir).toBeLessThan(25)
    only = pieces.length
    const sent = await step()
    expect(sent.got).toEqual(pieces)
    expect(sent.result).toMatchObject({ turnId: 't', index: 0, answer: 'Bonjour' })
    await wait(500)
    expect(await tallest()).toBeGreaterThan(40)
    await ui.unmount()
  })

  test('the three variants draw three scenes, each under the size an app takes', async () => {
    const at = (scene: string, ctx: number) => sceneSvg(scene, { ...DATA, errAge: undefined, ctx, t: 3 }) ?? ''
    for (const ctx of [0, 39, 100]) {
      const all = ['thermique', 'thermique-bandes', 'thermique-organic'].map(n => at(n, ctx))
      expect(new Set(all).size).toBe(3)
      for (const svg of all) expect(svg.length).toBeLessThan(55_000)
    }
    expect(at('thermique-bandes', 10)).toMatch(/xMidYMax slice/)
    // The bands: a third of the screen or so at rest, and up to its top when letters come.
    const highest = (ctx: number, energy: number) => Math.min(...[3, 5, 8].flatMap(t => [...(sceneSvg('thermique-bandes', { ...DATA, errAge: undefined, ctx, t, energy })?.split('</defs>')[1] ?? '').matchAll(/M\d+ (\d+)\.5h/g)].map(m => Number(m[1])))) / 70
    expect(highest(0, 0)).toBeGreaterThan(0.65)
    expect(highest(64, 0)).toBeGreaterThan(0.55)
    expect(highest(64, 0)).toBeLessThan(0.7)
    expect(highest(64, 1)).toBeLessThan(0.05)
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
