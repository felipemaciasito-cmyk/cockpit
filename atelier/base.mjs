// Petites briques communes aux scènes proposées.
export const S = o => ({ size: [320, 200], smooth: true, align: 'xMidYMid', ...o })
export const F = (o, w = 160) => ({ size: [w, w * 0.625], align: 'xMidYMid', ...o })
export const box = fill => ({ svg: `<rect width="320" height="200" fill="${fill}"/>` })
const stops = s => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')
export const lin = (id, x1, y1, x2, y2, s, more = '') => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${more}>${stops(s)}</linearGradient>`
export const rad = (id, cx, cy, r, s) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`
/** Une crête de montagne ou de vague, pleine jusqu'en bas. */
export const ridge = (y, amp, f, seed, fill, more = '') => ({ repeat: 41, let: { x: 'i*8' }, line: `{x} {${y}-${amp}*(noise(x*${f},${seed})-0.3)}`, svg: `<path d="{path}L320 202L0 202Z" fill="${fill}" ${more}/>` })
/** Les trois derniers clics : âge en secondes et endroit, dans une scène de w sur h. */
export const taps = (w = 320, h = 200) => Object.fromEntries([0, 1, 2].flatMap(k => [[`a${k}`, `if(click(${k})<0,99,click(${k})/1000)`], [`x${k}`, `cx(${k})*${w}`], [`y${k}`, `cy(${k})*${h}`]]))
/** Un anneau qui s'élargit depuis chaque clic, et s'éteint. */
export const waves = (speed, width, life) => ({
  'w1(px,py,ax,ay,a)': `if(a>${life},0,(1-a/${life})*exp(0-((hypot(px-ax,py-ay)-a*${speed})/${width})^2))`,
  'wave(px,py)': 'min(1,w1(px,py,x0,y0,a0)+w1(px,py,x1,y1,a1)+w1(px,py,x2,y2,a2))',
})
/** Une tache douce sous chaque clic, qui s'efface lentement. */
export const warm = (radius, life) => ({
  'h1(px,py,ax,ay,a)': `if(a>${life},0,(1-a/${life})^1.5*min(1,a*3+0.3)*exp(0-(hypot(px-ax,py-ay)/${radius})^2))`,
  'heat(px,py)': 'min(1,h1(px,py,x0,y0,a0)+h1(px,py,x1,y1,a1)+h1(px,py,x2,y2,a2))',
})
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
export const mix = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, '0')).join('')
export const dark = (g0, text, accent, bubble, more = {}) => ({ mode: 'dark', accent, bubble, grays: [g0, mix(g0, text, 0.04), mix(g0, text, 0.075), mix(g0, text, 0.11), text, mix(text, g0, 0.2), mix(text, g0, 0.4)], ...more })
export const light = (g0, text, accent, bubble, more = {}) => ({
  mode: 'light', accent, bubble, grays: [g0, mix(g0, '#ffffff', 0.4), mix(g0, '#ffffff', 0.75), mix(g0, '#ffffff', 0.75), text, mix(text, g0, 0.2), mix(text, g0, 0.32)],
  colors: { text, muted: mix(text, g0, 0.36), sep: mix(text, g0, 0.72), ok: accent, warn: '#925700', crit: '#b3261e', accent, model: accent, git: mix(accent, text, 0.35), cost: mix(accent, text, 0.2), time: mix(text, g0, 0.36), cache: '#a84d10', cold: '#2f6f8c' }, ...more,
})
