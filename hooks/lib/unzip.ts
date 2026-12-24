// Reads the theme files inside a .skill or a .zip, zips within zips included. Nothing is
// written to disk, and only what may hold a theme is unpacked, within limits. Pure.

/** A theme file as text, and the name of the file it came in. */
export type Found = { from: string; text: string }

/** A file's bytes, from the base64 the engine reads them in. */
export const bytesOf = (base64: string): Uint8Array => Uint8Array.from(atob(base64), c => c.charCodeAt(0))

const MAX_ENTRIES = 500
const MAX_SIZE = 4 * 1024 * 1024

const LENGTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258]
const LENGTH_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0]
const DISTANCES = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577]
const DISTANCE_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13]
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15]

type Codes = { counts: Uint16Array; symbols: Uint16Array }
/** A Huffman code from the length of each symbol's word. */
function codes(lengths: ArrayLike<number>): Codes {
  const counts = new Uint16Array(16)
  for (let i = 0; i < lengths.length; i++) counts[lengths[i] ?? 0]!++
  counts[0] = 0
  const at = new Uint16Array(16)
  for (let i = 1; i < 16; i++) at[i] = at[i - 1]! + counts[i - 1]!
  const symbols = new Uint16Array(lengths.length)
  for (let i = 0; i < lengths.length; i++) if (lengths[i]) symbols[at[lengths[i]!]!++] = i
  return { counts, symbols }
}

/** Undoes “deflate”; throws on what is broken, or larger than the `size` announced. */
export function inflate(input: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size)
  let [at, held, left, end] = [0, 0, 0, 0]
  const bits = (n: number): number => {
    while (left < n) {
      if (at >= input.length) throw new Error('archive abîmée')
      held |= input[at++]! << left
      left += 8
    }
    const v = held & ((1 << n) - 1)
    held >>>= n
    left -= n
    return v
  }
  const symbol = ({ counts, symbols }: Codes): number => {
    let [code, first, index] = [0, 0, 0]
    for (let n = 1; n < 16; n++) {
      code |= bits(1)
      const count = counts[n]!
      if (code - count < first) return symbols[index + code - first]!
      index += count
      first = (first + count) << 1
      code <<= 1
    }
    throw new Error('archive abîmée')
  }
  const put = (byte: number) => {
    if (end >= size) throw new Error('archive abîmée')
    out[end++] = byte
  }
  for (let last = 0; !last; ) {
    last = bits(1)
    const kind = bits(2)
    if (kind === 0) {
      held = left = 0
      const n = input[at]! | (input[at + 1]! << 8)
      at += 4
      if (at + n > input.length) throw new Error('archive abîmée')
      for (let i = 0; i < n; i++) put(input[at++]!)
      continue
    }
    if (kind === 3) throw new Error('archive abîmée')
    let words: Codes
    let backs: Codes
    if (kind === 1) {
      words = codes(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)))
      backs = codes(Array(30).fill(5))
    } else {
      const [n, m, k] = [bits(5) + 257, bits(5) + 1, bits(4) + 4]
      const small = new Uint8Array(19)
      for (let i = 0; i < k; i++) small[ORDER[i]!] = bits(3)
      const reader = codes(small)
      const lengths = new Uint8Array(n + m)
      for (let i = 0; i < n + m; ) {
        const s = symbol(reader)
        if (s < 16) lengths[i++] = s
        else {
          const [value, times] = s === 16 ? [lengths[i - 1] ?? 0, 3 + bits(2)] : [0, s === 17 ? 3 + bits(3) : 11 + bits(7)]
          for (let j = 0; j < times && i < n + m; j++) lengths[i++] = value
        }
      }
      words = codes(lengths.subarray(0, n))
      backs = codes(lengths.subarray(n))
    }
    for (;;) {
      const s = symbol(words)
      if (s === 256) break
      if (s < 256) {
        put(s)
        continue
      }
      const length = LENGTHS[s - 257]! + bits(LENGTH_BITS[s - 257]!)
      const d = symbol(backs)
      const from = end - (DISTANCES[d]! + bits(DISTANCE_BITS[d]!))
      if (!(from >= 0)) throw new Error('archive abîmée')
      for (let i = 0; i < length; i++) put(out[from + i]!)
    }
  }
  return out.subarray(0, end)
}

/** The files of a zip that `wanted` keeps, unpacked. */
function entries(zip: Uint8Array, wanted: (name: string) => boolean): { name: string; bytes: Uint8Array }[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  let tail = zip.length - 22
  while (tail >= 0 && view.getUint32(tail, true) !== 0x06054b50) tail--
  if (tail < 0) throw new Error('ce n’est pas une archive ZIP')
  const count = Math.min(MAX_ENTRIES, view.getUint16(tail + 10, true))
  let at = view.getUint32(tail + 16, true)
  const out: { name: string; bytes: Uint8Array }[] = []
  for (let i = 0; i < count && view.getUint32(at, true) === 0x02014b50; i++) {
    const [method, packed, size] = [view.getUint16(at + 10, true), view.getUint32(at + 20, true), view.getUint32(at + 24, true)]
    const [nameLength, extra, comment, start] = [view.getUint16(at + 28, true), view.getUint16(at + 30, true), view.getUint16(at + 32, true), view.getUint32(at + 42, true)]
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength))
    at += 46 + nameLength + extra + comment
    if (!wanted(name)) continue
    if (size > MAX_SIZE) throw new Error(`${name} : trop gros`)
    const body = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true)
    const bytes = zip.subarray(body, body + packed)
    out.push({ name, bytes: method === 8 ? inflate(bytes, size) : bytes })
  }
  return out
}

const isArchive = (name: string) => /\.(skill|zip)$/i.test(name)
/** The theme files in an archive, and in the archives it holds: a ZIP of skills is one of zips. */
export function themeFilesIn(zip: Uint8Array, from: string, deep = 2): Found[] {
  const found: Found[] = []
  for (const { name, bytes } of entries(zip, n => !/(^|\/)(__MACOSX\/|\.)/.test(n) && (/\.json$/i.test(n) || (deep > 1 && isArchive(n))))) {
    if (isArchive(name)) found.push(...themeFilesIn(bytes, name.split('/').pop() ?? name, deep - 1))
    else found.push({ from, text: new TextDecoder().decode(bytes) })
  }
  return found
}
