// Thermique's scene on the GPU: drifting heat, summed and dithered (Bayer 4×4)
// into the thermal ramp, as the preview showed it. `ctx` heats it, `speed`
// (Claude at work) quickens the drift, `flare` lights a hot spot after a failure.

import { abs, buffer, clamp, cos, dt, exp, floor, fract, mix, mod, picture, shader, sin, size, smoothstep, step, table, values, vec2, vec3, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const v = values({ ctx: [0, 100], speed: [0, 1], flare: [0, 1] })

const RAMP = table([
  [0.027, 0.024, 0.051],
  [0.165, 0.059, 0.353],
  [0.478, 0.122, 0.627],
  [0.878, 0.204, 0.31],
  [0.992, 0.608, 0.247],
  [1.0, 0.949, 0.659],
])
const BAYER = table([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])

// The drift's own clock, so a change of speed never jumps the picture.
const clock: Buffer = buffer({ size: [1, 1], float: 32 }, () => vec4(clock.at(vec2(0)).x + dt * (0.5 + v.speed * 1.2), 0, 0, 1))

function hash(c: vec2): number {
  return fract(sin(c.x * 127.1 + c.y * 311.7) * 43758.5453)
}

function noise(q: vec2): number {
  const i = floor(q)
  const f = fract(q)
  const u = vec2(f * f * (3 - 2 * f))
  const a = hash(i)
  const b = hash(vec2(i.x + 1, i.y))
  const c = hash(vec2(i.x, i.y + 1))
  const d = hash(vec2(i.x + 1, i.y + 1))
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y)
}

function blob(q: vec2, cx: number, cy: number, r: number): number {
  const d = vec2(q - vec2(cx, cy))
  return exp(-(d.x * d.x + d.y * d.y) / (r * r))
}

// One texel for each 3-point pixel of the picture: the field and its dithering, worked out once a cell.
const CELL = 3
const heatmap: Buffer = buffer({ scale: 1 / CELL, filter: 'nearest' }, p => {
  const aspect = size.x / size.y
  const uv = vec2((p.cell + 0.5) / heatmap.size)
  const q = vec2(uv.x * aspect, uv.y)
  const t = clock.at(vec2(0)).x
  let heat = 0
  heat += blob(q, aspect * (0.78 + 0.08 * sin(t * 0.21)), 0.42 + 0.1 * cos(t * 0.17), 0.24)
  heat += blob(q, aspect * (0.9 + 0.04 * cos(t * 0.13)), 0.2 + 0.06 * sin(t * 0.23), 0.14)
  heat += blob(q, aspect * (0.62 + 0.06 * cos(t * 0.19)), 0.24 + 0.08 * sin(t * 0.11), 0.13)
  heat += blob(q, aspect * (0.86 + 0.05 * sin(t * 0.27)), 0.72 + 0.08 * cos(t * 0.15), 0.17)
  heat += blob(q, aspect * (0.14 + 0.05 * sin(t * 0.16)), 0.22 + 0.07 * cos(t * 0.2), 0.15)
  heat += blob(q, aspect * (0.2 + 0.06 * cos(t * 0.12)), 0.78 + 0.05 * sin(t * 0.18), 0.12)
  const temp = 0.3 + (v.ctx / 100) * 0.7
  // Quieter behind the words, in the middle.
  const edge = mix(0.45, 1, smoothstep(0.12, 0.38, abs(uv.x - 0.5)))
  let field = heat * 0.8 * temp * edge + noise(vec2(q * 4 + vec2(t * 0.05, 0))) * 0.15
  field += blob(q, aspect * 0.9, 0.85, 0.08) * v.flare * 1.2
  const level = clamp(field, 0, 1) * 5
  const lo = floor(level)
  const th = (BAYER.at(mod(p.cell.x, 4) + mod(p.cell.y, 4) * 4) + 0.5) / 16
  // Subtle: the ramp's colors pulled toward the night.
  return vec4(mix(vec3(RAMP.at(0)), vec3(RAMP.at(lo + step(th, level - lo))), 0.7), 1)
})

export default shader({
  fps: 30,
  passes: [
    clock,
    heatmap,
    picture(p => {
      // A faint sensor grid, as on the camera's screen.
      const gx = smoothstep(0.82, 1, fract(p.point.x / CELL))
      const gy = smoothstep(0.82, 1, fract(p.point.y / CELL))
      return vec4(heatmap.sample(p.uv).rgb * (1 - 0.08 * gx - 0.08 * gy), 1)
    }),
  ],
})
