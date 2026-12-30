import { describe, expect, test } from 'claude-code/testing'

import { closure, formula, parse, peaks, scopeOf } from '../hooks/lib/formula'
import { findAddOn, findTheme, mergePacks, packWithin, readPack, themeFrom } from '../hooks/lib/packs'
import type { Pack } from '../hooks/lib/packs'
import { compileScene } from '../hooks/lib/scene'
import type { SceneData } from '../hooks/lib/scene'
import { bytesOf, themeFilesIn } from '../hooks/lib/unzip'
import { BAND, CONFIG, KNOWN, usageOf, world } from './helpers'
import type { World } from './helpers'
import { ADO_CALME, THM_ESSAI, ZIP_ALL } from './archives'
import { ADDONS, THEMES } from './installed'

const start = { cwd: '/home/me/code/app', surface: 'desktop', isInteractive: true } as const
const DATA: SceneData = { ctx: 32, five: 22, seven: 58, cacheMin: 41, isWorking: false, tools: 14, errors: 2, pulses: [500, 9000], errAge: 800 }
const NAMES = ['phosphore', 'bayer', 'crepuscule', 'thermique', 'panneau', 'pluie', 'encens']
const THEMES_DIR = '/home/me/.claude/cockpit/themes'
const packs = Object.fromEntries(Object.entries(KNOWN).map(([name, text]) => [name, readPack(name, text).pack as Pack]))
for (const [name, text] of Object.entries(ADDONS)) {
  const pack = readPack(name, text).pack as Pack
  packs[pack.theme] = mergePacks(packs[pack.theme], pack)
}
const themes = Object.fromEntries(Object.entries(packs).map(([name, pack]) => [name, themeFrom(pack, packs).theme]))
const drawn = { value: { isDrawn: true, requestId: 'backdrop' } } as never
const BACKDROP = (scene: string, surface = 'desktop') => ({ plugin: 'cockpit', component: 'Backdrop', requestId: 'backdrop', surface, props: { scene, plugin: 'cockpit', glass: false } }) as never
/** A scene with no field of pixels, drawn outside a session. */
const plainly = (theme: string, d: SceneData) => compileScene(themes[theme]?.addons.basic?.look?.scene, theme).draw(d, () => new Int32Array())

describe('the formulas of a pack', () => {
  const value = (src: string, vars: Record<string, number> = {}) => formula(src, scopeOf(Object.keys(vars)))(Object.values(vars))
  test('arithmetic, comparisons, functions and if', () => {
    expect(value('1+2*3-4/2')).toBe(5)
    expect(value('-2^2')).toBe(-4)
    expect(value('7%4')).toBe(3)
    expect(value('if(a>2 && b!=0, max(a,b,9), 0)', { a: 3, b: 1 })).toBe(9)
    expect(value('clamp(12,0,10)+round(2.5)+fract(1.25)')).toBe(13.25)
    expect(value('peaks(0.3,t)', { t: 4 })).toBe(peaks(0.3, 4))
    const own = { twice: { params: ['v'], body: parse('v*2') }, four: { params: ['v'], body: parse('twice(twice(v))') } }
    expect(closure(parse('four(a)+a'), scopeOf(['a'], own))([3])).toBe(15)
  })

  test('nothing in a formula runs as code, and what is wrong is said', () => {
    const said = (src: string) => {
      try {
        value(src)
        return ''
      } catch (err) {
        return (err as Error).message
      }
    }
    expect(said('process(1)')).toMatch(/fonction inconnue « process »/)
    expect(said('constructor')).toMatch(/nom inconnu/)
    expect(said('constructor(1)')).toMatch(/fonction inconnue/)
    expect(said('a=1')).toMatch(/inattendu/)
    expect(said('(1+2')).toMatch(/il manque/)
    expect(said('sin(1,2)')).toMatch(/sin attend 1/)
    expect(said('('.repeat(80) + '1')).toMatch(/imbriquée/)
  })
})

describe('the theme files', () => {
  test('each one is sound: every AddOn named, colored, drawn from its own file', () => {
    expect(Object.keys(THEMES).sort()).toEqual([...NAMES].sort())
    for (const [name, pack] of Object.entries(packs)) {
      const { theme, problems } = themeFrom(pack, packs)
      expect(problems).toEqual([])
      expect(theme.addons.basic?.name).toBe(`${theme.title} basic`)
      for (const addon of Object.values(theme.addons)) {
        expect(addon.look !== undefined).toBe(NAMES.includes(name))
        expect(new Set((addon.preview ?? '').split('\n').map(l => l.length)).size).toBe(1)
        if (!addon.look) continue
        expect(addon.look.sets().length).toBe(3) // with sound and style, with style, bare
        for (const part of [addon.look.scene, addon.look.horizon]) if (part) compileScene(part, name)
      }
    }
    expect(Object.keys(themes.thermique?.addons ?? {})).toEqual(['basic', 'bandes', 'organic'])
    expect(themes.bayer?.addons.basic?.look?.sets()[2]?.backdrop).toEqual({ color: '#000000' })
  })

  test('a pack over another of the same theme joins its AddOns to it', () => {
    const more = readPack('x.json', '{ "cockpit": 1, "theme": "thermique", "colors": { "ok": "#00ff00" }, "addons": { "lave": { "description": "plus rouge" } } }').pack as Pack
    const { theme, problems } = themeFrom(mergePacks(packs.thermique, more))
    expect(problems).toEqual([])
    expect(Object.keys(theme.addons)).toEqual(['basic', 'bandes', 'organic', 'lave'])
    expect(theme.addons.lave?.colors.ok).toBe('#00ff00')
    expect(theme.addons.lave?.colors.git).toBe(themes.thermique?.addons.basic?.colors.git)
    expect(theme.addons.bandes?.look?.id).toBe('thermique-bandes')
  })

  test('a theme file from before the packs still works over its base; what is wrong is told', () => {
    const old = readPack('sunset.json', '{ "base": "sobre", "description": "coucher", "colors": { "ok": "#00ff00", "sky": "#0000ff" } }').pack as Pack
    const { theme, problems } = themeFrom(old, packs)
    expect(theme.name).toBe('sunset')
    expect(theme.addons.basic?.colors.ok).toBe('#00ff00')
    expect(theme.addons.basic?.colors.git).toBe(themes.sobre?.addons.basic?.colors.git)
    expect(problems.join()).toContain('sky')
    expect(readPack('x.json', '{}').problem).toContain('thème cockpit')
    expect(readPack('x.json', '{').problem).toContain('illisible')
    expect(readPack('x.json', '{ "cockpit": 2, "theme": "a" }').problem).toContain('format 2 inconnu')
    expect(readPack('x.json', '{ "cockpit": 1, "theme": "../a" }').problem).toContain('nom court')
  })

  test('themes and AddOns are found however they are typed', () => {
    expect(findTheme(themes, 'Thermique')).toEqual({ theme: themes.thermique })
    expect(findTheme(themes, 'thermique bandes')).toEqual({ theme: themes.thermique, addon: 'bandes' })
    expect(findTheme(themes, 'zzz')).toEqual({})
    expect(findTheme(themes, 'Crépuscule')).toEqual({ theme: themes.crepuscule })
    expect(findTheme(themes, 'constructor')).toEqual({}) // what every object has is no theme
    const thermique = themes.thermique as NonNullable<(typeof themes)[string]>
    expect(findAddOn(thermique, 'Thermique basic')?.id).toBe('basic')
    expect(findAddOn(thermique, 'plutôt organic')?.id).toBe('organic')
    expect(findAddOn(thermique, 'vagues')).toBeUndefined()
    expect(packWithin('voici : { "cockpit": 1 } merci')).toBe('{ "cockpit": 1 }')
    expect(packWithin('{ "a": 1 }')).toBeUndefined()
  })
})

describe('the living themes', () => {
  test('the scenes follow the figures: the radar ring, the sun, the board', async () => {
    const ring = (ctx: number) => /stroke-dasharray="([\d.]+) 100"/.exec(plainly('phosphore', { ...DATA, ctx }))?.[1]
    expect(ring(32)).toBe('32')
    expect(ring(80)).toBe('80')
    const sunY = (ctx: number) => Number(/<circle cx="236" cy="([\d.]+)"/.exec(plainly('crepuscule', { ...DATA, ctx }))?.[1])
    expect(sunY(90)).toBeGreaterThan(sunY(10)) // it sets as the context fills
    expect(plainly('panneau', { ...DATA, isWorking: true })).not.toBe(plainly('panneau', DATA))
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
    const r = await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never)
    expect(JSON.stringify(r)).toMatch(/Thème Sobre/)
    expect(files[CONFIG]).toMatch(/"theme": "sobre"/)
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
    // Its moon waxes with the context: what is inked between its two edges.
    const moon = async (id: string) => {
      const row = await $.ui.mount(ROW(id))
      const svg = String((await row.find({ type: 'Svg' }))?.props?.source ?? '')
      await row.unmount()
      let [n, x] = [0, 0]
      for (const [, move, a, h] of svg.matchAll(/([Mm])([\d.]+) [\d.]+h(\d+)(?!v)/g)) {
        x = move === 'M' ? Number(a) : x + Number(a)
        if (x >= 386 && x <= 414) n += Number(h)
        x += Number(h)
      }
      return n
    }
    const inks = [await moon('horizon-0-a'), await moon('horizon-30-a'), await moon(placed[0] ?? ''), await moon('horizon-80-a'), await moon('horizon-100-a')]
    expect(inks[0]).toBeGreaterThan(0)
    expect(inks).toEqual([...inks].sort((a, b) => a - b))
    expect(inks[4]).toBeGreaterThan((inks[0] ?? 0) * 4)

    // Another theme: no scene over the band, and the rows already placed draw nothing.
    await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never)
    const plain = await $.ui.mount({ ...BAND(), surface: 'desktop' } as never)
    expect(await plain.find({ type: 'Svg' })).toBeUndefined()
    await plain.unmount()
    const gone = await $.ui.mount(ROW(placed[0] ?? ''))
    expect(await gone.find({ type: 'Svg' })).toBeUndefined()
    await gone.unmount()
    await turn()
    expect(placed.length).toBe(1)
  })

  test('Thermique moves frame by frame on the surface a browser gives (desktop) and on phones, and rests when nothing happens', async ($, on) => {
    on('theme.set', () => drawn)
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

  test('COCKPIT_THEME may name an AddOn after the theme', async ($, on) => {
    const scenes: string[] = []
    on('theme.set', (_, e) => {
      scenes.push((e as { backdrop: { scene: string } }).backdrop.scene)
      return drawn
    })
    world(on, { env: { COCKPIT_THEME: 'thermique bandes' } })
    await $.session.start(start as never)
    expect(scenes).toEqual(['thermique-bandes'])
  })

  test('the theme list and the answer say which themes bring a background', async ($, on) => {
    on('theme.set', () => drawn)
    world(on)
    await $.session.start(start as never)
    const list = JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: '' } as never))
    expect(list.indexOf('Barre et fond')).toBeLessThan(list.indexOf('thermique'))
    expect(list.indexOf('thermique')).toBeLessThan(list.indexOf('Barre seule'))
    expect(list.indexOf('Barre seule')).toBeLessThan(list.indexOf('sobre'))
    expect(list).toMatch(/AddOns : Thermique basic, Bandes, Organic/)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never))).toMatch(/barre seule, sans fond/)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'thermique' } as never))).toMatch(/barre et fond/)
  })

  test('/cockpit:theme thermique asks in the conversation which of its AddOns to keep', async ($, on) => {
    const scenes: string[] = []
    on('theme.set', (_, e) => {
      scenes.push((e as { backdrop: { scene: string } }).backdrop.scene)
      return drawn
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
    const { files } = world(on)
    await $.session.start(start as never)
    const run = async (args: string, command = 'cockpit:theme') => JSON.stringify(await $.command.run({ command, args } as never))

    expect(await run('thermique')).toMatch(/AddOn Bandes gardé/)
    expect(asked[0]?.options.map(o => o.label)).toEqual(['Thermique basic', 'Bandes', 'Organic'])
    expect(over[0]).toBe('thermique') // the theme is on before the question
    expect(scenes[scenes.length - 1]).toBe('thermique-bandes')
    expect(files[CONFIG]).toMatch(/"addon": "bandes"/)

    // Left without an answer: nothing changes, and the direct way is named.
    answer = null
    expect(await run('thermique')).toMatch(/AddOn inchangé : Bandes/)
    expect(files[CONFIG]).toMatch(/"addon": "bandes"/)
    // Typed under “Other”.
    answer = 'plutôt organic'
    expect(await run('thermique')).toMatch(/AddOn Organic gardé/)

    // Named outright, or a theme with its basic alone: no question.
    const before = asked.length
    expect(await run('thermique basic')).toMatch(/AddOn Thermique basic gardé/)
    expect(scenes[scenes.length - 1]).toBe('thermique')
    expect(await run('thermique vagues')).toMatch(/introuvable/)
    expect(await run('bandes', 'cockpit:ao')).toMatch(/AddOn Bandes gardé/)
    expect(await run('basic', 'cockpit:ao')).toMatch(/AddOn Thermique basic gardé/)
    expect(asked.length).toBe(before)
    answer = 'Bandes'
    expect(await run('', 'cockpit:ao')).toMatch(/AddOn Bandes gardé/)
    expect(asked.length).toBe(before + 1)
    // Another theme starts from its own basic, and with nothing to choose, says what it has.
    expect(await run('panneau')).not.toMatch(/AddOn/)
    expect(files[CONFIG]).toMatch(/"addon": "basic"/)
    expect(await run('', 'cockpit:ao')).toMatch(/● Panneau basic/)
    expect(asked.length).toBe(before + 1)
  })

  test('the question about the AddOns is drawn with descriptions and pictures, any other as it was asked', async ($, on) => {
    on('theme.set', () => drawn)
    type Q = { question: string; options: { label: string; description?: string; preview?: string }[] }
    const seen: Q[] = []
    on('ui.render', { component: 'AskUserQuestion' }, (_, e, next) => {
      seen.push((e.props.questions as Q[])[0] as Q)
      return next(e)
    })
    world(on, { files: { [CONFIG]: '{ "theme": "thermique", "addon": "bandes" }' } })
    await $.session.start(start as never)
    const draw = async (question: string, labels: string[]) => {
      const questions = [{ question, header: 'x', multiSelect: false, options: labels.map(label => ({ label, description: '' })) }]
      const ui = await $.ui.mount({ plugin: 'cockpit', component: 'AskUserQuestion', requestId: 'q', surface: 'desktop', props: { tool: 'AskUserQuestion', questions } } as never)
      await ui.unmount()
      return seen[seen.length - 1]
    }
    const q = await draw('Quel AddOn veux-tu pour Thermique ?', ['Thermique basic', 'Bandes', 'Organic'])
    expect(q?.options.map(o => o.description)).toEqual(['flouté derrière le texte', 'la chaleur monte avec le contexte (actuel)', 'tout le fond, assombri'])
    for (const o of q?.options ?? []) expect(new Set((o.preview ?? '').split('\n').map(l => l.length)).size).toBe(1)
    const other = await draw('Et ceci ?', ['Bandes', 'Autre'])
    expect(other?.options.every(o => o.preview === undefined && o.description === '')).toBe(true)
  })

  for (const [theme, addon] of NAMES.flatMap(n => Object.keys(themes[n]?.addons ?? {}).map(a => [n, a] as const))) {
    test(`${theme} ${addon} moves with time alone, swells with letters, and stays within what an app takes`, async ($, on) => {
      on('theme.set', () => drawn)
      on('prompt.edit', (_, e) => ({ text: e.text + e.inputText, cursor: 0 }))
      const { clock } = world(on, { files: { [CONFIG]: JSON.stringify({ theme, addon }) } })
      await $.session.start(start as never)
      const ui = await $.ui.mount(theme === 'bayer' ? ({ ...BAND(), surface: 'desktop' } as never) : BACKDROP(addon === 'basic' ? theme : `${theme}-${addon}`))
      const picture = async (ms = 0) => {
        if (ms) await clock.advance(ms)
        await clock.settle()
        return String((await ui.find({ type: 'Svg' }))?.props?.source ?? '')
      }
      const calm = await picture()
      const later = await picture(1000)
      expect(calm).toMatch(/^<svg/)
      expect(later).not.toBe(calm)
      const type = $.prompt as unknown as { edit: (e: unknown) => Promise<unknown> }
      await type.edit({ origin: { kind: 'composer' }, text: 'a', cursor: 1, start: 1, end: 1, inputText: 'b' })
      const peak = await picture(500)
      for (const svg of [calm, later, peak]) {
        // Few tags, long paths: far below the 131,072 characters an app takes, even written out again.
        expect(svg.length).toBeLessThan(65_000)
        expect(svg).not.toMatch(/animation|@keyframes|<animate|NaN|undefined|<image|<script|<text|<!--/)
      }
      if (addon === 'bandes') {
        // The bands: a third of the screen or so at rest, and near its top when letters come.
        const highest = (svg: string) => Math.min(...[...(svg.split('</defs>')[1] ?? '').matchAll(/M\d+ (\d+)\.5h/g)].map(m => Number(m[1]))) / 70
        expect(calm).toMatch(/xMidYMax slice/)
        expect(highest(calm)).toBeGreaterThan(0.55)
        expect(highest(peak)).toBeLessThan(0.2)
      } else expect(peak.length).not.toBe(later.length)
      await ui.unmount()
    })
  }

  test('letters make the background leap, typed by the person or sent by Claude; preparing only stirs it', async ($, on) => {
    on('theme.set', () => drawn)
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

  test('Encens burns: the shown context glides up, dates each percent, and jumps back after a compaction', async ($, on) => {
    on('theme.set', () => drawn)
    const w: World = { tokens: 32_000, threshold: 160_000, files: { [CONFIG]: '{ "theme": "encens" }' } }
    const { clock } = world(on, w)
    on('session.measure', (_, e) => e as never)
    await $.session.start(start as never)
    const wait = async (ms: number) => {
      await clock.advance(ms)
      await clock.settle()
    }
    const measure = async (tokens: number) => {
      w.tokens = tokens
      await $.session.measure({ ...usageOf(w), changed: ['context'] } as never)
      await clock.settle()
    }
    // Where the ember is, on the gauge (9 to 95 along 112) and behind the app.
    const band = await $.ui.mount({ ...BAND(), surface: 'desktop' } as never)
    const back = await $.ui.mount(BACKDROP('encens'))
    const ember = async () => ((Number(/<circle cx="([\d.]+)"/.exec(String((await band.find({ type: 'Svg' }))?.props?.source))?.[1]) - 9) / 86) * 100
    const behind = async () => String((await back.find({ type: 'Svg' }))?.props?.source)
    await measure(32_000)
    await wait(1000)
    expect(Math.round(await ember())).toBe(20) // the first figure known shows at once
    const at20 = await behind()

    await measure(48_000) // 30 %
    await wait(1000)
    const rising = await ember()
    expect(rising).toBeGreaterThan(20.5)
    expect(rising).toBeLessThan(25)
    expect(await behind()).not.toBe(at20)
    await wait(15_000)
    expect(Math.round(await ember())).toBe(30)

    await measure(8_000) // compacted: 5 %, a new stick
    await wait(1000)
    expect(Math.round(await ember())).toBe(5)
    await band.unmount()
    await back.unmount()
  })

  test('`eased` is the context when nothing glides, and `rise` says how long ago each percent passed', () => {
    const drawn = (d: Partial<SceneData>) => compileScene({ size: [9, 9], layers: [{ svg: '<g a="{eased}" b="{rise(0)}" c="{rise(1)}"/>' }] }, 'x').draw({ ...DATA, ...d }, () => new Int32Array())
    expect(drawn({})).toContain('<g a="32" b="99" c="99"/>')
    expect(drawn({ eased: 30.5, rises: [1.5] })).toContain('<g a="30.5" b="1.5" c="99"/>')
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

describe('installed themes', () => {
  test('cockpit has none of its own; each skill with a cockpit-theme.json brings one, there at the next command and gone with it', async ($, on) => {
    on('theme.set', () => drawn)
    on('session.version', () => ({ value: { version: '2' } }) as never)
    on('session.repo', () => ({ value: null }) as never)
    on('session.surfaces', () => ({ value: ['desktop'] }) as never)
    const installed: string[] = []
    world(on, { installed })
    await $.session.start(start as never)
    const list = async () => JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: '' } as never))
    expect(await list()).toMatch(/● auto/)
    expect(await list()).toMatch(/Aucun thème installé/)
    expect(await list()).not.toMatch(/Barre et fond/)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never))).toMatch(/« sobre » introuvable.*Thm\. ….zip/)

    // Installed while the session runs: there at the next command.
    installed.push('sobre', 'crepuscule')
    expect(await list()).toMatch(/○ crepuscule /)
    expect(await list()).toMatch(/○ sobre /)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'crépuscule' } as never))).toMatch(/Thème Crépuscule appliqué/)
    installed.pop()
    expect(await list()).not.toMatch(/crepuscule/)

    // An AddOn is a skill of its own: it waits for its theme, then joins it.
    installed.push('bandes')
    expect(await list()).not.toMatch(/bandes|Bandes|thermique /)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:doctor', args: '' } as never))).toMatch(/AddOn bandes : installe d’abord son thème \(skill cockpit-theme-thermique\)/)
    installed.push('thermique')
    expect(await list()).toMatch(/AddOns : Thermique basic, Bandes/)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:theme', args: 'thermique bandes' } as never))).toMatch(/AddOn Bandes gardé/)
  })

  test('a chosen theme that is no longer installed leaves the plain one, and the diagnosis names its skill', async ($, on) => {
    let sets = 0
    on('theme.set', () => {
      sets++
      return drawn
    })
    on('session.version', () => ({ value: { version: '2' } }) as never)
    on('session.repo', () => ({ value: null }) as never)
    on('session.surfaces', () => ({ value: ['desktop'] }) as never)
    world(on, { installed: ['sobre'], files: { [CONFIG]: '{ "theme": "bayer" }' } })
    await $.session.start(start as never)
    expect(sets).toBe(0)
    expect(JSON.stringify(await $.command.run({ command: 'cockpit:doctor', args: '' } as never))).toMatch(/« bayer » n’est pas installé \(skill cockpit-theme-bayer\)/)
  })

  test('a theme and its AddOn added on the Plugins page of claude.ai, where each skill comes within a plugin', async ($, on) => {
    const at = (name: string, file: string) => `/home/me/.claude/plugins/synced/account/${name}/skills/${name}/${file}`
    world(on, {
      installed: [],
      files: {
        [at('cockpit-theme-thermique', 'cockpit-theme.json')]: THEMES.thermique ?? '',
        [at('cockpit-addon-bandes', 'cockpit-addon.json')]: ADDONS.bandes ?? '',
        [at('ponytail', 'cockpit-theme.json')]: KNOWN.sobre ?? '',
      },
    })
    await $.session.start(start)
    const { text } = (await $.command.run({ command: 'cockpit:theme', args: 'thermique bandes' } as never)) as { text: string }
    expect(text).toMatch(/thermique/i)
    expect(text).toMatch(/Bandes/)
    expect(((await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never)) as { text: string }).text).toMatch(/introuvable/)
  })

  test('the themes installed from the GitHub repository, where the install record says', async ($, on) => {
    const root = '/home/me/.claude/plugins/cache/cockpit/cockpit-5-themes/1.1.0'
    world(on, {
      installed: [],
      files: {
        '/home/me/.claude/plugins/installed_plugins.json': JSON.stringify({ version: 2, plugins: { 'cockpit-5-themes@cockpit': [{ scope: 'user', installPath: root }], 'odd@cockpit': [{ scope: 'user' }] } }),
        [`${root}/skills/cockpit-theme-thermique/cockpit-theme.json`]: THEMES.thermique ?? '',
        [`${root}/skills/cockpit-addon-bandes/cockpit-addon.json`]: ADDONS.bandes ?? '',
      },
    })
    await $.session.start(start)
    expect(((await $.command.run({ command: 'cockpit:theme', args: 'thermique bandes' } as never)) as { text: string }).text).toMatch(/Bandes/)
  })

  for (const [what, record] of [['unreadable', '{'], ['of another shape', '{ "plugins": { "a@b": {} } }']] as const) {
    test(`an install record ${what} leaves the other themes`, async ($, on) => {
      world(on, { installed: ['sobre'], files: { '/home/me/.claude/plugins/installed_plugins.json': record } })
      await $.session.start(start)
      expect(((await $.command.run({ command: 'cockpit:theme', args: 'sobre' } as never)) as { text: string }).text).not.toMatch(/introuvable/)
    })
  }
})

describe('importing a theme', () => {
  const ESSAI = JSON.stringify({
    cockpit: 1,
    theme: 'essai',
    description: 'roche et braise',
    colors: { accent: '#ff5a1f' },
    app: { roles: { accent: '#ff5a1f', danger: '#ff3d3d', success: '#8fd16f', warning: '#ffb84d', pro: '#d08bff' }, grays: ['#0a0503', '#120906', '#1a0e09', '#22130d', '#ffe9dc', '#dcbca9', '#b0907e'] },
    addons: {
      basic: { scene: { size: [80, 50], points: { fire: [{ x: '40+5*sin(t)', y: 30, r: 12, a: 1 }] }, layers: [{ cols: 80, rows: 50, shade: 'glow(fire,x,y)*(0.5+ctx/200)', colors: ['#0a0503', '#ff5a1f', '#ffe9dc'] }] } },
      braise: { scene: { size: [80, 50], layers: [{ svg: '<rect width="{ctx}" height="50" fill="#ff5a1f"/>' }] } },
    },
  })
  type Body = Extract<Parameters<typeof test>[1], (...a: never[]) => unknown>
  const session = async ($: Parameters<Body>[0], on: Parameters<Body>[1], files: Record<string, string> = {}) => {
    const scenes: string[] = []
    on('theme.set', (_, e) => {
      scenes.push(String((e as { backdrop?: { scene?: string } }).backdrop?.scene))
      return drawn
    })
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    const w = world(on, { files })
    await $.session.start(start as never)
    const run = async (args: string) => JSON.stringify(await $.command.run({ command: 'cockpit:theme', args } as never))
    const bring = async (args = '') => JSON.stringify(await $.command.run({ command: 'cockpit:import', args } as never))
    const send = async (text: string) => JSON.stringify(await $.prompt.submit({ text, origin: { kind: 'sdk' } } as never))
    return { ...w, scenes, run, bring, send }
  }

  test('pasted after the command: checked, kept, put on and drawn', async ($, on) => {
    const { files, scenes, run, bring } = await session($, on)
    expect(await bring(ESSAI)).toMatch(/Thème Essai importé\. AddOns : Essai basic, Braise\. Essai basic est appliqué/)
    expect(files[`${THEMES_DIR}/essai.json`]).toBe(ESSAI)
    expect(files[CONFIG]).toMatch(/"theme": "essai"/)
    expect(scenes).toEqual(['essai'])
    const ui = await $.ui.mount(BACKDROP('essai'))
    expect(String((await ui.find({ type: 'Svg' }))?.props?.source)).toMatch(/url\(#f0_\d\)/)
    await ui.unmount()
    expect(await run('essai braise')).toMatch(/AddOn Braise gardé/)
    expect(scenes[1]).toBe('essai-braise')
  })

  test('by its path, by the file the last message named, or by the newest one joined', async ($, on) => {
    const { bring, send } = await session($, on, { '/tmp/x/Essai v2.json': ESSAI, '/home/me/.claude/uploads/s1/ab-essai.json': ESSAI, '/home/me/.claude/uploads/s1/zz.json': '{ "a": 1 }' })
    expect(await bring()).toMatch(/Thème Essai importé/) // the newest .json there is no pack: passed over
    expect(await bring('/nulle/part.json')).toMatch(/introuvable/)
    await send('regarde ce fichier @"/tmp/x/Essai v2.json"')
    expect(await bring()).toMatch(/Thème Essai mis à jour/)
  })

  test('an app that writes the file before the command is understood; a sentence about the command is not one', async ($, on) => {
    const { files, send } = await session($, on, { '/up/essai.json': ESSAI })
    expect(await send('comment marche /cockpit:import ?')).toMatch(/comment marche/)
    expect(await send('@"/up/essai.json" que penses-tu de /cockpit:import ?')).toMatch(/que penses-tu/)
    expect(files[`${THEMES_DIR}/essai.json`]).toBeUndefined()
    expect(await send('@"/up/essai.json" /cockpit:import')).toMatch(/"drop":"Thème Essai importé/)
    expect(files[`${THEMES_DIR}/essai.json`]).toBe(ESSAI)
  })

  test('for a theme already installed: its AddOns join, the first one it brings is put on', async ($, on) => {
    const { files, run, bring } = await session($, on)
    const more = JSON.stringify({ cockpit: 1, theme: 'thermique', addons: { calme: { name: 'Calme', scene: { size: [10, 10], layers: [{ svg: '<rect width="{t}" height="4"/>' }] } } } })
    expect(await bring(more)).toMatch(/AddOn Calme ajouté au thème Thermique\. AddOns : Thermique basic, Bandes, Organic, Calme\. Calme est appliqué/)
    expect(files[CONFIG]).toMatch(/"addon": "calme"/)
    expect(await run('')).toMatch(/Organic, Calme ●/)
  })

  test('a pack with something wrong is refused whole, with where and why, and nothing changes', async ($, on) => {
    const { files, scenes, bring } = await session($, on)
    const wrong = (scene: object, more: object = {}) => bring(JSON.stringify({ ...JSON.parse(ESSAI), ...more, addons: { basic: { scene } } }))
    const layer = (l: object) => ({ size: [80, 50], layers: [l] })
    expect(await wrong(layer({ svg: '<rect width="{largeur}"/>' }))).toMatch(/essai\.addons\.basic\.scene\.layers\[0\] : nom inconnu « largeur »/)
    expect(await wrong(layer({ svg: '<script>alert(1)</script>' }))).toMatch(/n’est pas permis/)
    expect(await wrong(layer({ svg: '<rect onclick="x()"/>' }))).toMatch(/n’est pas permis/)
    expect(await wrong(layer({ svg: '<rect width="{1/0}"/>' }))).toMatch(/ne donne pas de nombre/)
    expect(await wrong(layer({ cols: 900, rows: 900, shade: '1', ink: '#fff' }))).toMatch(/60000 cases au plus/)
    expect(await wrong(layer({ cols: 80, rows: 50, shade: 'glow(rien,x,y)', ink: '#fff' }))).toMatch(/ensemble de points/)
    expect(await wrong(layer({ cols: 80, rows: 50, shade: 'f(x)', ink: '#fff' }))).toMatch(/fonction inconnue « f »/)
    expect(await wrong({ ...layer({ cols: 80, rows: 50, shade: 'f(x)', ink: '#fff' }), fn: { 'f(v)': 'f(v)' } })).toMatch(/s’appelle elle-même/)
    expect(await wrong(layer({ svg: '<g/>' }), { app: { grays: [] } })).toMatch(/grays/)
    expect(await wrong(layer({ svg: '<g/>' }), { band: { full: '=', empty: '-', scene: 'x' } })).toMatch(/essai\.addons\.basic\.band\.scene : objet attendu/)
    expect(await wrong(layer({ svg: '<g/>' }), { band: { full: '=', empty: '-', scene: layer({ svg: '<rect width="{largeur}"/>' }) } })).toMatch(/essai\.addons\.basic\.band\.scene\.layers\[0\] : nom inconnu/)
    expect(await bring('{ "cockpit": 1, }')).toMatch(/illisible/)
    expect(await bring()).toMatch(/Aucun thème trouvé/)
    expect(Object.keys(files)).toEqual([])
    expect(scenes).toEqual([])
  })

  test('a .skill, a theme then its AddOn: each keeps its own file, and the AddOn joins a theme only imported', async ($, on) => {
    const { files, run, bring } = await session($, on, { '/up/Thm. Essai.skill': THM_ESSAI, '/up/AdO. Calme.skill': ADO_CALME })
    expect(await bring('/up/AdO. Calme.skill')).toMatch(/Import refusé.*AddOn calme : installe ou importe d’abord son thème, essai/)
    expect(await bring('"/up/Thm. Essai.skill"')).toMatch(/Thème Essai importé\. AddOns : Essai basic\./)
    expect(await bring('/up/AdO. Calme.skill')).toMatch(/AddOn Calme ajouté au thème Essai\. AddOns : Essai basic, Calme\. Calme est appliqué/)
    expect(Object.keys(files).filter(f => f.startsWith(THEMES_DIR)).sort()).toEqual([`${THEMES_DIR}/essai.calme.json`, `${THEMES_DIR}/essai.json`])
    expect(await run('')).toMatch(/AddOns : Essai basic, Calme ●/)
  })

  test('a ZIP of skills: all at once, the themes before their AddOns whatever their order, and the theme on is kept', async ($, on) => {
    const { files, run, bring } = await session($, on, { [CONFIG]: '{ "theme": "sobre" }', '/home/me/.claude/uploads/s1/cockpit.zip': ZIP_ALL })
    expect(await bring()).toMatch(/2 thèmes importés : Essai, Autre\.\\n1 AddOn : Calme\./)
    expect(files[CONFIG]).toMatch(/"theme": "sobre"/)
    expect(await run('essai calme')).toMatch(/AddOn Calme gardé/)
  })

  test('an archive is read as it is, within limits; a broken one is refused', async ($, on) => {
    expect(themeFilesIn(bytesOf(THM_ESSAI), 'Thm. Essai.skill').map(f => f.from)).toEqual(['Thm. Essai.skill', 'Thm. Essai.skill'])
    expect(JSON.parse(themeFilesIn(bytesOf(ADO_CALME), 'x')[0]?.text ?? '')).toMatchObject({ theme: 'essai', addons: { calme: { name: 'Calme', description: 'la même chose, en doux' } } })
    expect(themeFilesIn(bytesOf(ZIP_ALL), 'x').map(f => f.from)).toEqual(['AdO. Calme.skill', 'AdO. Calme.skill', 'Thm. Essai.skill', 'Thm. Essai.skill', 'Thm. Autre.skill'])
    const { files, bring } = await session($, on, { '/up/faux.zip': btoa('ceci n’est pas une archive'.replace('’', "'")), '/up/coupe.skill': THM_ESSAI.slice(0, 400) })
    expect(await bring('/up/faux.zip')).toMatch(/ce n’est pas une archive ZIP/)
    expect(await bring('/up/coupe.skill')).toMatch(/Import refusé/)
    expect(Object.keys(files).some(f => f.startsWith(THEMES_DIR))).toBe(false)
  })
})
