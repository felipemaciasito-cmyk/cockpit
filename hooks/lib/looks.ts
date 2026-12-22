// The looks of the five living themes: the app's colors, a moving scene behind
// the conversation (in it for Bayer) that follows cockpit's figures, the messages' style and a
// few sounds. Pure: the scenes are SVG text built from the figures given.

import type { ThemeMessageRule, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'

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
}

type LookDef = {
  label: string
  alt: string
  roles: Record<'accent' | 'danger' | 'success' | 'warning' | 'pro', string>
  grays: [string, string, string, string, string, string, string] // surface-0..3, text primary, secondary, muted
  style: ThemeStyle
  sound: ThemeSound
  scene: (d: SceneData, variant: Variant) => string
  /** One flat color behind the app: the scene is then drawn in the conversation, over cockpit's band. */
  ground?: string
}

/** How Thermique's scene meets the conversation; the other scenes have the first alone. */
export const VARIANTS = ['fondu', 'bandes', 'organic'] as const
export type Variant = (typeof VARIANTS)[number]
export const isVariant = (v: unknown): v is Variant => (VARIANTS as readonly unknown[]).includes(v)

/** Each variant in a few characters, for the question that offers them: the lines are the conversation. */
export const VARIANT_PREVIEWS: Record<Variant, string> = {
  fondu: ['▓▓▒░                ░▒▓██', '█▓▒░   ─────────    ░▒▓█▓', '▓▒░    ──────       ░▒▓██', '░      ────────    ░▒▓██▓', '▒░     ─────       ░▒▓█▓▒', '▓▒░                 ░▒▓▒░'].join('\n'),
  bandes: ['                         ', '       ─────────         ', '       ──────            ', '░▒░░   ────────    ░▒▒░░ ', '▓▓▒▒░░░░░░░░░░░░░▒▒▓▓▓▒▒░', '██▓▓▓▒▒▒▒▒▒▒▒▒▒▓▓▓███▓▓▓▒'].join('\n'),
  organic: ['░░░░░░          ░░░▒▒▒▒░░', '░▒▒░░  ─────────░░▒▒▓▓▒░░', '░░░    ──────░  ░▒▒▓▒▒░░ ', '       ────────░░▒▒▒▒░░  ', ' ░░    ─────    ░░▒▒▒▒░░ ', '░▒▒░             ░░▒▒░░  '].join('\n'),
}

/** The app's panels over the scene: frosted, a plain veil over the rising heat, or next to nothing. */
const GLASS: Record<Variant, { blur: number; opacity: number }> = {
  fondu: { blur: 12, opacity: 0.72 },
  bandes: { blur: 0, opacity: 0.55 },
  organic: { blur: 0, opacity: 0.15 },
}

/** A scene's name on `$.theme.set`: the look, and its variant when it is not the first. */
export const sceneName = (look: string, variant: string) => (look === 'thermique' && isVariant(variant) && variant !== 'fondu' ? `${look}-${variant}` : look)
function splitScene(scene: string): { look: string; variant: Variant } {
  const [look = '', v] = scene.split('-')
  return { look, variant: isVariant(v) ? v : 'fondu' }
}

// ------------------------------------------------------------------ helpers

const W = 320
const H = 200
const B4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]
const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v))
const r1 = (v: number) => Math.round(v * 10) / 10

/** A 4×4 Bayer pattern: `level` cells of 16 in `fg`, over `bg` or nothing. */
function dither(id: string, fg: string, level: number, bg?: string, px = 1): string {
  let d = ''
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((B4[y]?.[x] ?? 16) < level) d += `M${x * px} ${y * px}h${px}v${px}h-${px}z`
  const s = 4 * px
  return `<pattern id="${id}" width="${s}" height="${s}" patternUnits="userSpaceOnUse">${bg ? `<rect width="${s}" height="${s}" fill="${bg}"/>` : ''}<path d="${d}" fill="${fg}"/></pattern>`
}

/** A vertical gradient as dithered bands from one color to the next: defs and the rects. */
function ditherBands(id: string, x: number, y: number, w: number, h: number, colors: string[]): { defs: string; body: string } {
  let defs = ''
  let body = ''
  const steps = (colors.length - 1) * 4 + 1
  const bh = h / steps
  let at = y
  colors.forEach((c, i) => {
    body += `<rect x="${x}" y="${r1(at)}" width="${w}" height="${r1(bh + 0.5)}" fill="${c}"/>`
    at += bh
    const next = colors[i + 1]
    if (!next) return
    for (const lv of [4, 8, 12]) {
      const pid = `${id}${i}_${lv}`
      defs += dither(pid, next, lv, c)
      body += `<rect x="${x}" y="${r1(at)}" width="${w}" height="${r1(bh + 0.5)}" fill="url(#${pid})"/>`
      at += bh
    }
  })
  return { defs, body }
}

// 3×5 pixel letters: rows top to bottom, three cells each.
const FONT: Record<string, string> = {
  A: '010101111101101', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  H: '101101111101101', I: '111010010010111', J: '001001001101010', L: '100100100100111', M: '101111111101101',
  N: '110101101101101', O: '010101101101010', P: '110101110100100', R: '110101110101101', S: '011100010001110',
  T: '111010010010010', U: '101101101101111', X: '101101010101101',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001',
  '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110',
  '%': '101001010100101', '.': '000000000000010', '·': '000000010000000', ' ': '000000000000000', '-': '000000111000000',
}

/** The cells a text lights, in columns and rows of its own pixels (4 columns a letter). */
function textCells(text: string): [number, number][] {
  const out: [number, number][] = []
  ;[...text.toUpperCase()].forEach((ch, i) => {
    const g = FONT[ch] ?? FONT[' '] ?? ''
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') out.push([i * 4 + c, r])
  })
  return out
}
const textWidth = (text: string) => text.length * 4 - 1

/** A text as square pixels of `px` units, its top left at x, y. */
function pixText(text: string, x: number, y: number, px: number): string {
  return textCells(text)
    .map(([c, r]) => `M${r1(x + c * px)} ${r1(y + r * px)}h${px}v${px}h-${px}z`)
    .join('')
}

const svg = (body: string, defs: string, viewBox = `0 0 ${W} ${H}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges"><defs>${defs}</defs>${body}</svg>`

/** A small stable number from a seed, 0 to 1. */
function rand(seed: number): number {
  let h = Math.imul(seed | 0, 374761393) ^ 0x9e3779b9
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Smooth value noise, 0 to 1. */
function noise(qx: number, qy: number): number {
  const fr = (v: number) => v - Math.floor(v)
  const hash = (cx: number, cy: number) => fr(Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453)
  const ix = Math.floor(qx)
  const iy = Math.floor(qy)
  const fx = qx - ix
  const fy = qy - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy)
  const b = hash(ix + 1, iy)
  const c = hash(ix, iy + 1)
  const d = hash(ix + 1, iy + 1)
  return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy
}

const fract = (v: number) => v - Math.floor(v)

/**
 * Sharp peaks along a line, 0 to 1, `x` across 0..1, changing with `t`: an audio meter's
 * bars, and a few heartbeats that travel through them.
 */
export function peaks(x: number, t: number): number {
  const bar = noise(x * 26, t * 0.9)
  let p = bar * bar * 0.6
  for (let i = 0; i < 7; i++) {
    const at = fract(rand(i) + t * (0.02 + 0.03 * rand(i + 9)))
    const d = Math.abs(x - at)
    const beat = noise(i * 7.3, t * 0.8) * Math.exp(-((Math.min(d, 1 - d) / (0.012 + 0.014 * rand(i + 20))) ** 2))
    if (beat > p) p = beat
  }
  return Math.min(1, p * 1.25)
}

// ------------------------------------------------------------------- scenes
// Each is a picture at one moment, `t`, at one `energy`: a browser holds an animation inside
// a scene still, so the movement is cockpit's, which draws the next one.

/** A radar over a heartbeat: the outer ring fills with the context, tool calls light echoes; with energy the trace beats high and echoes swarm. */
function phosphore(d: SceneData): string {
  const t = d.t ?? 7
  const e = d.energy ?? 0
  const cx = 250
  const cy = 80
  const R = 58
  const turn = (t * 20) % 360
  const pt = (a: number, r: number) => `${r1(cx + r * Math.cos((a * Math.PI) / 180))} ${r1(cy + r * Math.sin((a * Math.PI) / 180))}`
  const wedge = (a0: number, a1: number) => `M${cx} ${cy}L${pt(turn + a0, R)}A${R} ${R} 0 0 0 ${pt(turn + a1, R)}Z`
  const defs =
    dither('g1', '#39ff7a', 9) +
    dither('g2', '#39ff7a', 5) +
    dither('g3', '#39ff7a', 2) +
    `<pattern id="sl" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".35"/></pattern>` +
    `<pattern id="dt" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#0a3a1a"/></pattern>`
  const echo = (seed: number, opacity: number) => {
    const [x, y] = pt(rand(seed) * 360, 8 + rand(seed + 99) * (R - 12)).split(' ')
    return `<rect x="${x}" y="${y}" width="3" height="3" fill="#c6ffd3" opacity="${r1(opacity)}"/>`
  }
  const calls = d.pulses.slice(0, 8).map((age, i) => echo(d.tools - i, Math.max(0.3, 1 - age / 9000)))
  const swarm = Array.from({ length: Math.round(e * 30) }, (_, i) => echo(1000 + i * 7 + Math.floor(t * 0.8 + rand(i)) * 131, 0.35 + 0.65 * rand(i + 5)))
  // The trace: a small beat at rest, tall ones with energy.
  let trace = ''
  let halo = ''
  for (let x = 0; x <= W; x += 2) trace += `${x ? 'L' : 'M'}${x} ${r1(158 - (3 + e * 118) * peaks(x / W, t) + e * 9 * noise(x * 0.7, t))}`
  if (e > 0.05) for (let a = 0; a <= 360; a += 4) halo += `${a ? 'L' : 'M'}${pt(a, R + 11 + e * 44 * peaks((a % 360) / 360, t + 3))}`
  const label = `${Math.round(d.ctx)}%`
  const tools = `${d.tools} OUTILS`
  const body =
    `<rect width="${W}" height="${H}" fill="#020a05"/><rect width="${W}" height="${H}" fill="url(#dt)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#03140a" stroke="#0f5a2a"/>` +
    [R / 3, (2 * R) / 3].map(r => `<circle cx="${cx}" cy="${cy}" r="${r1(r)}" fill="none" stroke="#0f5a2a"/>`).join('') +
    `<path d="M${cx - R} ${cy}h${2 * R}M${cx} ${cy - R}v${2 * R}" stroke="#0a3a1a"/>` +
    `<path d="${wedge(-12, -30)}" fill="url(#g2)"/><path d="${wedge(-30, -60)}" fill="url(#g3)"/><path d="${wedge(0, -12)}" fill="url(#g1)"/><path d="M${cx} ${cy}L${pt(turn, R)}" stroke="#39ff7a" stroke-width="1.5"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R + 7}" fill="none" stroke="#0a3a1a" stroke-width="3"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R + 7}" fill="none" stroke="#39ff7a" stroke-width="3" pathLength="100" stroke-dasharray="${r1(clamp(d.ctx))} 100" transform="rotate(-90 ${cx} ${cy})"/>` +
    (halo ? `<path d="${halo}Z" fill="none" stroke="#39ff7a"/>` : '') +
    calls.join('') +
    swarm.join('') +
    `<path d="${trace}" fill="none" stroke="#39ff7a" stroke-width="5" opacity=".18"/><path d="${trace}" fill="none" stroke="#8dffb4" stroke-width="1.3"/>` +
    `<path d="${pixText(label, cx - R - 6 - textWidth(label) * 3, 18, 3)}" fill="#39ff7a"/>` +
    `<path d="${pixText(tools, cx - R - 6 - textWidth(tools) * 1.5, 38, 1.5)}" fill="#1f8f45"/>` +
    `<rect width="${W}" height="${H}" fill="url(#sl)"/>`
  return svg(body, defs)
}

// Bayer: one ink on black, every shade an 8×8 ordered dither, one pixel a point.
const INK = '#e8e4d8'
const B8 = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39,
  13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
]
const inked = (x: number, y: number, shade: number) => shade * 64 > (B8[(y & 7) * 8 + (x & 7)] ?? 64) + 0.5

/** The inked pixels as one path, a stroke of 1 along each run of a row. */
function pixels(cols: number, rows: number, on: (x: number, y: number) => boolean): string {
  let d = ''
  for (let y = 0; y < rows; y++) {
    let pen = -1
    for (let x = 0; x < cols; x++) {
      if (!on(x, y)) continue
      const start = x
      while (x + 1 < cols && on(x + 1, y)) x++
      d += pen < 0 ? `M${start} ${y}.5h${x - start + 1}` : `m${start - pen} 0h${x - start + 1}`
      pen = x + 1
    }
  }
  return d
}
const inkSvg = (cols: number, rows: number, align: 'xMid' | 'xMax', on: (x: number, y: number) => boolean) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${cols}" height="${rows}" viewBox="0 0 ${cols} ${rows}" preserveAspectRatio="${align}YMid slice" shape-rendering="crispEdges"><path d="${pixels(cols, rows, on)}" fill="none" stroke="${INK}" stroke-width="1"/></svg>`

// The moon's seas and craters: where, and how wide, on a disk of radius 1.
const CRATERS: [number, number, number][] = [
  [0.3, -0.28, 0.24], [-0.24, 0.22, 0.2], [0.36, 0.38, 0.15], [-0.05, -0.5, 0.13], [-0.5, -0.16, 0.12], [0.05, 0.05, 0.1],
]
/** The moon's shade at u, v from its center, `p` of its disk lit from the right; undefined off the disk. */
function moonShade(u: number, v: number, p: number): number | undefined {
  const q = u * u + v * v
  if (q > 1) return undefined
  const z = Math.sqrt(1 - q)
  const sun = Math.PI * (1 - p)
  const light = u * Math.sin(sun) + z * Math.cos(sun)
  let shade = light <= 0 ? 0 : 0.35 + 0.75 * light ** 0.6
  for (const [x, y, r] of CRATERS) {
    const d = Math.hypot(u - x, v - y) / r
    if (d < 1) shade *= 0.45 + 0.4 * d
  }
  return Math.max(shade, 0.07)
}

export const SKY = { width: 800, height: 56 }
/** A moon over the sea, along cockpit's band: it waxes with the context (full: compaction), and with energy the waves rear up in crests. */
function bayer(d: SceneData): string {
  const t = d.t ?? 7
  const e = d.energy ?? 0
  const p = clamp(d.ctx) / 100
  const { width, height } = SKY
  const cells = new Uint8Array(width * height)
  const [R, mx, my, sea] = [23, width - 52, 26, 39]
  for (let i = 0; i < 80; i++) {
    const x = Math.floor(rand(i) * width)
    const y = Math.floor(rand(i + 300) * (sea - 3))
    if (Math.hypot(x - mx, y - my) > R + 5 && noise(i * 3.7, t * 0.5) > 0.25) cells[y * width + x] = 1
  }
  for (let y = my - R; y <= my + R; y++) {
    for (let x = mx - R; x <= mx + R; x++) {
      const shade = moonShade((x - mx) / R, (y - my) / R, p)
      if (shade !== undefined && inked(x, y, shade)) cells[y * width + x] = 1
    }
  }
  // Two trains of peaks, thinned to needles: a heartbeat's trace rather than hills.
  const crest = (x: number) => Math.min(1, 1.2 * Math.max(peaks(x / width, t), peaks(fract(x / 340 + 0.4), t + 50)) ** 2.2)
  // Each column of water hides what stands behind it.
  for (let x = 0; x < width; x++) {
    const top = sea + 1.6 * Math.sin(x * 0.035 + t * 0.9) - (e > 0 ? e * (sea - 2) * crest(x) : 0)
    for (let y = Math.max(0, Math.ceil(top)); y < height; y++) {
      const depth = Math.max(0, (y - sea) / (height - sea))
      let shade: number
      if (y < top + 1) shade = 0.55 + 0.4 * e
      else if (y < sea) shade = 0.16 + 0.5 * (1 - (y - top) / (sea - top))
      else {
        const swell = 0.5 + 0.5 * Math.sin(x * (0.08 - depth * 0.035) + y * 1.1 + t * 1.6 + 1.5 * Math.sin(x * 0.0155 - t * 0.5))
        const glint = Math.exp(-(((x - mx) / (12 + 24 * depth)) ** 2)) * (0.2 + 0.8 * p)
        shade = 0.05 + 0.3 * swell * swell * (1 - 0.35 * depth) + glint * (0.25 + 0.7 * swell)
      }
      cells[y * width + x] = inked(x, y, shade) ? 1 : 0
    }
  }
  return inkSvg(width, height, 'xMax', (x, y) => cells[y * width + x] === 1)
}

export const HORIZON_HEIGHT = 30
/** The line that closes an answer: a horizon fading at both ends, the moon as the context stood then, and its figure. */
export function horizonSvg(ctx: number): string {
  const [cols, R, my, len, foot] = [800, 14, 15, 190, 9]
  const mx = cols / 2
  const p = clamp(ctx) / 100
  const text = `${Math.round(ctx)}%`
  const figure = new Set(textCells(text).flatMap(([c, r]) => [0, 1, 2, 3].map(k => (my - 5 + r * 2 + (k >> 1)) * cols + mx + 26 + c * 2 + (k & 1))))
  const [lo, hi] = [mx - 22, mx + 32 + text.length * 8]
  return inkSvg(cols, HORIZON_HEIGHT, 'xMid', (x, y) => {
    const moon = moonShade((x - mx) / R, (y - my) / R, p)
    if (moon !== undefined) return inked(x, y, moon)
    if (x >= lo && x <= hi) return figure.has(y * cols + x)
    const far = (x < lo ? lo - x : x - hi) / len
    const dy = y - my
    if (dy === 0) return inked(x, y, 1.05 - far)
    return dy > 0 && dy < foot && inked(x, y, 0.4 * (1 - far * 1.2) * (1 - dy / foot) * (0.55 + 0.45 * Math.sin(x * 0.16 + dy)))
  })
}

/** The person's bubble: plain ink under the words, dissolving pixel by pixel at its left. */
function dissolvingBubble(): ThemeMessageRule {
  const [edge, width, height] = [40, 56, 48]
  let d = ''
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < edge; x++) {
      const start = x
      while (x < edge && inked(x, y, ((x + 0.5) / edge) ** 1.5)) x++
      if (x > start) d += `M${start} ${y}h${x - start}v1h${start - x}z`
    }
  }
  const vector = { viewBox: [width, height] as const, slice: [16, 8, 16, edge] as const, repeat: true, paths: [{ d: `${d}M${edge} 0h${width - edge}v${height}h${edge - width}z`, color: INK as `#${string}` }] }
  return { backgroundColor: INK, color: '#0e0e0c', fill: { vector }, paddingLeft: 44, paddingRight: 14, paddingY: 9 }
}

/** A striped sun that sets as the context fills (set, time to compact) over a running grid; with energy a meter's bars leap from the horizon. */
function crepuscule(d: SceneData): string {
  const t = d.t ?? 7
  const e = d.energy ?? 0
  const hz = 130
  const cx = 236
  const sr = 34
  const cy = r1(34 + (clamp(d.ctx) / 100) * 134)
  const sky = ditherBands('sk', 0, 0, W, hz, ['#12081d', '#2a0f3f', '#5a1660', '#9b1f7a', '#ff3f9f'])
  const sun = ditherBands('sn', cx - sr, cy - sr, 2 * sr, 2 * sr, ['#fff3b0', '#ffd166', '#ffb347', '#ff8c42'])
  let stripes = ''
  for (let y = -8 + (t % 8); y < sr + 8; y += 8) stripes += `<rect x="${cx - sr}" y="${r1(cy + y)}" width="${2 * sr}" height="${r1(1 + (y + 8) / 9)}" fill="#3a1450"/>`
  let grid = ''
  for (let i = -11; i <= 11; i++) grid += `M160 ${hz}L${160 + i * 30} ${H}`
  let runners = ''
  for (let k = 0; k < 8; k++) {
    const at = fract(k / 8 + t / 9)
    runners += `<path d="M0 ${r1(hz + (H - hz) * at * at)}h${W}" stroke="#ff3f9f" opacity="${r1(0.2 + 0.8 * at)}"/>`
  }
  let bars = ''
  if (e > 0.05) for (let i = 0; i < 40; i++) bars += `M${i * 8 + 4} ${hz}v-${r1(e * (6 + 112 * peaks((i + 0.5) / 40, t)))}`
  const defs =
    sky.defs +
    sun.defs +
    `<clipPath id="up"><rect width="${W}" height="${hz}"/></clipPath><clipPath id="sc"><circle cx="${cx}" cy="${cy}" r="${sr}"/></clipPath>` +
    `<linearGradient id="eq" gradientUnits="userSpaceOnUse" x1="0" y1="${hz}" x2="0" y2="14"><stop offset="0" stop-color="#ffb347"/><stop offset=".45" stop-color="#ff5fa2"/><stop offset="1" stop-color="#7ad7ff"/></linearGradient>` +
    dither('gw', '#ff3f9f', 3)
  const body =
    sky.body +
    `<g clip-path="url(#up)"><circle cx="${cx}" cy="${cy}" r="${sr + 10}" fill="url(#gw)"/><g clip-path="url(#sc)">${sun.body}${stripes}</g></g>` +
    `<path d="M0 ${hz - 6}l30-10 24 8 20-14 30 16z" fill="#1f0b2e"/>` +
    (bars ? `<path d="${bars}" stroke="url(#eq)" stroke-width="6" stroke-dasharray="3 1.4"/>` : '') +
    `<rect y="${hz}" width="${W}" height="${H - hz}" fill="#12081d"/>` +
    `<path d="${grid}" stroke="#9b1f7a" opacity=".7"/>${runners}` +
    `<rect y="${hz}" width="${W}" height="1" fill="#ffb347"/>`
  return svg(body, defs)
}

const RAMP = ['#07060d', '#2a0f5a', '#7a1fa0', '#e0344f', '#fd9b3f', '#fff2a8']

/** Heat at a point (x across 0..aspect, y down 0..1) at time t. */
export function heatField(x: number, y: number, t: number, ctx: number, aspect: number): number {
  const blob = (cx: number, cy: number, r: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r))
  let heat = 0
  heat += blob(aspect * (0.78 + 0.08 * Math.sin(t * 0.21)), 0.42 + 0.1 * Math.cos(t * 0.17), 0.24)
  heat += blob(aspect * (0.9 + 0.04 * Math.cos(t * 0.13)), 0.2 + 0.06 * Math.sin(t * 0.23), 0.14)
  heat += blob(aspect * (0.62 + 0.06 * Math.cos(t * 0.19)), 0.24 + 0.08 * Math.sin(t * 0.11), 0.13)
  heat += blob(aspect * (0.86 + 0.05 * Math.sin(t * 0.27)), 0.72 + 0.08 * Math.cos(t * 0.15), 0.17)
  heat += blob(aspect * (0.14 + 0.05 * Math.sin(t * 0.16)), 0.22 + 0.07 * Math.cos(t * 0.2), 0.15)
  heat += blob(aspect * (0.2 + 0.06 * Math.cos(t * 0.12)), 0.78 + 0.05 * Math.sin(t * 0.18), 0.12)
  const temp = 0.3 + (clamp(ctx) / 100) * 0.7
  return heat * 0.8 * temp + noise(x * 4 + t * 0.05, y * 4) * 0.15
}

/** From `a` to `b`, `k` of the way. */
const mixHex = (a: string, b: string, k: number) =>
  `#${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`

/** Dither steps between two colors of the ramp. */
const SUB = 4

/**
 * Thermique as one frame of the preview: the heat field at time `t`, cut into levels,
 * each level filled with a fine Bayer pattern between two colors of the ramp. cockpit
 * redraws it every second with `t` moving: that is what makes it move, in a browser too.
 * `bandes`: the heat rises from the foot of the screen, as high as the context is full;
 * with energy it leaps in peaks, lower in the middle where the words are.
 * `organic`: the field whole and dimmed, for words set straight on it.
 */
function thermique(d: SceneData, variant: Variant): string {
  const cols = 112
  const rows = 70
  const aspect = cols / rows
  const t = d.t ?? 7
  const e = d.energy ?? 0
  const flare = d.errAge !== undefined ? Math.max(0, 1 - d.errAge / 3000) : 0
  // With energy, small hot spots swarm over the slow heat.
  const spots = Array.from({ length: e > 0.05 ? 22 : 0 }, (_, i) => {
    const a = noise(i * 5.1, t * 0.8)
    return { x: aspect * (rand(i + 40) + 0.03 * Math.sin(t * 0.7 + i)), y: rand(i + 80) + 0.05 * Math.cos(t * 0.6 + i), r2: (0.035 + 0.06 * rand(i + 120)) ** 2, a: e * a * a * 1.5 }
  })
  const levels = (RAMP.length - 1) * SUB
  const runs: string[] = []
  // The peaks and the waves run across: one value a column.
  const top: number[] = []
  if (variant === 'bandes')
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5) / cols
      const side = Math.min(1, Math.abs(u - 0.5) * 3)
      top.push(0.74 - (clamp(d.ctx) / 100) * 0.13 - e * (0.08 + (0.56 + 0.28 * side) * peaks(u, t)) - (noise(Math.abs(u - 0.5) * 6 + t * 0.12, t * 0.1) - 0.5) * 0.1)
    }
  for (let r = 0; r < rows; r++) {
    let from = 0
    let at = -1
    for (let c = 0; c <= cols; c++) {
      let idx = -1
      if (c < cols) {
        const x = ((c + 0.5) / cols) * aspect
        const y = (r + 0.5) / rows
        const h = heatField(x, y, t, d.ctx, aspect)
        // The bands share the height between a column's peak and the foot, so a leap stretches them all.
        const crest = top[c] ?? 1
        let f = variant === 'bandes' ? (y - crest) / (1.12 - crest) + (y > crest ? h * 0.1 : 0) : h * (1 + 0.3 * e)
        if (variant !== 'bandes')
          for (const s of spots) {
            const q = ((x - s.x) ** 2 + (y - s.y) ** 2) / s.r2
            if (q < 5) f += s.a * Math.exp(-q)
          }
        f += flare * 1.2 * Math.exp(-((x - aspect * 0.9) ** 2 + (y - 0.85) ** 2) / 0.0064)
        idx = Math.round(clamp(f, 0, 1) * levels)
      }
      if (idx !== at) {
        if (at > 0) runs[at] = `${runs[at] ?? ''}M${from} ${r}.5h${c - from}`
        from = c
        at = idx
      }
    }
  }
  const ramp = variant === 'organic' ? RAMP.map(c => mixHex(RAMP[0] ?? c, c, 0.42)) : RAMP
  const px = 0.25 // a dither cell: about 3 points across an iPad
  let defs = ''
  let body = `<rect width="${cols}" height="${rows}" fill="${ramp[0]}"/>`
  runs.forEach((path, idx) => {
    if (!path) return
    const i = Math.floor(idx / SUB)
    const k = idx % SUB
    const lo = ramp[i] ?? '#000000'
    if (k === 0) body += `<path d="${path}" stroke="${lo}" stroke-width="1.05"/>`
    else {
      defs += dither(`t${idx}`, ramp[i + 1] ?? lo, k * 2, lo, px)
      body += `<path d="${path}" stroke="url(#t${idx})" stroke-width="1.05"/>`
    }
  })
  const out = svg(body, defs, `0 0 ${cols} ${rows}`)
  // The rising heat keeps its foot on any screen; what a wide window cuts is the top.
  return variant === 'bandes' ? out.replace('xMidYMid slice', 'xMidYMax slice') : out
}

/** An amber LED board: the context large, the limits and the cache scrolling, “EN COURS” while Claude works; with energy its foot is a sound meter. */
function panneau(d: SceneData): string {
  const t = d.t ?? 7
  const e = d.energy ?? 0
  const P = 4 // one LED every 4 units
  const COLS = W / P
  const ROWS = H / P
  const dot = (c: number, r: number) => `M${c * P + 2} ${r * P + 2}h0`
  const led = (cells: [number, number][], col: number, row: number, scale = 1) => {
    let s = ''
    for (const [c, r] of cells) for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) s += dot(col + c * scale + dx, row + r * scale + dy)
    return s
  }
  const pct = (v: number | undefined) => (v === undefined ? '--' : `${Math.round(v)}%`)
  const big = `${Math.round(d.ctx)}%`
  const bigW = textWidth(big) * 3
  const line = ` CONTEXTE ${big} · 5H ${pct(d.five)} · 7J ${pct(d.seven)} · CACHE ${d.cacheMin > 0 ? `CHAUD ${d.cacheMin} MIN` : 'FROID'} · ${d.tools} OUTILS · ${d.errors} ERREURS ·`
  // Only what shows of the scrolling line is drawn.
  const off = Math.floor(t * 3) % (line.length * 4)
  const scrolled = textCells(line + line).filter(([c]) => c >= off && c < off + COLS)
  const status = d.isWorking ? 'EN COURS' : 'PRET'
  const right = 77
  let meter = ''
  let tips = ''
  for (let c = 0; c < COLS; c += 3) {
    const h = Math.round(1 + e * (3 + 38 * peaks((c + 1) / COLS, t)))
    for (let r = 0; r < h; r++) meter += dot(c, ROWS - 1 - r) + dot(c + 1, ROWS - 1 - r)
    if (h > 2) tips += dot(c, ROWS - 1 - h) + dot(c + 1, ROWS - 1 - h)
  }
  const defs = `<pattern id="off" width="${P}" height="${P}" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#2a1604"/></pattern>`
  const lit = (d0: string, extra = '') => `<path d="${d0}" stroke="#ffa31a" stroke-width="2.6" stroke-linecap="round" fill="none"${extra}/>`
  const words = led(scrolled, -off, 2) + led(textCells('CONTEXTE'), right - textWidth('CONTEXTE'), 11) + led(textCells(big), right - bigW, 18, 3)
  const body =
    `<rect width="${W}" height="${H}" fill="#0a0603"/><rect width="${W}" height="${H}" fill="url(#off)"/>` +
    lit(meter, ' opacity=".75"') +
    `<path d="${tips}" stroke="#ff4b2b" stroke-width="2.6" stroke-linecap="round" fill="none"/>` +
    // The figures keep a window of their own, in front of the meter.
    [`<rect x="${40 * P}" y="${10 * P}" width="${38 * P}" height="${32 * P}" fill="#0a0603"/>`, `<rect x="${40 * P}" y="${10 * P}" width="${38 * P}" height="${32 * P}" fill="url(#off)"/>`].join('') +
    lit(words) +
    `<path d="${words}" stroke="#ffa31a" stroke-width="5" stroke-linecap="round" opacity=".16" fill="none"/>` +
    lit(led(textCells(status), right - textWidth(status), 36), d.isWorking ? ` opacity="${r1(0.65 + 0.35 * Math.sin(t * 2))}"` : '') +
    `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="#3a2208"/>`
  return svg(body, defs).replace(' shape-rendering="crispEdges"', '')
}

// -------------------------------------------------------------------- looks

const mono: ThemeStyle['Text'] = { fontFamily: ['mono'] }

export const LOOKS: Record<string, LookDef> = {
  phosphore: {
    label: 'cockpit Phosphore',
    alt: 'Un radar vert qui balaie l’écran ; son anneau se remplit avec le contexte',
    roles: { accent: '#39ff7a', danger: '#ff5a4e', success: '#39ff7a', warning: '#e8ff6a', pro: '#6effd2' },
    grays: ['#020a05', '#06140b', '#0a1d10', '#0d2414', '#c6ffd3', '#8fd9a0', '#6fbf82'],
    style: { Text: mono, UserMessage: { backgroundColor: '#06140b', color: '#c6ffd3', borderColor: '#39ff7a', borderWidth: 1, radius: 0 } },
    sound: {
      ambience: { layers: [{ wave: 'brown', drone: true, gain: 0.05, filter: { type: 'lowpass', hz: 180 } }] },
      cues: {
        tool: { layers: [{ wave: 'square', notes: ['C6'], gain: 0.05, attack: 0.002, release: 0.04, filter: { type: 'lowpass', hz: 2500 } }] },
        done: { layers: [{ wave: 'sine', notes: ['A5', 'E6'], step: 0.09, gain: 0.12, release: 0.3 }] },
      },
    },
    scene: phosphore,
  },
  bayer: {
    label: 'cockpit Bayer',
    alt: 'Une lune tramée au-dessus de la mer ; elle grossit avec le contexte',
    ground: '#000000',
    roles: { accent: '#e8e4d8', danger: '#ff3b1f', success: '#9cc28f', warning: '#d8b45a', pro: '#b9b5a8' },
    grays: ['#000000', '#0a0a09', '#121210', '#1b1b18', '#e8e4d8', '#c4c0b4', '#a09d93'],
    style: { Text: mono, UserMessage: dissolvingBubble() },
    sound: { cues: { send: { layers: [{ wave: 'white', gain: 0.12, attack: 0.002, release: 0.02, filter: { type: 'highpass', hz: 3000 } }] } } },
    scene: bayer,
  },
  crepuscule: {
    label: 'cockpit Crépuscule',
    alt: 'Un soleil rayé au-dessus d’une grille ; il descend à mesure que le contexte se remplit',
    roles: { accent: '#ff3f9f', danger: '#ff3f5f', success: '#5ff2c1', warning: '#ffb347', pro: '#b48cff' },
    grays: ['#12081d', '#190c27', '#1f1030', '#251338', '#ffe6f4', '#e0bfd6', '#bba0cf'],
    style: { UserMessage: { backgroundColor: '#ff3f9f', color: '#1a0a14', radius: [14, 14, 4, 14], shadow: { y: 4, blur: 14, color: '#5a1640' } } },
    sound: {
      ambience: { layers: [{ wave: 'triangle', notes: ['A2', 'E3'], drone: true, gain: 0.04, filter: { type: 'lowpass', hz: 400, to: 900 } }], reverb: 0.4 },
      cues: { done: { layers: [{ wave: 'saw', notes: ['A4', 'C#5', 'E5', 'A5'], step: 0.09, gain: 0.08, release: 0.5, filter: { type: 'lowpass', hz: 1800 } }], reverb: 0.4 } },
    },
    scene: crepuscule,
  },
  thermique: {
    label: 'cockpit Thermique',
    alt: 'Des taches de chaleur qui dérivent ; elles chauffent avec le contexte',
    roles: { accent: '#fd9b3f', danger: '#ff3d5a', success: '#6fd38f', warning: '#ffcf6b', pro: '#8b7cff' },
    grays: ['#07060d', '#0d0b16', '#13101f', '#181427', '#f1ecff', '#cfc8e6', '#a7a1bf'],
    style: { UserMessage: { backgroundColor: '#fd9b3f', color: '#1a0b05', radius: 10 } },
    sound: {
      ambience: { layers: [{ wave: 'pink', drone: true, gain: 0.03, filter: { type: 'lowpass', hz: 600 } }] },
      cues: { error: { layers: [{ wave: 'crackle', gain: 0.18, release: 0.35 }] } },
    },
    scene: thermique,
  },
  panneau: {
    label: 'cockpit Panneau',
    alt: 'Un panneau à LED ambre qui affiche le contexte, les limites et le cache',
    roles: { accent: '#ffa31a', danger: '#ff4b2b', success: '#9ccc65', warning: '#ffd166', pro: '#e0a0ff' },
    grays: ['#0a0603', '#120b05', '#181007', '#1e1409', '#ffe2b8', '#e0b98a', '#bb9466'],
    style: { Text: mono, UserMessage: { backgroundColor: '#ffa31a', color: '#140a01', radius: 3 } },
    sound: {
      cues: {
        send: {
          layers: [
            { wave: 'white', gain: 0.14, attack: 0.002, release: 0.03, filter: { type: 'bandpass', hz: 2500 } },
            { wave: 'white', gain: 0.1, attack: 0.002, release: 0.03, filter: { type: 'bandpass', hz: 1600 } },
          ],
        },
      },
    },
    scene: panneau,
  },
}

/** The `$.theme.set` arguments for a look, richest first: a build that refuses one tries the next. */
export function lookArgs(scene: string): ThemeSetArgs[] {
  const { look, variant } = splitScene(scene)
  const def = LOOKS[look]
  if (!def) return []
  const [s0, s1, s2, s3, tp, ts, tm] = def.grays
  const { theme } = makeColors({
    label: def.label,
    only: 'dark',
    roles: def.roles,
    dark: { gray: { anchors: { 'surface-0': s0, 'surface-1': s1, 'surface-2': s2, 'surface-3': s3, 'text-primary': tp, 'text-secondary': ts, 'text-muted': tm } } },
  })
  const base: ThemeSetArgs = { colors: theme, overrideColorScheme: 'dark', backdrop: def.ground ? { color: def.ground as `#${string}` } : { scene, glass: { ...GLASS[variant], tint: s0 } } }
  return [{ ...base, style: def.style, sound: def.sound }, { ...base, style: def.style }, base]
}

/** Whether a look draws its scene in the conversation, over the band, rather than behind the app. */
export const isInConversation = (look: string | undefined) => look !== undefined && LOOKS[look]?.ground !== undefined

/** The scene's SVG, or undefined for a name cockpit does not draw. */
export function sceneSvg(scene: string, d: SceneData): string | undefined {
  const { look, variant } = splitScene(scene)
  return LOOKS[look]?.scene(d, variant)
}

export const sceneAlt = (scene: string) => LOOKS[splitScene(scene).look]?.alt ?? ''
