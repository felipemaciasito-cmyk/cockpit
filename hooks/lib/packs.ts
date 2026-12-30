// Themes: one .json for a theme and all its AddOns. cockpit holds none: it uses the ones
// installed as skills, and those the person imports. Pure: the caller reads, writes and draws.

import type { ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { AUTO_THEME, ROLES, stripComments } from './config'
import type { BandStyle, Role } from './config'
import { held } from './formula'
import { makeColors } from './make-colors.js'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
type Said = { fr: string; en: string }

/** A pack as its file has it, once read: checked where it is used. */
export type Pack = Obj & { theme: string }

/** What a theme does to the app, beyond cockpit's own band. */
export type Look = {
  /** The scene's name on `$.theme.set`. */
  id: string
  alt: string
  /** Behind the app, or in the conversation: over the band, and at each answer's end with `horizon`. */
  place: 'fond' | 'conversation'
  scene?: Obj
  horizon?: Obj
  /** The arguments of `$.theme.set`, richest first: a build that refuses one tries the next. */
  sets: () => ThemeSetArgs[]
}
/** One way a theme comes: `basic`, and what else its pack offers. */
export type AddOn = { id: string; name: string; description: Said; preview?: string; colors: Record<Role, string>; band?: BandStyle; look?: Look }
export type Theme = { name: string; title: string; description: Said; addons: Record<string, AddOn> }
/** A theme under one of its AddOns: what the drawings read. */
export type Skin = AddOn & { theme: Theme }

export const BASIC = 'basic'
/** The files that make a skill a theme for cockpit, or an AddOn for a theme installed beside it. */
export const THEME_FILES = ['cockpit-theme.json', 'cockpit-addon.json'] as const
const titled = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const said = (v: unknown, or: Said): Said => (typeof v === 'string' ? { fr: v, en: v } : isObj(v) && typeof v.fr === 'string' ? { fr: v.fr, en: typeof v.en === 'string' ? v.en : v.fr } : or)

/** Whether a text holds a pack: a JSON object that says so (`"cockpit": 1`) and names its theme. */
export function readPack(file: string, text: string): { pack?: Pack; problem?: string } {
  let raw: unknown
  try {
    raw = JSON.parse(stripComments(text))
  } catch (err) {
    return { problem: `${file} : JSON illisible (${(err as Error).message})` }
  }
  if (!isObj(raw)) return { problem: `${file} : objet attendu` }
  if (raw.cockpit === undefined) {
    // A theme file from before the packs: a name, a base and colors.
    if (!isObj(raw.colors)) return { problem: `${file} : ce n’est pas un thème cockpit (il manque "cockpit": 1 et "theme")` }
    const name = typeof raw.name === 'string' && raw.name ? raw.name : file.replace(/\.json$/i, '')
    return { pack: { ...raw, theme: name, base: typeof raw.base === 'string' ? raw.base : 'auto' } }
  }
  if (raw.cockpit !== 1) return { problem: `${file} : format ${String(raw.cockpit)} inconnu, mets cockpit à jour` }
  if (typeof raw.theme !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(raw.theme)) return { problem: `${file} : "theme" doit être un nom court en minuscules, chiffres ou tirets` }
  return { pack: raw as Pack }
}

/** A pack over another of the same theme: its parts replace theirs, its AddOns join them. */
export const mergePacks = (under: Pack | undefined, over: Pack): Pack =>
  under ? { ...under, ...over, colors: { ...(isObj(under.colors) ? under.colors : {}), ...(isObj(over.colors) ? over.colors : {}) }, addons: { ...(isObj(under.addons) ? under.addons : {}), ...(isObj(over.addons) ? over.addons : {}) } } : over

/** The AddOns a pack brings when it has no theme of its own: they need theirs. */
export const loneAddOns = (pack: Pack): string[] => (pack.cockpit === undefined || isObj(pack.colors) || (isObj(pack.addons) && pack.addons[BASIC] !== undefined) ? [] : Object.keys(isObj(pack.addons) ? pack.addons : {}))

/** The theme a pack describes, and what is wrong in it. `packs` holds the base an older file names. */
export function themeFrom(pack: Pack, packs: Record<string, Pack> = {}): { theme: Theme; problems: string[] } {
  const problems: string[] = []
  const whole = typeof pack.base === 'string' && held(packs, pack.base) ? { ...mergePacks(held(packs, pack.base), pack), description: pack.description ?? pack.theme } : pack
  const name = pack.theme
  const title = typeof whole.title === 'string' && whole.title ? whole.title : titled(name)
  const description = said(whole.description, { fr: name, en: name })

  const paint = (over: unknown, under: Record<Role, string>, where: string): Record<Role, string> => {
    const out = { ...under }
    for (const [k, v] of Object.entries(isObj(over) ? over : {})) {
      if (!(ROLES as string[]).includes(k)) problems.push(`${name}${where} : rôle de couleur inconnu « ${k} » (${ROLES.join(', ')})`)
      else if (typeof v === 'string' && v) out[k as Role] = v
    }
    return out
  }
  const colors = paint(whole.colors, AUTO_THEME.colors, '')
  const addons: Record<string, AddOn> = {}
  const listed = isObj(whole.addons) ? whole.addons : {}
  // Every theme has its basic AddOn: the pack's, or the theme alone.
  for (const [id, raw] of Object.entries({ [BASIC]: {}, ...listed })) {
    if (!isObj(raw) || !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(id)) {
      problems.push(`${name}.addons.${id} : nom court en minuscules et objet attendus`)
      continue
    }
    const own = `.addons.${id}`
    const isBasic = id === BASIC
    const band = { ...(isObj(whole.band) ? whole.band : {}), ...(isObj(raw.band) ? raw.band : {}) } as Partial<BandStyle>
    if (band.scene !== undefined && !isObj(band.scene)) {
      problems.push(`${name}${own}.band.scene : objet attendu`)
      delete band.scene
    }
    const app = { ...(isObj(whole.app) ? whole.app : {}), ...(isObj(raw.app) ? raw.app : {}) }
    const look = isObj(whole.app) || isObj(raw.app) ? lookFrom(name, title, id, app, raw, m => problems.push(`${name}${own}${m}`)) : undefined
    addons[id] = {
      id,
      name: isBasic ? `${title} ${BASIC}` : typeof raw.name === 'string' && raw.name ? raw.name : titled(id),
      description: said(raw.description, isBasic ? description : { fr: '', en: '' }),
      ...(Array.isArray(raw.preview) ? { preview: raw.preview.join('\n') } : {}),
      colors: paint(raw.colors, colors, own),
      ...(typeof band.full === 'string' && typeof band.empty === 'string' ? { band: band as BandStyle } : {}),
      ...(look ? { look } : {}),
    }
  }
  return { theme: { name, title, description, addons }, problems }
}

const GRAYS = ['surface-0', 'surface-1', 'surface-2', 'surface-3', 'text-primary', 'text-secondary', 'text-muted']

/** An AddOn's look: the app's colors, what lies behind or in the conversation, the messages and the sounds. */
function lookFrom(theme: string, title: string, addon: string, app: Obj, raw: Obj, problem: (m: string) => void): Look | undefined {
  const grays = Array.isArray(app.grays) ? app.grays.filter((c): c is string => typeof c === 'string') : []
  const roles = isObj(app.roles) ? app.roles : {}
  const missing = ['accent', 'danger', 'success', 'warning', 'pro'].filter(r => typeof roles[r] !== 'string')
  if (grays.length !== GRAYS.length || missing.length) {
    problem(`.app : il faut "grays" (${GRAYS.length} couleurs : ${GRAYS.join(', ')}) et "roles" (${missing.join(', ') || 'complets'})`)
    return undefined
  }
  const mode = app.mode === 'light' ? 'light' : 'dark'
  const id = (addon === BASIC ? theme : `${theme}-${addon}`).replace(/[^\w-]+/g, '-')
  const place = raw.place === 'conversation' ? 'conversation' : 'fond'
  const scene = isObj(raw.scene) ? raw.scene : undefined
  const color = (typeof raw.ground === 'string' ? raw.ground : grays[0]) as `#${string}`
  const glass = { blur: 12, opacity: 0.72, ...(isObj(raw.glass) ? raw.glass : {}), tint: grays[0] as `#${string}` }
  // Worked out when the AddOn is put on: a palette is slow to make, and a pack may hold many.
  let made: ThemeSetArgs[] | undefined
  const sets = () => {
    if (made) return made
    const { theme: colors } = makeColors({
      label: `cockpit ${title}`,
      only: mode,
      roles: roles as Record<string, string>,
      [mode]: { gray: { anchors: Object.fromEntries(GRAYS.map((g, i) => [g, grays[i]])) } },
    } as Parameters<typeof makeColors>[0])
    const base: ThemeSetArgs = { colors, overrideColorScheme: mode, backdrop: scene && place === 'fond' ? { scene: id, glass } : { color } }
    const style = isObj(app.style) ? { style: app.style as ThemeStyle } : {}
    const sound = isObj(app.sound) ? { sound: app.sound as unknown as ThemeSound } : {}
    made = [{ ...base, ...style, ...sound }, { ...base, ...style }, base]
    return made
  }
  return { id, alt: typeof raw.alt === 'string' ? raw.alt : typeof app.alt === 'string' ? app.alt : title, place, ...(scene ? { scene } : {}), ...(isObj(raw.horizon) ? { horizon: raw.horizon } : {}), sets }
}

const AUTO_ADDON: AddOn = { id: BASIC, name: `Auto ${BASIC}`, description: AUTO_THEME.description, colors: AUTO_THEME.colors }
/** The theme cockpit has without any pack: it follows Claude Code's. */
export const AUTO: Theme = { name: 'auto', title: 'Auto', description: AUTO_THEME.description, addons: { [BASIC]: AUTO_ADDON } }

/** Reads “thermique bandes”: a theme, with an AddOn of its own or none. A theme's name may hold spaces. */
export function findTheme(themes: Record<string, Theme>, typed: string): { theme?: Theme; addon?: string } {
  const by = (n: string) => held(themes, n) ?? held(themes, n.toLowerCase()) ?? Object.values(themes).find(th => th.title.toLowerCase() === n.toLowerCase())
  const whole = by(typed)
  if (whole) return { theme: whole }
  const m = /^(.*\S)[\s/]+(\S+)$/.exec(typed)
  const theme = m ? by(m[1] ?? '') : undefined
  return theme ? { theme, addon: m?.[2] } : {}
}

/** An AddOn by its id or its name, however it is typed; the longest name that fits wins. */
export function findAddOn(theme: Theme, typed: string): AddOn | undefined {
  const s = typed.trim().toLowerCase()
  const all = Object.values(theme.addons)
  return all.find(a => a.id === s || a.name.toLowerCase() === s) ?? all.filter(a => s.includes(a.name.toLowerCase()) || s.split(/\W+/).includes(a.id)).sort((a, b) => b.name.length - a.name.length)[0]
}

/** The pack inside a text that says more: from its first brace to its last. */
export function packWithin(text: string): string | undefined {
  const [from, to] = [text.indexOf('{'), text.lastIndexOf('}')]
  if (from < 0 || to < from || !/"cockpit"\s*:/.test(text)) return undefined
  return text.slice(from, to + 1)
}
