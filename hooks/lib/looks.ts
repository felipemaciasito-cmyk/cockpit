// The looks of the five living themes: the app's colors, a moving scene behind
// the conversation that follows cockpit's figures, the messages' style and a
// few sounds. Pure: the scenes are SVG text built from the figures given.

import type { ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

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
}

type LookDef = {
  label: string
  alt: string
  roles: Record<'accent' | 'danger' | 'success' | 'warning' | 'pro', string>
  grays: [string, string, string, string, string, string, string] // surface-0..3, text primary, secondary, muted
  style: ThemeStyle
  sound: ThemeSound
  scene: (d: SceneData) => string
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

const svg = (body: string, style: string, defs: string, viewBox = `0 0 ${W} ${H}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges"><style>${style}@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style><defs>${defs}</defs>${body}</svg>`

/** A small stable number from a seed, 0 to 1. */
function rand(seed: number): number {
  let h = Math.imul(seed | 0, 374761393) ^ 0x9e3779b9
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

// ------------------------------------------------------------------- scenes

/** A radar: the outer ring fills with the context, tool calls light echoes, the sweep speeds up while Claude works. */
function phosphore(d: SceneData): string {
  const cx = 250
  const cy = 80
  const R = 58
  const pt = (a: number, r: number) => `${r1(cx + r * Math.cos((a * Math.PI) / 180))} ${r1(cy + r * Math.sin((a * Math.PI) / 180))}`
  const wedge = (a0: number, a1: number) => `M${cx} ${cy}L${pt(a0, R)}A${R} ${R} 0 0 0 ${pt(a1, R)}Z`
  const defs =
    dither('g1', '#39ff7a', 9) +
    dither('g2', '#39ff7a', 5) +
    dither('g3', '#39ff7a', 2) +
    `<pattern id="sl" width="4" height="3" patternUnits="userSpaceOnUse"><rect width="4" height="1" fill="#000" opacity=".35"/></pattern>` +
    `<pattern id="dt" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#0a3a1a"/></pattern>`
  const blips = d.pulses
    .slice(0, 8)
    .map((age, i) => {
      const a = rand(d.tools - i) * 360
      const r = 12 + rand(d.tools - i + 99) * (R - 16)
      const [x, y] = pt(a, r).split(' ')
      return `<rect x="${x}" y="${y}" width="3" height="3" fill="#c6ffd3"${age < 8000 ? ' class="bl"' : ' opacity=".3"'}/>`
    })
    .join('')
  const style =
    `.sw{transform-origin:${cx}px ${cy}px;animation:sw ${d.isWorking ? 2.5 : 7}s linear infinite}@keyframes sw{to{transform:rotate(360deg)}}` +
    `.bl{animation:bl 8s ease-out forwards}@keyframes bl{from{opacity:1}to{opacity:.3}}`
  const body =
    `<rect width="${W}" height="${H}" fill="#020a05"/><rect width="${W}" height="${H}" fill="url(#dt)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#03140a" stroke="#0f5a2a"/>` +
    [R / 3, (2 * R) / 3].map(r => `<circle cx="${cx}" cy="${cy}" r="${r1(r)}" fill="none" stroke="#0f5a2a"/>`).join('') +
    `<path d="M${cx - R} ${cy}h${2 * R}M${cx} ${cy - R}v${2 * R}" stroke="#0a3a1a"/>` +
    `<g class="sw"><path d="${wedge(-12, -30)}" fill="url(#g2)"/><path d="${wedge(-30, -60)}" fill="url(#g3)"/><path d="${wedge(0, -12)}" fill="url(#g1)"/><path d="M${cx} ${cy}L${pt(0, R)}" stroke="#39ff7a" stroke-width="1.5"/></g>` +
    `<circle cx="${cx}" cy="${cy}" r="${R + 7}" fill="none" stroke="#0a3a1a" stroke-width="3"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${R + 7}" fill="none" stroke="#39ff7a" stroke-width="3" pathLength="100" stroke-dasharray="${r1(clamp(d.ctx))} 100" transform="rotate(-90 ${cx} ${cy})"/>` +
    blips +
    `<path d="${pixText(`${Math.round(d.ctx)}%`, cx - R - 6 - textWidth(`${Math.round(d.ctx)}%`) * 3, 18, 3)}" fill="#39ff7a"/>` +
    `<path d="${pixText(`${d.tools} OUTILS`, cx - R - 6 - textWidth(`${d.tools} OUTILS`) * 1.5, 38, 1.5)}" fill="#1f8f45"/>` +
    `<rect width="${W}" height="${H}" fill="url(#sl)"/>`
  return svg(body, style, defs)
}

/** One bit: a moon that waxes with the context (full moon, time to compact) over a sea that ripples faster while Claude works. */
function bayer(d: SceneData): string {
  const ink = '#e8e4d8'
  const bg = '#0e0e0c'
  const cx = 248
  const cy = 62
  const r = 30
  const p = clamp(d.ctx) / 100
  const rx = r1(Math.abs(1 - 2 * p) * r)
  const lit = p >= 0.99 ? `M${cx} ${cy - r}A${r} ${r} 0 1 1 ${cx} ${cy + r}A${r} ${r} 0 1 1 ${cx} ${cy - r}Z` : `M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${p > 0.5 ? 1 : 0} ${cx} ${cy - r}Z`
  const defs = dither('d2', ink, 2) + dither('d6', bg, 6) + dither('d4', ink, 4) + `<clipPath id="lit"><path d="${lit}"/></clipPath>`
  let stars = ''
  for (let i = 0; i < 46; i++) {
    const x = Math.round(rand(i) * W)
    const y = Math.round(rand(i + 300) * 112)
    if (Math.hypot(x - cx, y - cy) < r + 10) continue
    stars += `<rect x="${x}" y="${y}" width="1" height="1" fill="${ink}"${i % 5 === 0 ? ` class="tw" style="animation-delay:-${(rand(i + 7) * 5).toFixed(1)}s"` : ''}/>`
  }
  let sea = ''
  for (let y = 124, k = 0; y < H; y += 5 + k, k++) {
    const dash = 2 + k
    sea += `<path d="M0 ${y}h${W}" stroke="${ink}" stroke-dasharray="${dash} ${12 + k * 2}" class="sea" style="animation-delay:-${(k * 0.7).toFixed(1)}s" opacity="${r1(0.25 + k * 0.05)}"/>`
    const w = 6 + k * 3
    sea += `<path d="M${cx - w} ${y}h${2 * w}" stroke="${ink}" stroke-dasharray="${r1(1 + p * 6)} ${r1(8 - p * 5)}" class="sea"/>`
  }
  const style =
    `.tw{animation:tw 5s ease-in-out infinite alternate}@keyframes tw{to{opacity:.15}}` +
    `.sea{animation:sea ${d.isWorking ? 1.6 : 4.5}s linear infinite}@keyframes sea{to{stroke-dashoffset:-24}}`
  const body =
    `<rect width="${W}" height="${H}" fill="${bg}"/>${stars}` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#d2)"/>` +
    `<path d="${lit}" fill="${ink}"/>` +
    `<g clip-path="url(#lit)"><circle cx="${cx + 9}" cy="${cy - 8}" r="7" fill="url(#d6)"/><circle cx="${cx - 6}" cy="${cy + 10}" r="5" fill="url(#d6)"/><circle cx="${cx + 12}" cy="${cy + 14}" r="4" fill="url(#d6)"/></g>` +
    `<rect x="0" y="118" width="${W}" height="1" fill="url(#d4)"/>${sea}` +
    `<path d="${pixText(`${Math.round(d.ctx)}%`, 18, 18, 2)}" fill="${ink}"/>`
  return svg(body, style, defs)
}

/** A striped sun that sets as the context fills (set, time to compact) over a grid that runs faster while Claude works. */
function crepuscule(d: SceneData): string {
  const hz = 130
  const cx = 236
  const sr = 34
  const cy = r1(34 + (clamp(d.ctx) / 100) * 134)
  const sky = ditherBands('sk', 0, 0, W, hz, ['#12081d', '#2a0f3f', '#5a1660', '#9b1f7a', '#ff3f9f'])
  const sun = ditherBands('sn', cx - sr, cy - sr, 2 * sr, 2 * sr, ['#fff3b0', '#ffd166', '#ffb347', '#ff8c42'])
  const T = d.isWorking ? 2 : 6
  let stripes = ''
  for (let y = -8; y < sr + 8; y += 8) stripes += `<rect x="${cx - sr}" y="${r1(cy + y)}" width="${2 * sr}" height="${r1(1 + (y + 8) / 9)}" fill="#3a1450"/>`
  let grid = ''
  for (let i = -11; i <= 11; i++) grid += `M160 ${hz}L${160 + i * 30} ${H}`
  let rest = ''
  for (let k = 1; k < 9; k++) rest += `M0 ${r1(hz + (H - hz) * (k / 9) ** 2)}h${W}`
  let runners = ''
  for (let k = 0; k < 6; k++) runners += `<path d="M0 ${hz}h${W}" class="gl" style="animation-delay:-${((k * T) / 6).toFixed(2)}s"/>`
  const defs = sky.defs + sun.defs + `<clipPath id="up"><rect width="${W}" height="${hz}"/></clipPath><clipPath id="sc"><circle cx="${cx}" cy="${cy}" r="${sr}"/></clipPath>` + dither('gw', '#ff3f9f', 3)
  const style =
    `.st{animation:st 8s linear infinite}@keyframes st{to{transform:translateY(8px)}}` +
    `.gl{stroke:#ff3f9f;animation:gl ${T}s cubic-bezier(.55,0,1,.45) infinite}@keyframes gl{from{transform:translateY(0);opacity:.15}to{transform:translateY(${H - hz}px);opacity:1}}`
  const body =
    sky.body +
    `<g clip-path="url(#up)"><circle cx="${cx}" cy="${cy}" r="${sr + 10}" fill="url(#gw)"/><g clip-path="url(#sc)">${sun.body}<g class="st">${stripes}</g></g></g>` +
    `<path d="M0 ${hz - 6}l30-10 24 8 20-14 30 16z" fill="#1f0b2e"/>` +
    `<rect y="${hz}" width="${W}" height="${H - hz}" fill="#12081d"/>` +
    `<path d="${grid}${rest}" stroke="#9b1f7a" opacity=".7"/>${runners}` +
    `<rect y="${hz}" width="${W}" height="1" fill="#ffb347"/>`
  return svg(body, style, defs)
}

const RAMP = ['#07060d', '#2a0f5a', '#7a1fa0', '#e0344f', '#fd9b3f', '#fff2a8']

/** A color between two of the ramp's, `v` from 0 (the darkest) to 1 (the hottest). */
function heatColor(v: number): string {
  const x = clamp(v, 0, 1) * (RAMP.length - 1)
  const i = Math.min(RAMP.length - 2, Math.floor(x))
  const f = x - i
  const a = RAMP[i] ?? '#000000'
  const b = RAMP[i + 1] ?? '#000000'
  const ch = (k: number) => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - f) + parseInt(b.slice(k, k + 2), 16) * f)
  return `#${[1, 3, 5].map(k => ch(k).toString(16).padStart(2, '0')).join('')}`
}

/**
 * Soft heat that drifts and breathes at the edges, under a fine dither and a slow
 * sensor sweep: the context warms it, Claude at work quickens it, a failure flares.
 * Only transforms and opacity move, so an app can play it lightly.
 */
function thermique(d: SceneData): string {
  const T = 0.42 + ((Math.round(clamp(d.ctx) / 5) * 5) / 100) * 0.58
  const pace = d.isWorking ? 0.5 : 1
  // x, y, radius, strength, seconds, drift x, drift y: at the edges, where the words are not.
  const blobs: [number, number, number, number, number, number, number][] = [
    [304, 52, 74, 1, 17, -34, 22],
    [292, 166, 62, 0.85, 21, -26, -28],
    [236, 4, 46, 0.7, 15, 28, 16],
    [14, 62, 58, 0.75, 19, 30, 22],
    [30, 178, 52, 0.65, 23, 24, -24],
    [160, -8, 40, 0.55, 18, -30, 14],
    [168, 210, 44, 0.6, 20, 32, -12],
  ]
  let defs =
    `<pattern id="dz" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M0 0h.5v.5h-.5zM.5 .5h.5v.5h-.5z" fill="#07060d"/></pattern>` +
    `<linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a8" stop-opacity="0"/><stop offset=".5" stop-color="#fff2a8" stop-opacity=".05"/><stop offset="1" stop-color="#fff2a8" stop-opacity="0"/></linearGradient>`
  let style = '.b{transform-box:fill-box;transform-origin:center}'
  let body = `<rect width="${W}" height="${H}" fill="#07060d"/>`
  blobs.forEach(([x, y, r, k, s, dx, dy], i) => {
    const h = T * k
    defs += `<radialGradient id="h${i}"><stop offset="0" stop-color="${heatColor(h)}" stop-opacity=".95"/><stop offset=".4" stop-color="${heatColor(h - 0.3)}" stop-opacity=".6"/><stop offset=".75" stop-color="${heatColor(h - 0.6)}" stop-opacity=".22"/><stop offset="1" stop-color="${RAMP[1]}" stop-opacity="0"/></radialGradient>`
    style += `.b${i}{animation:m${i} ${r1(s * pace)}s ease-in-out infinite alternate;animation-delay:-${r1(s * (i % 3) * 0.3)}s}@keyframes m${i}{from{transform:translate(0,0) scale(.92);opacity:.7}to{transform:translate(${dx}px,${dy}px) scale(1.1);opacity:1}}`
    body += `<circle class="b b${i}" cx="${x}" cy="${y}" r="${Math.round(r * 1.15)}" fill="url(#h${i})" opacity=".7"/>`
  })
  if (d.errAge !== undefined && d.errAge < 3000) {
    defs += `<radialGradient id="fl"><stop offset="0" stop-color="#fff2a8"/><stop offset=".45" stop-color="#e0344f" stop-opacity=".7"/><stop offset="1" stop-color="#e0344f" stop-opacity="0"/></radialGradient>`
    body += `<circle class="fl" cx="296" cy="150" r="34" fill="url(#fl)"/>`
    style += `.fl{animation:fl 3s ease-out forwards}@keyframes fl{to{opacity:0}}`
  }
  style += `.sw{animation:sw ${r1(11 * pace)}s linear infinite}@keyframes sw{from{transform:translateY(-40px)}to{transform:translateY(${H + 40}px)}}`
  body += `<rect class="sw" y="0" width="${W}" height="40" fill="url(#sg)"/>` + `<rect width="${W}" height="${H}" fill="url(#dz)" opacity=".42"/>`
  return svg(body, style, defs).replace(' shape-rendering="crispEdges"', '')
}

/** An amber LED board: the context large, the limits and the cache scrolling, “EN COURS” while Claude works. */
function panneau(d: SceneData): string {
  const P = 4 // one LED every 4 units
  const led = (cells: [number, number][], col: number, row: number, scale = 1) => {
    let s = ''
    for (const [c, r] of cells) for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) s += `M${(col + c * scale + dx) * P + 2} ${(row + r * scale + dy) * P + 2}h0`
    return s
  }
  const pct = (v: number | undefined) => (v === undefined ? '--' : `${Math.round(v)}%`)
  const big = `${Math.round(d.ctx)}%`
  const bigW = textWidth(big) * 3
  const line = ` CONTEXTE ${big} · 5H ${pct(d.five)} · 7J ${pct(d.seven)} · CACHE ${d.cacheMin > 0 ? `CHAUD ${d.cacheMin} MIN` : 'FROID'} · ${d.tools} OUTILS · ${d.errors} ERREURS ·`
  const lineW = line.length * 4
  const status = d.isWorking ? 'EN COURS' : 'PRET'
  const right = 77
  const defs =
    `<pattern id="off" width="${P}" height="${P}" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".9" fill="#2a1604"/></pattern>` +
    `<clipPath id="row"><rect x="0" y="${2 * P}" width="${W}" height="${6 * P}"/></clipPath>`
  const lit = (d0: string, extra = '') => `<path d="${d0}" stroke="#ffa31a" stroke-width="2.6" stroke-linecap="round" fill="none"${extra}/><path d="${d0}" stroke="#ffa31a" stroke-width="5" stroke-linecap="round" opacity=".16" fill="none"${extra}/>`
  const style =
    `.mq{animation:mq ${(lineW * 0.09).toFixed(1)}s linear infinite}@keyframes mq{to{transform:translateX(-${lineW * P}px)}}` +
    `.bk{animation:bk 1.2s ease-in-out infinite alternate}@keyframes bk{to{opacity:.35}}`
  const body =
    `<rect width="${W}" height="${H}" fill="#0a0603"/><rect width="${W}" height="${H}" fill="url(#off)" shape-rendering="auto"/>` +
    `<g clip-path="url(#row)" shape-rendering="auto"><g class="mq">${lit(led(textCells(line + line), 0, 2))}</g></g>` +
    `<g shape-rendering="auto">${lit(led(textCells('CONTEXTE'), right - textWidth('CONTEXTE'), 11))}` +
    lit(led(textCells(big), right - bigW, 18, 3)) +
    `<g${d.isWorking ? ' class="bk"' : ''}>${lit(led(textCells(status), right - textWidth(status), 36))}</g></g>` +
    `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="#3a2208"/>`
  return svg(body, style, defs)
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
    alt: 'Une lune en pixels au-dessus de la mer ; elle grossit avec le contexte',
    roles: { accent: '#e8e4d8', danger: '#ff3b1f', success: '#9cc28f', warning: '#d8b45a', pro: '#b9b5a8' },
    grays: ['#0e0e0c', '#151512', '#1b1b18', '#21211d', '#e8e4d8', '#c4c0b4', '#a09d93'],
    style: { Text: mono, UserMessage: { backgroundColor: '#e8e4d8', color: '#0e0e0c', radius: 0 } },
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
export function lookArgs(name: string): ThemeSetArgs[] {
  const def = LOOKS[name]
  if (!def) return []
  const [s0, s1, s2, s3, tp, ts, tm] = def.grays
  const { theme } = makeColors({
    label: def.label,
    only: 'dark',
    roles: def.roles,
    dark: { gray: { anchors: { 'surface-0': s0, 'surface-1': s1, 'surface-2': s2, 'surface-3': s3, 'text-primary': tp, 'text-secondary': ts, 'text-muted': tm } } },
  })
  const base: ThemeSetArgs = { colors: theme, overrideColorScheme: 'dark', backdrop: { scene: name, glass: { blur: 12, tint: s0, opacity: 0.72 } } }
  return [{ ...base, style: def.style, sound: def.sound }, { ...base, style: def.style }, base]
}

/** The scene's SVG, or undefined for a name cockpit does not draw. */
export function sceneSvg(name: string, d: SceneData): string | undefined {
  return LOOKS[name]?.scene(d)
}

export const sceneAlt = (name: string) => LOOKS[name]?.alt ?? ''
