import { describe, expect, test } from 'claude-code/testing'

import { DEFAULTS, parseConfig, parseThemeFile, resolveIcons, setInFile, stripComments, THEMES } from '../hooks/lib/config'

describe('settings file', () => {
  test('no file or an empty one gives the defaults', () => {
    expect(parseConfig(null)).toEqual({ config: DEFAULTS, problems: [] })
    expect(parseConfig('  ').problems).toEqual([])
  })

  test('the decided defaults', () => {
    expect(DEFAULTS.lang).toBe('fr')
    expect(DEFAULTS.thresholds).toEqual({ context: { warn: 50, crit: 80 }, limits: { warn: 50, crit: 85 } })
    expect(DEFAULTS.compact.buttonAt).toBe(70)
    expect(DEFAULTS.compact.remindAt).toBe(75)
    expect(DEFAULTS.guard.coldCacheTokens).toBe(100_000)
    expect(DEFAULTS.alerts.cacheLeadMinutes).toBe(2)
  })

  test('comments are allowed, known keys merge, the rest is reported', () => {
    const { config, problems } = parseConfig(`{
      // English please
      "lang": "en",
      "thresholds": { "context": { "warn": 60 } }, /* keep crit */
      "colour": "red",
      "compact": { "buttonAt": "soon" }
    }`)
    expect(config.lang).toBe('en')
    expect(config.thresholds.context).toEqual({ warn: 60, crit: 80 })
    expect(config.compact.buttonAt).toBe(70)
    expect(problems).toEqual(['colour : réglage inconnu', 'compact.buttonAt : nombre attendu'])
  })

  test('nonsense values fall back, one by one', () => {
    const { config, problems } = parseConfig('{"lang":"de","thresholds":{"limits":{"warn":90,"crit":80}},"compact":{"repoDir":"../x"},"bottom":{"segments":["git","weather"]}}')
    expect(config.lang).toBe('fr')
    expect(config.thresholds.limits).toEqual(DEFAULTS.thresholds.limits)
    expect(config.compact.repoDir).toBe('docs/cockpit')
    expect(config.bottom.segments).toEqual(['git'])
    expect(problems.length).toBe(4)
  })

  test('an unreadable file is reported and ignored', () => {
    const r = parseConfig('{ "lang": ')
    expect(r.config).toEqual(DEFAULTS)
    expect(r.problems[0]).toContain('JSON illisible')
  })

  test('strings keep their slashes', () => {
    expect(JSON.parse(stripComments('{"a":"http://x//y"} // c'))).toEqual({ a: 'http://x//y' })
  })

  test('one setting is written, checked, or removed', () => {
    const a = setInFile(null, 'thresholds.context.warn', 60)
    expect(JSON.parse(a.text ?? '')).toEqual({ thresholds: { context: { warn: 60 } } })
    const b = setInFile(a.text ?? '', 'lang', 'en')
    expect(JSON.parse(b.text ?? '')).toEqual({ thresholds: { context: { warn: 60 } }, lang: 'en' })
    expect(setInFile(b.text ?? '', 'lang', 'de').problem).toContain('inconnu')
    expect(setInFile(null, 'nope', 1).problem).toContain('réglage inconnu')
    expect(setInFile(null, 'thresholds.context.warn', 95).problem).toContain('warn < crit')
    expect(JSON.parse(setInFile(b.text ?? '', 'lang', undefined).text ?? '')).toEqual({ thresholds: { context: { warn: 60 } } })
    expect(setInFile('{ broken', 'lang', 'en').problem).toBeDefined()
  })
})

describe('themes and icons', () => {
  test('built-in themes give every role a color', () => {
    const roles = Object.keys(THEMES.auto!.colors)
    for (const theme of Object.values(THEMES)) expect(Object.keys(theme.colors).sort()).toEqual([...roles].sort())
  })

  test('a theme file is merged over its base; unknown roles are reported', () => {
    const r = parseThemeFile('sunset.json', '{ "base": "nord", "description": "coucher", "colors": { "ok": "#00ff00", "sky": "#0000ff" } }')
    expect(r.theme?.name).toBe('sunset')
    expect(r.theme?.colors.ok).toBe('#00ff00')
    expect(r.theme?.colors.git).toBe(THEMES.nord!.colors.git)
    expect(r.problem).toContain('sky')
    expect(parseThemeFile('x.json', '{}').problem).toContain('colors')
    expect(parseThemeFile('x.json', '{').problem).toContain('illisible')
  })

  test('ASCII where the terminal cannot draw Unicode, else the setting', () => {
    expect(resolveIcons('auto', { LANG: 'en_US.UTF-8' })).toBe('unicode')
    expect(resolveIcons('auto', {})).toBe('unicode')
    expect(resolveIcons('auto', { LANG: 'C' })).toBe('ascii')
    expect(resolveIcons('auto', { TERM: 'dumb', LANG: 'fr_FR.UTF-8' })).toBe('ascii')
    expect(resolveIcons('nerd', { TERM: 'dumb' })).toBe('nerd')
  })
})
