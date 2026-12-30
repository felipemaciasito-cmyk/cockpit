// A theme pack's drawing: a size and layers, each a piece of SVG whose numbers are formulas over
// cockpit's figures, or a field of dithered pixels. Pure: text in, text out.

import { closure, declare, formula, held, parse, parseHead, scopeOf, writeField } from './formula'
import type { Closure, Field, Fns, Node, PointSet, Scope, Vars } from './formula'

/** What a scene shows, read from cockpit's figures at each redraw. */
export type SceneData = {
  ctx: number // 0 to 100, against the auto-compaction threshold
  five?: number
  seven?: number
  cacheMin: number // minutes left warm; 0 when cold
  isWorking: boolean
  tools: number
  errors: number
  pulses: number[] // ages in ms of the last tool calls, newest first
  errAge?: number // ms since the last failed tool call
  t?: number // seconds of the scenes' own clock: cockpit redraws them frame by frame
  energy?: number // 0 at rest, a little while Claude prepares, 1 while letters come, the person's or Claude's
  eased?: number // the context as shown, gliding to its new value; `ctx` when there is no clock
  rises?: number[] // seconds since it passed each of its last whole percents, newest first
}

/**
 * What a formula may read, whatever the layer; `call(i)` is the age of the i-th last tool call, in
 * ms, and `rise(i)` the seconds since the eased context passed its i-th last whole percent.
 */
const FIGURES = ['t', 'energy', 'ctx', 'five', 'seven', 'cache', 'working', 'tools', 'errors', 'err', 'calls', 'w', 'h', 'eased'] as const
const figures = (d: SceneData, w: number, h: number): number[] => [
  d.t ?? 7,
  d.energy ?? 0,
  Math.max(0, Math.min(100, d.ctx)),
  d.five ?? -1,
  d.seven ?? -1,
  d.cacheMin,
  d.isWorking ? 1 : 0,
  d.tools,
  d.errors,
  d.errAge ?? -1,
  d.pulses.length,
  w,
  h,
  Math.max(0, Math.min(100, d.eased ?? d.ctx)),
]

/** Draws a field, by its place among its scene's, with these values and points. */
export type Runs = (field: number, values: Vars, points: readonly number[][]) => Int32Array
export type Scene = {
  width: number
  height: number
  fields: Field[]
  draw: (d: SceneData, runs: Runs) => string
}

const MAX_CELLS = 60_000
const MAX_REPEAT = 1500
const MAX_POINTS = 64
/** The ages of the last tool calls, while a picture is drawn: what `call(i)` reads. */
let ages: number[] = []
/** What `rise(i)` reads, likewise; one that never happened is long past. */
let rises: number[] = []
const LONG_PAST = 99

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string')
const r1 = (v: number) => Math.round(v * 10) / 10

/** An ordered dither as an SVG pattern: `level` cells of 16 in `ink`, over `bg` or nothing. */
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export function dither(id: string, ink: string, level: number, bg?: string, px = 1): string {
  let d = ''
  B4.forEach((v, i) => {
    if (v < level) d += `M${(i & 3) * px} ${(i >> 2) * px}h${px}v${px}h-${px}z`
  })
  const s = 4 * px
  return `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse">${bg ? `<rect width="${s}" height="${s}" fill="${bg}"/>` : ''}<path d="${d}" fill="${ink}"/></pattern>`
}

// 3×5 pixel letters: rows top to bottom, three cells each.
const FONT: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011',
  H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101',
  N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110',
  T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
  '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110',
  '%': '101001010100101', '.': '000000000000010', ':': '000010000010000', '·': '000000010000000', ' ': '000000000000000', '-': '000000111000000', '/': '001001010100100',
}
const textWidth = (s: string) => s.length * 4 - 1

/** The cells a text lights, in columns and rows of its own pixels (4 columns a letter). */
function textCells(text: string): [number, number][] {
  const out: [number, number][] = []
  ;[...text.toUpperCase()].forEach((ch, i) => {
    const g = held(FONT, ch) ?? ''
    for (let k = 0; k < 15; k++) if (g[k] === '1') out.push([i * 4 + (k % 3), Math.floor(k / 3)])
  })
  return out
}

/** Reads `label{formula}label`: numbers are rounded to a tenth, texts stand as they are. */
function template(src: unknown, scope: Scope): (v: Vars) => string {
  if (typeof src !== 'string') throw new Error('texte attendu')
  const bad = /<\s*(script|image|foreignObject|style|iframe|a)\b|<!|\bon\w+\s*=|href/i.exec(src)
  if (bad) throw new Error(`« ${bad[0]} » n’est pas permis dans un dessin`)
  const parts: (string | Closure)[] = src.split(/\{([^{}]*)\}/).map((s, i) => (i % 2 ? closure(parse(s), scope) : s))
  return v => {
    let out = ''
    for (const p of parts) {
      const x = typeof p === 'string' ? p : p(v)
      out += typeof x === 'number' ? r1(x) : x
    }
    return out
  }
}

/**
 * Compiles a pack's scene. Throws at the first thing wrong, saying where: a pack that came from
 * someone else is checked whole before anything of it shows.
 */
export function compileScene(raw: unknown, place: string): Scene {
  const at = <T>(where: string, make: () => T): T => {
    try {
      return make()
    } catch (err) {
      const said = (err as Error).message
      throw new Error(said.startsWith(place) ? said : `${place}${where} : ${said}`)
    }
  }
  if (!isObj(raw)) throw new Error(`${place} : objet attendu`)
  const [width, height] = at('.size', () => {
    const s = raw.size
    if (!Array.isArray(s) || s.length !== 2 || !s.every(n => typeof n === 'number' && n >= 1 && n <= 2000)) throw new Error('[largeur, hauteur] attendu, 2000 au plus')
    return s as [number, number]
  })
  const align = typeof raw.align === 'string' && /^x(Min|Mid|Max)Y(Min|Mid|Max)$/.test(raw.align) ? raw.align : 'xMidYMid'

  const fns: Fns = {}
  for (const [head, body] of Object.entries(isObj(raw.fn) ? raw.fn : {}))
    at(`.fn.${head}`, () => {
      if (typeof body !== 'string') throw new Error('formule attendue')
      const { name, params } = parseHead(head)
      fns[name] = { params, body: parse(body) }
    })
  const base = scopeOf(FIGURES, fns, { call: i => ages[i] ?? -1, rise: i => rises[i] ?? LONG_PAST })
  const lets = Object.entries(isObj(raw.let) ? raw.let : {}).map(([name, src]) => at(`.let.${name}`, () => {
    const f = formula(src, base)
    return { to: declare(base, name), f }
  }))
  // A field reads the figures and the scene's own values; what closures keep for themselves stays out.
  const shared = [...base.names.keys()]
  const slots = [...base.names.values()]
  const fork = (...names: string[]): Scope => {
    const s: Scope = { ...base, names: new Map(base.names) }
    names.forEach(n => declare(s, n))
    return s
  }

  // Glowing points: a list of { x, y, r, a }, or one of these with a `count`, `i` telling them apart.
  const sets = Object.entries(isObj(raw.points) ? raw.points : {}).map(([name, p]) => at(`.points.${name}`, () => {
    const scope = fork('i')
    const items = Array.isArray(p) ? p : [p]
    if (items.length > MAX_POINTS || !items.every(isObj)) throw new Error(`{ x, y, r, a } attendus, ${MAX_POINTS} au plus`)
    const each = (items as Obj[]).map(o => ['x', 'y', 'r', 'a'].map(k => at(`.points.${name}.${k}`, () => formula(o[k] ?? 1, scope))))
    const count = Array.isArray(p) ? undefined : formula((p as Obj).count ?? 1, scope)
    return { name, slot: scope.names.get('i') as number, count, each }
  }))
  const pointSets: PointSet[] = sets.map(s => ({ name: s.name, max: MAX_POINTS }))

  let defs = ''
  for (const [id, p] of Object.entries(isObj(raw.dithers) ? raw.dithers : {}))
    at(`.dithers.${id}`, () => {
      if (!isObj(p) || typeof p.ink !== 'string' || typeof p.level !== 'number') throw new Error('{ "ink": couleur, "level": 0 à 16 } attendu')
      defs += dither(id, p.ink, p.level, typeof p.bg === 'string' ? p.bg : undefined, typeof p.px === 'number' ? p.px : 1)
    })
  const ownDefs = raw.defs === undefined ? () => '' : at('.defs', () => template(raw.defs, base))

  type Paint = (v: Vars, points: readonly number[][], out: { defs: string; body: string }, runs: Runs) => void
  const fields: Field[] = []
  if (!Array.isArray(raw.layers)) throw new Error(`${place}.layers : liste de calques attendue`)
  const layers: Paint[] = raw.layers.map((l: unknown, k) => at(`.layers[${k}]`, (): Paint => {
    if (!isObj(l)) throw new Error('objet attendu')

    if (l.shade !== undefined) {
      const { cols, rows } = l as { cols?: number; rows?: number }
      if (!cols || !rows || !Number.isInteger(cols) || !Number.isInteger(rows) || cols * rows > MAX_CELLS) throw new Error(`cols et rows entiers attendus, ${MAX_CELLS} cases au plus`)
      const own = Object.entries(isObj(l.let) ? l.let : {}).map(([name, src]) => ({ name, tree: at(`.layers[${k}].let.${name}`, (): Node => parse(String(src))) }))
      const ink = typeof l.ink === 'string' ? l.ink : undefined
      const colors = isStrings(l.colors) ? l.colors : []
      if (!ink && colors.length < 2) throw new Error('il faut « ink » (une couleur) ou « colors » (au moins deux)')
      const steps = typeof l.steps === 'number' ? l.steps : 4
      const field = fields.push(writeField({ cols, rows, vars: shared, lets: own, fns, points: pointSets, shade: parse(String(l.shade)), levels: ink ? 'ink' : (colors.length - 1) * steps })) - 1
      const px = typeof l.cell === 'number' ? l.cell : 1
      return (v, points, out, runs) => {
        const found = runs(field, slots.map(s => v[s]), points)
        if (ink) {
          // One ink: each row's runs follow one another, written from where the last one ended.
          let d = ''
          let row = -1
          let pen = 0
          for (let i = 0; i < found.length; i += 4) {
            const [from, y, n] = [found[i + 1] as number, found[i + 2] as number, found[i + 3] as number]
            d += y === row ? `m${from - pen} 0h${n}` : `M${from} ${y}.5h${n}`
            row = y
            pen = from + n
          }
          out.body += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="1"/>`
          return
        }
        const byLevel: string[] = []
        for (let i = 0; i < found.length; i += 4) {
          const level = found[i] as number
          byLevel[level] = `${byLevel[level] ?? ''}M${found[i + 1]} ${found[i + 2]}.5h${found[i + 3]}`
        }
        out.body += `<rect width="${cols}" height="${rows}" fill="${colors[0]}"/>`
        byLevel.forEach((d, level) => {
          const i = Math.floor(level / steps)
          const lo = colors[i] ?? '#000000'
          const between = level % steps
          if (between) out.defs += dither(`f${field}_${level}`, colors[i + 1] ?? lo, (between * 8) / steps, lo, px)
          out.body += `<path d="${d}" stroke="${between ? `url(#f${field}_${level})` : lo}" stroke-width="1.05"/>`
        })
      }
    }

    if (isObj(l.gradient)) {
      const g = l.gradient
      const colors = isStrings(g.colors) ? g.colors : []
      if (colors.length < 2) throw new Error('gradient.colors : au moins deux couleurs')
      const [x, y, w, h] = ['x', 'y', 'w', 'h'].map(n => at(`.layers[${k}].gradient.${n}`, () => formula(g[n], base))) as [Closure, Closure, Closure, Closure]
      // From one color to the next through three dithers, each band as tall.
      return (v, _, out) => {
        const bands = (colors.length - 1) * 4 + 1
        const [left, wide, tall] = [r1(Number(x(v))), r1(Number(w(v))), Number(h(v)) / bands]
        for (let i = 0; i < bands; i++) {
          const c = colors[i >> 2] ?? ''
          const id = `g${k}_${i}`
          if (i & 3) out.defs += dither(id, colors[(i >> 2) + 1] ?? c, (i & 3) * 4, c)
          out.body += `<rect x="${left}" y="${r1(Number(y(v)) + i * tall)}" width="${wide}" height="${r1(tall + 0.5)}" fill="${i & 3 ? `url(#${id})` : c}"/>`
        }
      }
    }

    // A piece of SVG, once or `repeat` times (`i` counts); a `path` or a `line` gathers the turns in one.
    const scope = fork('i')
    const slot = scope.names.get('i') as number
    const count = l.repeat === undefined ? undefined : formula(l.repeat, scope)
    const own = Object.entries(isObj(l.let) ? l.let : {}).map(([name, src]) => at(`.layers[${k}].let.${name}`, () => {
      const f = formula(src, scope)
      return { to: declare(scope, name), f }
    }))
    const when = l.if === undefined ? undefined : formula(l.if, scope)
    const gather = l.path !== undefined ? template(l.path, scope) : l.line !== undefined ? template(l.line, scope) : undefined
    const words = l.text !== undefined ? template(l.text, scope) : undefined
    const number = (name: string, or: number) => (l[name] === undefined ? () => or : at(`.layers[${k}].${name}`, () => formula(l[name], scope)))
    const [x, y, px, scroll, show] = [number('x', 0), number('y', 0), number('px', 1), number('scroll', 0), number('show', 1e6)]
    const led = typeof l.led === 'number' ? l.led : 0
    const pathAt = declare(scope, 'path')
    const svg = template(l.svg, scope)

    /** A text's cells as a path: squares of `px`, or that many lamps a side on a board of `led` units. */
    const letters = (v: Vars): string => {
      const once = words?.(v) ?? ''
      // A line that scrolls comes round again behind itself.
      const s = l.scroll === undefined ? once : once + once
      const size = px(v)
      const skip = Math.floor(scroll(v)) % Math.max(1, once.length * 4)
      const left = x(v) - (l.right === true ? textWidth(s) * size : 0) - skip * size
      const upper = y(v)
      const last = skip + show(v)
      let d = ''
      for (const [c, r] of textCells(s)) {
        if (c < skip || c >= last) continue
        if (!led) d += `M${r1(left + c * size)} ${r1(upper + r * size)}h${size}v${size}h-${size}z`
        else for (let j = 0; j < size * size; j++) d += `M${(left + c * size + (j % size)) * led + led / 2} ${(upper + r * size + Math.floor(j / size)) * led + led / 2}h0`
      }
      return d
    }
    return (v, _, out) => {
      const turns = count ? Math.max(0, Math.min(MAX_REPEAT, Math.round(count(v)))) : 1
      let d = ''
      for (let i = 0; i < turns; i++) {
        v[slot] = i
        for (const o of own) v[o.to] = o.f(v)
        if (when && !when(v)) continue
        if (gather) d += l.line !== undefined ? `${d ? 'L' : 'M'}${gather(v)}` : gather(v)
        else {
          if (words) v[pathAt] = letters(v)
          out.body += svg(v)
        }
      }
      if (gather && d) {
        v[pathAt] = d
        out.body += svg(v)
      }
    }
  }))

  const crisp = raw.smooth === true ? '' : ' shape-rendering="crispEdges"'
  return {
    width,
    height,
    fields,
    draw: (d, runs) => {
      ages = d.pulses
      rises = d.rises ?? []
      const v: Vars = figures(d, width, height)
      for (const l of lets) v[l.to] = l.f(v)
      const points = sets.map(s => {
        const flat: number[] = []
        v[s.slot] = 0
        const n = s.count ? Math.min(MAX_POINTS, Math.round(s.count(v))) : s.each.length
        for (let i = 0; i < n; i++) {
          v[s.slot] = i
          for (const f of (s.count ? s.each[0] : s.each[i]) ?? []) flat.push(f(v))
        }
        return flat
      })
      const out = { defs: defs + ownDefs(v), body: '' }
      for (const paint of layers) paint(v, points, out, runs)
      return `<svg xmlns="http://www.w3.org/2000/svg"${raw.sized === true ? ` width="${width}" height="${height}"` : ''} viewBox="0 0 ${width} ${height}" preserveAspectRatio="${align} slice"${crisp}><defs>${out.defs}</defs>${out.body}</svg>`
    },
  }
}
