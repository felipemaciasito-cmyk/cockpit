// The formulas a theme pack is written in: arithmetic, a few functions, `if`. A pack is a file
// anyone may send, so nothing in it runs as code: a formula is read into a tree, and the tree
// becomes a closure (for the few values of a drawing) or WebAssembly (for its pixels, where
// closures are some fifteen times too slow). Pure: the caller compiles the bytes.

export type Node =
  | { k: 'num'; v: number }
  | { k: 'text'; v: string }
  | { k: 'var'; n: string }
  | { k: 'call'; n: string; a: Node[] }
  | { k: 'bin'; o: string; a: Node; b: Node }

export type Fn = { params: string[]; body: Node }
export type Fns = Record<string, Fn>

const num = (v: number): Node => ({ k: 'num', v })
/** What a table itself holds under a name from a pack, never what every object has (`constructor`). */
export const held = <T>(table: Record<string, T>, name: string): T | undefined => (Object.hasOwn(table, name) ? table[name] : undefined)
const MAX_LENGTH = 4000
const MAX_DEPTH = 60

// ------------------------------------------------------------------- reading

const TOKEN = /\s*(?:(\d+\.?\d*(?:e-?\d+)?|\.\d+)|([a-zA-Z_]\w*)|'([^']*)'|(<=|>=|==|!=|&&|\|\||[-+*/%^(),<>]))/y
const LEVELS = [['||'], ['&&'], ['<', '>', '<=', '>=', '==', '!='], ['+', '-'], ['*', '/', '%']]

/** Reads a formula; throws a message that says what is wrong in it. */
export function parse(src: string): Node {
  if (src.length > MAX_LENGTH) throw new Error(`formule trop longue (${src.length} caractères, ${MAX_LENGTH} au plus)`)
  const tokens: { t: 'num' | 'name' | 'text' | 'op'; s: string }[] = []
  TOKEN.lastIndex = 0
  let at = 0
  while (src.slice(at).trim() !== '') {
    TOKEN.lastIndex = at
    const m = TOKEN.exec(src)
    if (!m) throw new Error(`caractère inattendu « ${src.slice(at).trim()[0]} » dans « ${src} »`)
    at = TOKEN.lastIndex
    tokens.push(m[1] !== undefined ? { t: 'num', s: m[1] } : m[2] !== undefined ? { t: 'name', s: m[2] } : m[3] !== undefined ? { t: 'text', s: m[3] } : { t: 'op', s: m[4] ?? '' })
  }
  let i = 0
  const isOp = (s: string) => tokens[i]?.t === 'op' && tokens[i]?.s === s
  const expect = (s: string) => {
    if (!isOp(s)) throw new Error(`il manque « ${s} » dans « ${src} »`)
    i++
  }
  const primary = (depth: number): Node => {
    if (depth > MAX_DEPTH) throw new Error('formule trop imbriquée')
    const k = tokens[i++]
    if (!k) throw new Error(`formule incomplète : « ${src} »`)
    if (k.t === 'num') return num(Number(k.s))
    if (k.t === 'text') return { k: 'text', v: k.s }
    if (k.t === 'name') {
      if (!isOp('(')) return { k: 'var', n: k.s }
      i++
      const a: Node[] = []
      if (!isOp(')')) {
        a.push(binary(0, depth + 1))
        while (isOp(',')) {
          i++
          a.push(binary(0, depth + 1))
        }
      }
      expect(')')
      return { k: 'call', n: k.s, a }
    }
    if (k.s === '(') {
      const e = binary(0, depth + 1)
      expect(')')
      return e
    }
    if (k.s === '-') return { k: 'bin', o: '-', a: num(0), b: power(depth + 1) }
    throw new Error(`« ${k.s} » inattendu dans « ${src} »`)
  }
  const power = (depth: number): Node => {
    const a = primary(depth)
    if (!isOp('^')) return a
    i++
    return { k: 'call', n: 'pow', a: [a, power(depth + 1)] }
  }
  const binary = (level: number, depth: number): Node => {
    const ops = LEVELS[level]
    if (!ops) return power(depth)
    let a = binary(level + 1, depth)
    while (tokens[i]?.t === 'op' && ops.includes(tokens[i]?.s ?? '')) {
      const o = tokens[i++]?.s ?? ''
      a = { k: 'bin', o, a, b: binary(level + 1, depth) }
    }
    return a
  }
  const tree = binary(0, 0)
  if (i < tokens.length) throw new Error(`« ${tokens[i]?.s} » en trop dans « ${src} »`)
  return tree
}

/** Reads the head of a function of a pack: `crest(x)`. */
export function parseHead(src: string): { name: string; params: string[] } {
  const m = /^\s*([a-zA-Z_]\w*)\s*\(\s*([\w\s,]*)\)\s*$/.exec(src)
  if (!m) throw new Error(`« ${src} » : il faut un nom et ses paramètres, comme crest(x)`)
  return { name: m[1] ?? '', params: (m[2] ?? '').split(',').map(p => p.trim()).filter(Boolean) }
}

// --------------------------------------------------- what a formula may call

const fract = (v: number) => v - Math.floor(v)
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)

/** A small stable number from a seed, 0 to 1. */
export function rand(seed: number): number {
  let h = Math.imul(seed | 0, 374761393) ^ 0x9e3779b9
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

/** Smooth value noise, 0 to 1. */
export function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [x - i, y - j]
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const [a, b, c, d] = [hash(i, j), hash(i + 1, j), hash(i, j + 1), hash(i + 1, j + 1)]
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v
}

/**
 * Sharp peaks along a line, 0 to 1, `x` across 0..1, changing with `t`: an audio meter's
 * bars, and a few heartbeats that travel through them.
 */
export function peaks(x: number, t: number): number {
  const bar = noise(x * 26, t * 0.9)
  let p = bar * bar * 0.6
  for (let i = 0; i < 7; i++) {
    const d = Math.abs(x - fract(rand(i) + t * (0.02 + 0.03 * rand(i + 9))))
    const beat = noise(i * 7.3, t * 0.8) * Math.exp(-((Math.min(d, 1 - d) / (0.012 + 0.014 * rand(i + 20))) ** 2))
    if (beat > p) p = beat
  }
  return Math.min(1, p * 1.25)
}

type Js = (...v: number[]) => number
/** The functions of the language, and how many arguments each takes (`min` and `max`: two or more). */
const JS: Record<string, { n: number; f: Js }> = {
  sin: { n: 1, f: Math.sin },
  cos: { n: 1, f: Math.cos },
  tan: { n: 1, f: Math.tan },
  exp: { n: 1, f: Math.exp },
  sqrt: { n: 1, f: Math.sqrt },
  abs: { n: 1, f: Math.abs },
  floor: { n: 1, f: Math.floor },
  ceil: { n: 1, f: Math.ceil },
  round: { n: 1, f: v => Math.floor((v ?? 0) + 0.5) },
  fract: { n: 1, f: fract },
  pow: { n: 2, f: Math.pow },
  hypot: { n: 2, f: (a = 0, b = 0) => Math.sqrt(a * a + b * b) },
  min: { n: -2, f: Math.min },
  max: { n: -2, f: Math.max },
  clamp: { n: 3, f: (v = 0, lo = 0, hi = 0) => Math.min(hi, Math.max(lo, v)) },
  mix: { n: 3, f: (a = 0, b = 0, k = 0) => a + (b - a) * k },
  noise: { n: 2, f: noise },
  peaks: { n: 2, f: peaks },
}
/** Known to the closures alone: a pixel never needs them. */
const JS_ONLY: Record<string, { n: number; f: Js }> = { rand: { n: 1, f: rand } }

/** The same, for the pixels: WebAssembly has the plain ones, Math lends the curves, and these are built from them. */
const PRELUDE: Fns = (() => {
  const out: Fns = {}
  const def = (head: string, body: string) => {
    const { name, params } = parseHead(head)
    out[name] = { params, body: parse(body) }
  }
  def('round(v)', 'floor(v+0.5)')
  def('fract(v)', 'v-floor(v)')
  def('hypot(a,b)', 'sqrt(a*a+b*b)')
  def('clamp(v,a,b)', 'min(b,max(a,v))')
  def('mix(a,b,k)', 'a+(b-a)*k')
  def('rem_(a,b)', 'a-b*trunc_(a/b)')
  def('square_(v)', 'v*v')
  def('hash_(a,b)', 'fract(sin(a*127.1+b*311.7)*43758.5453)')
  def('smooth_(v)', 'v*v*(3-2*v)')
  def('cell_(i,j,u,v)', 'mix(hash_(i,j),hash_(i+1,j),u)*(1-v)+mix(hash_(i,j+1),hash_(i+1,j+1),u)*v')
  def('noise(x,y)', 'cell_(floor(x),floor(y),smooth_(fract(x)),smooth_(fract(y)))')
  def('near_(d,w)', 'exp(0-square_(min(d,1-d)/w))')
  const beats = Array.from({ length: 7 }, (_, i) => `noise(${i * 7.3},t*0.8)*near_(abs(x-fract(${rand(i)}+t*${0.02 + 0.03 * rand(i + 9)})),${0.012 + 0.014 * rand(i + 20)})`)
  def('peaks(x,t)', `min(1,1.25*max(0.6*square_(noise(x*26,t*0.9)),${beats.join(',')}))`)
  return out
})()

// --------------------------------------------------------- one value: closures

export type Vars = (number | string | undefined)[]
export type Closure = (v: Vars) => number | string
/** The names a formula may read, and where each stands in the values. */
export type Scope = { names: Map<string, number>; fns: Fns; extra: Record<string, (v: number) => number>; size: number }

export const scopeOf = (names: readonly string[], fns: Fns = {}, extra: Scope['extra'] = {}): Scope => ({ names: new Map(names.map((n, i) => [n, i])), fns, extra, size: names.length })
/** Adds a name to a scope, or finds it there. */
export function declare(scope: Scope, name: string): number {
  if (!/^[a-zA-Z_]\w*$/.test(name)) throw new Error(`nom « ${name} » impossible (lettres, chiffres et _)`)
  const at = scope.names.get(name) ?? scope.size++
  scope.names.set(name, at)
  return at
}

const arity = (name: string, wanted: number, got: number) => {
  if (wanted < 0 ? got < -wanted : got !== wanted) throw new Error(`${name} attend ${wanted < 0 ? `au moins ${-wanted}` : wanted} valeur${Math.abs(wanted) > 1 ? 's' : ''}, ${got} donnée${got > 1 ? 's' : ''}`)
}

/** A formula as a closure over the values of its scope. */
export function closure(node: Node, scope: Scope, inside: readonly string[] = []): Closure {
  const go = (n: Node) => closure(n, scope, inside) as (v: Vars) => number
  if (node.k === 'num' || node.k === 'text') return () => node.v
  if (node.k === 'var') {
    if (node.n === 'pi') return () => Math.PI
    const at = scope.names.get(node.n)
    if (at === undefined) throw new Error(`nom inconnu « ${node.n} »`)
    return v => v[at] ?? 0
  }
  if (node.k === 'bin') {
    const [a, b] = [go(node.a), go(node.b)]
    switch (node.o) {
      case '+':
        return v => a(v) + b(v)
      case '-':
        return v => a(v) - b(v)
      case '*':
        return v => a(v) * b(v)
      case '/':
        return v => a(v) / b(v)
      case '%':
        return v => a(v) % b(v)
      case '<':
        return v => (a(v) < b(v) ? 1 : 0)
      case '>':
        return v => (a(v) > b(v) ? 1 : 0)
      case '<=':
        return v => (a(v) <= b(v) ? 1 : 0)
      case '>=':
        return v => (a(v) >= b(v) ? 1 : 0)
      case '==':
        return v => (a(v) === b(v) ? 1 : 0)
      case '!=':
        return v => (a(v) !== b(v) ? 1 : 0)
      case '&&':
        return v => (a(v) && b(v) ? 1 : 0)
      default:
        return v => (a(v) || b(v) ? 1 : 0)
    }
  }
  const args = node.a.map(go)
  if (node.n === 'if') {
    arity('if', 3, args.length)
    const [c, a, b] = args as [Closure, Closure, Closure]
    return v => (c(v) ? a(v) : b(v))
  }
  const own = held(scope.fns, node.n)
  if (own) {
    if (inside.includes(node.n)) throw new Error(`${node.n} s’appelle elle-même`)
    arity(node.n, own.params.length, args.length)
    // Its parameters stand after the scope's own values, one set for each call written.
    const inner: Scope = { ...scope, names: new Map(scope.names) }
    const slots = own.params.map(p => {
      const at = scope.size++
      inner.names.set(p, at)
      return at
    })
    inner.size = scope.size
    const body = closure(own.body, inner, [...inside, node.n])
    scope.size = Math.max(scope.size, inner.size)
    return v => {
      const got = args.map(a => a(v))
      slots.forEach((at, i) => (v[at] = got[i]))
      return body(v)
    }
  }
  const extra = held(scope.extra, node.n)
  const js = extra ? { n: 1, f: extra as Js } : (held(JS, node.n) ?? held(JS_ONLY, node.n))
  if (!js) throw new Error(`fonction inconnue « ${node.n} »`)
  arity(node.n, js.n, args.length)
  const [a, b, c] = args as [(v: Vars) => number, (v: Vars) => number, (v: Vars) => number]
  if (args.length === 1) return v => js.f(a(v))
  if (args.length === 2) return v => js.f(a(v), b(v))
  if (args.length === 3) return v => js.f(a(v), b(v), c(v))
  return v => js.f(...args.map(f => f(v)))
}

/** A formula given as text or as a plain number, over a scope. */
export const formula = (src: unknown, scope: Scope): ((v: Vars) => number) => {
  if (typeof src === 'number') return () => src
  if (typeof src !== 'string') throw new Error('formule attendue')
  return closure(parse(src), scope) as (v: Vars) => number
}

// ------------------------------------------------------ pixels: WebAssembly

/** A set of glowing points (`glow(name, x, y)`), at most `max` of them. */
export type PointSet = { name: string; max: number }
export type FieldSpec = {
  cols: number
  rows: number
  /** Names of the picture's values, and the field's own: each over x, y and those before it. */
  vars: readonly string[]
  lets: readonly { name: string; tree: Node }[]
  fns: Fns
  points: readonly PointSet[]
  shade: Node
  /** `ink`: a pixel is inked or not, by an 8×8 ordered dither. `levels`: 0 to that many, rounded. */
  levels: number | 'ink'
}
/** A field ready to compile: its bytes, and where its memory holds what. */
export type Field = { bytes: Uint8Array; cols: number; rows: number; vars: number; points: { base: number; max: number }[]; out: number; pages: number }

/** The order in which an 8×8 dither inks its cells. */
export const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39,
  13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
]
/** Lent by Math: the only things a field calls outside itself. */
export const IMPORTS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, pow: Math.pow }
const LENT = Object.keys(IMPORTS)

const I32 = 0x7f
const F64 = 0x7c
const leb = (n: number): number[] => {
  const out: number[] = []
  let v = n >>> 0
  do {
    const byte = v & 127
    v >>>= 7
    out.push(v ? byte | 128 : byte)
  } while (v)
  return out
}
const i32 = (n: number): number[] => {
  // Signed, as a constant is.
  const out: number[] = []
  let v = n | 0
  for (;;) {
    const byte = v & 127
    v >>= 7
    if ((v === 0 && !(byte & 64)) || (v === -1 && byte & 64)) return [0x41, ...out, byte]
    out.push(byte | 128)
  }
}
const f64 = (v: number) => [0x44, ...new Uint8Array(new Float64Array([v]).buffer)]
const vector = (items: number[][]) => [...leb(items.length), ...items.flat()]
const text = (s: string) => [...leb(s.length), ...[...s].map(c => c.charCodeAt(0))]
const section = (id: number, body: number[]) => [id, ...leb(body.length), ...body]
const get = (at: number) => [0x20, ...leb(at)]
const set = (at: number) => [0x21, ...leb(at)]
const tee = (at: number) => [0x22, ...leb(at)]
const load = (offset: number) => [0x2b, 3, ...leb(offset)]
const store = (offset: number) => [0x39, 3, ...leb(offset)]
const [ADD, SUB, MUL, DIV] = [0xa0, 0xa1, 0xa2, 0xa3]
const COMPARE: Record<string, number> = { '==': 0x61, '!=': 0x62, '<': 0x63, '>': 0x64, '<=': 0x65, '>=': 0x66 }
const PLAIN: Record<string, number> = { abs: 0x99, ceil: 0x9b, floor: 0x9c, trunc_: 0x9d, sqrt: 0x9f }

/** Whether a tree reads x (1), y (2), both (3) or neither (0), knowing it of the names before it. */
function reads(node: Node, known: Map<string, number>): number {
  if (node.k === 'var') return known.get(node.n) ?? 0
  if (node.k === 'bin') return reads(node.a, known) | reads(node.b, known)
  if (node.k === 'call') return node.a.reduce((r, a) => r | reads(a, known), 0)
  return 0
}

/**
 * Writes the module that draws a field: it walks the cells, rounds each to a level, and leaves
 * the runs of equal cells in its memory as four integers (level, start, row, length). Values
 * that do not change down a column, or along a row, are worked out once. Every loop has its
 * end written in, so a pack cannot hang a session.
 */
export function writeField(spec: FieldSpec): Field {
  const { cols, rows } = spec
  const fns: Fns = { ...PRELUDE, ...spec.fns }

  // Memory: the picture's values, the dither, the columns' values, the points, then the runs.
  const known = new Map<string, number>([['x', 1], ['y', 2]])
  const lets = spec.lets.map(l => {
    const r = reads(l.tree, known)
    known.set(l.name, r)
    return { ...l, reads: r }
  })
  const table = spec.vars.length * 8
  let top = table + 64
  const columns = new Map(lets.filter(l => l.reads === 1).map(l => [l.name, (top += cols * 8) - cols * 8]))
  const points = spec.points.map(p => ({ ...p, base: (top += 8 + p.max * 32) - 8 - p.max * 32 }))
  const out = top
  const pages = Math.ceil((out + cols * rows * 16) / 65536)

  // Functions: the lent ones, the glow, those the formulas reach, then the walk itself.
  const GLOW = LENT.length
  const index = new Map<string, number>()
  const bodies: { arity: number; code: number[] }[] = []
  const writing: string[] = []
  type Where = Map<string, number[]> // how to read a name
  const values: Where = new Map(spec.vars.map((n, i) => [n, [...i32(0), ...load(i * 8)]]))

  const call = (name: string): number[] => {
    const f = held(fns, name)
    if (!f) throw new Error(`fonction inconnue « ${name} »`)
    if (writing.includes(name)) throw new Error(`${name} s’appelle elle-même`)
    let at = index.get(name)
    if (at === undefined) {
      writing.push(name)
      const own: Where = new Map(held(PRELUDE, name) === f ? [] : values)
      f.params.forEach((p, i) => own.set(p, get(i)))
      const code = write(f.body, own)
      writing.pop()
      at = GLOW + 1 + bodies.length
      bodies.push({ arity: f.params.length, code })
      index.set(name, at)
    }
    return [0x10, ...leb(at)]
  }
  /** A tree as a condition: an integer, not zero when it holds. */
  const test = (node: Node, where: Where): number[] => {
    if (node.k === 'bin' && COMPARE[node.o] !== undefined) return [...write(node.a, where), ...write(node.b, where), COMPARE[node.o] as number]
    if (node.k === 'bin' && (node.o === '&&' || node.o === '||')) return [...test(node.a, where), ...test(node.b, where), node.o === '&&' ? 0x71 : 0x72]
    return [...write(node, where), ...f64(0), 0x62]
  }
  /** A tree as a number. */
  const write = (node: Node, where: Where): number[] => {
    if (node.k === 'num') return f64(node.v)
    if (node.k === 'text') throw new Error('un texte ne se dessine pas en pixels')
    if (node.k === 'var') {
      if (node.n === 'pi') return f64(Math.PI)
      const read = where.get(node.n)
      if (!read) throw new Error(`nom inconnu « ${node.n} »`)
      return read
    }
    if (node.k === 'bin') {
      const o = { '+': ADD, '-': SUB, '*': MUL, '/': DIV }[node.o]
      if (o !== undefined) return [...write(node.a, where), ...write(node.b, where), o]
      if (node.o === '%') return [...write(node.a, where), ...write(node.b, where), ...call('rem_')]
      return [...test(node, where), 0xb7]
    }
    const { n, a } = node
    if (n === 'if') {
      arity('if', 3, a.length)
      return [...test(a[0] as Node, where), 0x04, F64, ...write(a[1] as Node, where), 0x05, ...write(a[2] as Node, where), 0x0b]
    }
    if (n === 'glow') {
      arity('glow', 3, a.length)
      const set = a[0]?.k === 'var' ? points.find(p => p.name === (a[0] as { n: string }).n) : undefined
      if (!set) throw new Error('glow attend d’abord le nom d’un ensemble de points')
      return [...i32(set.base), ...write(a[1] as Node, where), ...write(a[2] as Node, where), 0x10, ...leb(GLOW)]
    }
    const own = held(fns, n)
    if (!own) {
      const wanted = held(JS, n)?.n ?? (n === 'trunc_' ? 1 : undefined)
      if (wanted === undefined) throw new Error(held(JS_ONLY, n) ? `${n} ne sert pas dans un champ de pixels` : `fonction inconnue « ${n} »`)
      arity(n, wanted, a.length)
    } else arity(n, own.params.length, a.length)
    const args = a.map(x => write(x, where))
    if (!own && (n === 'min' || n === 'max')) return args.reduce((all, x) => [...all, ...x, n === 'min' ? 0xa4 : 0xa5])
    if (!own && n === 'pow' && a[1]?.k === 'num' && a[1].v === 2) return [...(args[0] ?? []), ...call('square_')]
    const plain = held(PLAIN, n)
    if (plain !== undefined && !own) return [...args.flat(), plain]
    const lent = own ? -1 : LENT.indexOf(n)
    return [...args.flat(), ...(lent >= 0 ? [0x10, ...leb(lent)] : call(n))]
  }

  // glow(points, x, y): the sum of soft disks, each a·exp(−d²/r²). Locals: at, x, y, left, q, sum.
  const EXP = LENT.indexOf('exp')
  const glow = [
    ...[...get(0), ...load(0), 0xfc, 0x02, ...set(3), 0x02, 0x40, 0x03, 0x40, ...get(3), 0x45, 0x0d, 1],
    ...[...get(1), ...get(0), ...load(8), SUB, ...tee(4), ...get(4), MUL, ...get(2), ...get(0), ...load(16), SUB, ...tee(4), ...get(4), MUL, ADD, ...get(0), ...load(24), MUL, ...tee(4)],
    ...[...f64(9), 0x63, 0x04, 0x40, ...get(5), ...get(0), ...load(32), ...f64(0), ...get(4), SUB, 0x10, ...leb(EXP), MUL, ADD, ...set(5), 0x0b],
    ...[...get(0), ...i32(32), 0x6a, ...set(0), ...get(3), ...i32(1), 0x6b, ...set(3), 0x0c, 0, 0x0b, 0x0b, ...get(5)],
  ]

  // The walk. Integers: x, y, the run's level and start, this cell's level, where the next run goes.
  const [X, Y, AT, FROM, NOW, OUT] = [0, 1, 2, 3, 4, 5]
  const [FX, FY] = [6, 7]
  const local = new Map(lets.filter(l => l.reads !== 1).map((l, i) => [l.name, 8 + i]))
  const spot = (name: string) => (local.has(name) ? get(local.get(name) as number) : [...get(X), ...i32(3), 0x74, ...load(columns.get(name) as number)])
  const where: Where = new Map(values)
  where.set('x', get(FX))
  where.set('y', get(FY))
  const written = lets.map(l => {
    const code = write(l.tree, where)
    where.set(l.name, spot(l.name))
    return { ...l, code }
  })
  const own = (r: number) => written.filter(l => l.reads === r).flatMap(l => [...l.code, ...set(local.get(l.name) as number)])
  const asFloat = (from: number, to: number) => [...get(from), 0xb7, ...set(to)]
  const next = (at: number, end: number, body: number[]) => [...i32(0), ...set(at), 0x03, 0x40, ...body, ...get(at), ...i32(1), 0x6a, ...tee(at), ...i32(end), 0x48, 0x0d, 0, 0x0b]
  const shade = write(spec.shade, where)
  const level =
    spec.levels === 'ink'
      ? [...shade, ...f64(64), MUL, ...get(Y), ...i32(7), 0x71, ...i32(3), 0x74, ...get(X), ...i32(7), 0x71, 0x72, 0x2d, 0, ...leb(table), 0xb7, ...f64(0.5), ADD, 0x64]
      : [...shade, ...f64(0), 0xa5, ...f64(1), 0xa4, ...f64(spec.levels), MUL, ...f64(0.5), ADD, 0x9c, 0xfc, 0x02]
  const put = (offset: number, value: number[]) => [...get(OUT), ...value, 0x36, 2, ...leb(offset)]
  const emit = [
    // At a change of level, the run that ends goes out; level 0 is left as the ground.
    ...[...get(NOW), ...get(AT), 0x47, 0x04, 0x40, ...get(AT), ...i32(0), 0x4a, 0x04, 0x40],
    ...[...put(0, get(AT)), ...put(4, get(FROM)), ...put(8, get(Y)), ...put(12, [...get(X), ...get(FROM), 0x6b]), ...get(OUT), ...i32(16), 0x6a, ...set(OUT), 0x0b],
    ...[...get(X), ...set(FROM), ...get(NOW), ...set(AT), 0x0b],
  ]
  const byColumn = written.filter(l => l.reads === 1)
  const walk = [
    ...own(0),
    ...(byColumn.length ? next(X, cols, [...asFloat(X, FX), ...byColumn.flatMap(l => [...get(X), ...i32(3), 0x74, ...l.code, ...store(columns.get(l.name) as number)])]) : []),
    ...[...i32(out), ...set(OUT)],
    ...next(Y, rows, [
      ...[...asFloat(Y, FY), ...own(2), ...i32(0), ...set(FROM), ...i32(-1), ...set(AT)],
      ...next(X, cols, [...asFloat(X, FX), ...own(3), ...level, ...set(NOW), ...emit]),
      ...[...i32(-1), ...set(NOW), ...emit],
    ]),
    ...[...get(OUT), ...i32(out), 0x6b, ...i32(4), 0x75],
  ]

  const widest = Math.max(2, ...bodies.map(b => b.arity))
  const types = [...Array.from({ length: widest + 1 }, (_, n) => [0x60, ...vector(Array(n).fill([F64])), 1, F64]), [0x60, 3, I32, F64, F64, 1, F64], [0x60, 0, 1, I32]]
  const body = (locals: [number, number][], code: number[]) => {
    const all = [...vector(locals.filter(([n]) => n > 0).map(([n, type]) => [...leb(n), type])), ...code, 0x0b]
    return [...leb(all.length), ...all]
  }
  const bytes = new Uint8Array([
    ...[0, 0x61, 0x73, 0x6d, 1, 0, 0, 0],
    ...section(1, vector(types)),
    ...section(2, vector(LENT.map(n => [...text('m'), ...text(n), 0, n === 'pow' ? 2 : 1]))),
    ...section(3, vector([[widest + 1], ...bodies.map(b => [b.arity]), [widest + 2]])),
    ...section(5, vector([[1, ...leb(pages), ...leb(pages)]])),
    ...section(7, vector([[...text('memory'), 2, 0], [...text('walk'), 0, ...leb(GLOW + 1 + bodies.length)]])),
    ...section(10, vector([body([[1, I32], [2, F64]], glow), ...bodies.map(b => body([], b.code)), body([[6, I32], [2 + local.size, F64]], walk)])),
  ])
  return { bytes, cols, rows, vars: spec.vars.length, points: points.map(p => ({ base: p.base, max: p.max })), out, pages }
}

export type FieldExports = { memory: { buffer: ArrayBuffer }; walk: () => number }

/** Draws a field with these values and points (x, y, radius, strength each): its runs, four integers each. */
export function runField(field: Field, exports: FieldExports, values: Vars, points: readonly number[][]): Int32Array {
  const floats = new Float64Array(exports.memory.buffer, 0, field.out >> 3)
  for (let i = 0; i < field.vars; i++) floats[i] = Number(values[i] ?? 0)
  new Uint8Array(exports.memory.buffer, field.vars * 8, 64).set(BAYER)
  field.points.forEach((p, k) => {
    const flat = points[k] ?? []
    const at = p.base >> 3
    const n = Math.min(p.max, flat.length >> 2)
    floats[at] = n
    for (let i = 0; i < n; i++) {
      const [x = 0, y = 0, r = 1, a = 0] = flat.slice(i * 4, i * 4 + 4)
      floats.set([x, y, 1 / (r * r), a], at + 1 + i * 4)
    }
  })
  return new Int32Array(exports.memory.buffer, field.out, exports.walk() * 4)
}
