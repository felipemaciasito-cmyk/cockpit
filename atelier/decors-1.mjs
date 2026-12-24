import { S, F, box, lin, rad, ridge, taps, waves, warm, dark, light, mix } from './base.mjs'
import fs from 'fs'
const theme = n => JSON.parse(fs.readFileSync(new URL(`../themes/${n}/cockpit-theme.json`, import.meta.url)))
const U = { u: '(x+0.5)/100', v: '(y+0.5)/100' }
const swap = (o, pairs) => JSON.parse(pairs.reduce((s, [a, b]) => s.split(a).join(b), JSON.stringify(o)))
export const A = []
const add = (theme, id, name, tags, desc, react, look, glass, scene, more = {}) => A.push({ theme, id, name, tags, desc, react, ...look, glass, scene, ...more })

// ------------------------------------------------------------------ Abysses
add('abysses', 'plongee', 'Plongée', ['calme'], 'La lampe de surface s’éloigne à mesure que tu descends. Une échelle fine, à droite, donne la profondeur.', 'Le contexte fait descendre le repère ; 100 % vaut 1 000 m.',
  dark('#01060c', '#def7f4', '#2fd0c2', { bg: '#0b3340', fg: '#e4fffb', r: '18px 18px 4px 18px' }), { blur: 0, opacity: 0.35 },
  S({ align: 'xMaxYMid', defs: rad('surf', 170, -30, '{190-ctx*0.7}', [[0, '#1d7f86', 0.55], [0.5, '#0d4a58', 0.3], [1, '#01060c', 0]]),
    layers: [box('#020a12'), box('url(#surf)'),
      { repeat: 26, let: { x: '320*rand(i+3)+5*sin(t*0.05+i)', y: '204*fract(rand(i+40)-t*0.0018)' }, svg: '<circle cx="{x}" cy="{y}" r="{0.5+0.6*rand(i+70)}" fill="#7fe9dc" opacity="{0.16+0.22*rand(i+9)+0.1*energy}"/>' },
      { repeat: 21, path: 'M312 {20+i*8}h-{if(i%5==0,9,4)}', svg: '<path d="{path}" stroke="#2a6d75" stroke-width=".7" fill="none"/>' },
      { svg: '<path d="M312 20V{20+ctx*1.6}" stroke="#2fd0c2" stroke-width="1" opacity=".8"/><circle cx="312" cy="{20+ctx*1.6}" r="2.2" fill="#7ff5e6"/>' },
      { text: '{round(ctx)*10} M', x: 299, y: '17.5+ctx*1.6', px: 1, right: true, svg: '<path d="{path}" fill="#8fdcd6" opacity=".6"/>' }] }))
add('abysses', 'lagon', 'Lagon', ['clair', 'calme'], 'La même eau, tout près de la surface : claire, avec des reflets de soleil qui ondulent au ralenti.', 'L’eau prend un peu de profondeur quand le contexte se remplit.',
  light('#e3f4f3', '#0f3338', '#0f7a7c', { bg: '#c9ebe9', fg: '#0c3a3e', r: '18px 18px 4px 18px' }), { blur: 0, opacity: 0.35 },
  F({ fn: { 'line(a,b)': '(1-abs(2*noise(a,b)-1))^7' }, layers: [{ cols: 160, rows: 100, steps: 6, cell: 0.25, colors: ['#a5d6d9', '#c2e6e6', '#d9f0ef', '#eefaf8'], let: { ...U, bend: 'noise(u*2+t*0.02,v*2)' }, shade: '0.86-v*(0.24+ctx*0.0042)+0.3*(1-v*0.7)*max(line(u*3.2+bend+t*0.015,v*4.5-t*0.012),0.7*line(u*5.5-bend,v*7+t*0.018))' }] }))
add('abysses', 'sillage', 'Sillage', ['clic', 'sombre'], 'Du plancton éteint dans l’eau noire. Il ne brille que quand quelque chose passe.', 'Clique : un anneau de plancton s’allume et s’éloigne. Quand tu écris, le fond scintille à peine.',
  dark('#01060c', '#def7f4', '#2fd0c2', { bg: '#0b3340', fg: '#e4fffb', r: '18px 18px 4px 18px' }), { blur: 0, opacity: 0.3 },
  S({ let: taps(), fn: waves(26, 15, 6), defs: lin('d', 0, 0, 0, 200, [[0, '#052430'], [0.6, '#020d15'], [1, '#01060c']]),
    layers: [box('url(#d)'),
      { repeat: 190, let: { x: '320*rand(i+5)+4*sin(t*0.06+i)', y: '200*rand(i+205)+3*cos(t*0.05+i*2)', g: 'max(wave(x,y),energy*0.45*rand(i+90)*(y/200)^2)' }, svg: '<circle cx="{x}" cy="{y}" r="{0.5+0.5*rand(i+7)+1.1*g}" fill="#7ff5e6" opacity="{0.13+0.8*g}"/>' }] }))

// ------------------------------------------------------------------- Aurora
const auroraB = { bg: '#2b2540', fg: '#efe8ff', r: '14px' }
add('aurora', 'voile', 'Voile', ['calme'], 'Deux lueurs, l’une violette, l’autre turquoise, posées dans les coins. Rien d’autre.', 'La lueur turquoise s’étend avec le contexte.',
  dark('#10111b', '#e4e7f2', '#bd93f9', auroraB), { blur: 0, opacity: 0.3 },
  S({ defs: rad('v', '{36+12*sin(t*0.03)}', '{10+8*cos(t*0.025)}', 210, [[0, '#7a55c8', 0.42], [1, '#10111b', 0]]) + rad('q', '{300-10*sin(t*0.028)}', '{206-ctx*0.25}', '{110+ctx*1.2}', [[0, '#2f9f96', 0.4], [1, '#10111b', 0]]), layers: [box('#10111b'), box('url(#v)'), box('url(#q)')] }))
add('aurora', 'matin', 'Matin', ['clair', 'calme'], 'Les mêmes deux couleurs en plein jour : un papier très pâle, lavande d’un côté, menthe de l’autre.', 'La menthe gagne avec le contexte.',
  light('#f5f3fb', '#251f3a', '#6d3fd0', { bg: '#e6dcfb', fg: '#2a1f4a', r: '14px' }), { blur: 0, opacity: 0.25 },
  S({ defs: rad('v', '{30+12*sin(t*0.03)}', 0, 230, [[0, '#d5c3f7', 0.85], [1, '#f5f3fb', 0]]) + rad('q', '{305-10*sin(t*0.028)}', '{210-ctx*0.25}', '{120+ctx*1.1}', [[0, '#b7ead9', 0.9], [1, '#f5f3fb', 0]]), layers: [box('#f5f3fb'), box('url(#v)'), box('url(#q)')] }))
add('aurora', 'soie', 'Soie', ['clic', 'sombre'], 'Une nappe de fils tendus, du violet au turquoise, qui respire doucement en bas de l’écran.', 'Clique : tu pinces les fils, ils vibrent puis se calment en trois secondes.',
  dark('#10111b', '#e4e7f2', '#bd93f9', auroraB), { blur: 0, opacity: 0.3 },
  S({ let: taps(), fn: { 'p1(x,ax,a,k)': 'if(a>4,0,9*exp(0-((x-ax)/34)^2)*cos(a*4.2-k*0.18)*exp(0-a*1.1))', 'pluck(x,k)': 'p1(x,x0,a0,k)+p1(x,x1,a1,k)+p1(x,x2,a2,k)' },
    defs: lin('s', 0, 0, 320, 0, [[0, '#9b74e0'], [0.55, '#6f8fe0'], [1, '#4fc3b0']]),
    layers: [box('#10111b'), ...Array.from({ length: 20 }, (_, k) => ({ repeat: 54, let: { x: 'i*6.05-1' }, line: `{x} {${108 + k * 4.6}+${(16 - k * 0.35).toFixed(2)}*(noise(x*0.011+t*0.012,${(k * 0.09).toFixed(2)}+t*0.008)-0.5)*2+pluck(x,${k})}`, svg: `<path d="{path}" fill="none" stroke="url(#s)" stroke-width=".7" opacity="${(0.48 - Math.abs(k - 9) * 0.035).toFixed(2)}"/>` }))] }))

// -------------------------------------------------------------------- Bayer
const bayer = theme('bayer').addons.basic
add('bayer', 'maree', 'Marée basse', ['calme'], 'La mer s’est retirée : quelques lignes de points et un croissant de lune, gris sur noir, juste au-dessus de la barre.', 'La lune se remplit avec le contexte. Plus aucune vague ne saute quand tu écris.',
  dark('#000000', '#d6d2c6', '#d6d2c6', { bg: '#d6d2c6', fg: '#0e0e0c', r: '0' }), { blur: 0, opacity: 0 },
  { size: [800, 40], align: 'xMaxYMid', sized: true, fn: { 'side(u,v)': 'if(u*u+v*v>1,0,if(u*sin(pi*(1-ctx/100))+sqrt(max(0,1-u*u-v*v))*cos(pi*(1-ctx/100))>0,0.85,0.08))' }, layers: [{ cols: 800, rows: 40, ink: '#8f8b7f', shade: 'if(y>=27,(0.05+0.16*(0.5+0.5*sin(x*0.05+y*1.4+t*0.35))*(y-26)/14)*(1+1.6*exp(0-((x-748)/40)^2)),side((x-748)/12,(y-13)/12))' }] }, { place: 'conversation', ground: '#000000' })
add('bayer', 'papier', 'Papier', ['clair'], 'Le tirage imprimé : encre noire tramée sur papier crème, comme une vieille estampe de presse.', 'La lune devient un soleil qui se remplit avec le contexte.',
  light('#f3efe3', '#23211b', '#4a463a', { bg: '#23211b', fg: '#f3efe3', r: '0' }), { blur: 0, opacity: 0 },
  { size: [800, 56], align: 'xMaxYMid', sized: true, layers: [{ cols: 800, rows: 56, ink: '#2c2a22', let: { sun: 'hypot(x-742,y-24)', top: '36+1.4*sin(x*0.03+t*0.25)' }, shade: 'if(y>=top,(0.1+0.34*(0.5+0.5*sin(x*0.06+y*1.2+t*0.5+1.4*sin(x*0.014)))^2)*(0.5+0.5*(y-34)/22)*(1-0.7*exp(0-((x-742)/26)^2)),if(sun<20,if((44-y)/40<ctx/100,0.62,0.14),if(sun<30,0.05,0.02*(y/36))))' }] }, { place: 'conversation', ground: '#f3efe3' })
add('bayer', 'pleine-lune', 'Pleine lune', ['clic', 'sombre'], 'La lune passe derrière la conversation, énorme et très sombre. Sa trame reste sous le seuil de gêne.', 'Clique : un caillou tombe dans la mer et fait des ronds. La lune se remplit avec le contexte.',
  dark('#050505', '#e2decf', '#e2decf', { bg: '#d6d2c6', fg: '#0e0e0c', r: '0' }), { blur: 0, opacity: 0.35 },
  { size: [320, 187], let: taps(320, 187), fn: { ...waves(20, 5, 5), 'pit(u,v,a,b,r)': 'if(hypot(u-a,v-b)<r,0.55,1)', 'face(u,v)': 'if(u*u+v*v>1,0,max(0.05,0.5*max(0,u*sin(pi*(1-ctx/100))+sqrt(max(0,1-u*u-v*v))*cos(pi*(1-ctx/100))))*pit(u,v,0.3,0-0.28,0.22)*pit(u,v,0-0.24,0.2,0.17)*pit(u,v,0.36,0.3,0.12)*pit(u,v,0-0.4,0-0.3,0.13))' },
    layers: [{ svg: '<rect width="320" height="200" fill="#050505"/>' }, { cols: 320, rows: 187, ink: '#5c594f', shade: 'if(y<156,face((x-236)/62,(y-84)/62),0.05+0.13*(0.5+0.5*sin(x*0.09+y*0.9+t*0.4))*((y-150)/50)+0.22*exp(0-((x-236)/(16+(y-156)*0.8))^2)*(0.5+0.5*sin(y*1.7-t*0.5))+if(y>158,0.6*min(1,w1(x,156+(y-156)*3.2,x0,220,a0)+w1(x,156+(y-156)*3.2,x1,220,a1)+w1(x,156+(y-156)*3.2,x2,220,a2)),0))' }] })

// ----------------------------------------------------------------- Blizzard
const blizB = { bg: '#1d3444', fg: '#eaf6fd', r: '12px' }
const ground = (fill, line, y = 186, up = 0.3) => ({ repeat: 41, let: { x: 'i*8' }, line: `{x} {${y}-ctx*${up}-9*noise(x*0.018,3)-1.5*noise(x*0.12,7)}`, svg: `<path d="{path}L320 202L0 202Z" fill="${fill}"/>${line ? `<path d="{path}" fill="none" stroke="${line}" stroke-width=".6" opacity=".6"/>` : ''}` })
const flakes = (n, ink, o, sp = 1) => ({ repeat: n, let: { z: 'rand(i+61)', y: `206*fract(rand(i+300)+t*${sp}*(0.004+0.005*z))-3`, x: '330*fract(rand(i)+0.0012*t)-5+5*sin(t*0.12+i)' }, svg: `<circle cx="{x}" cy="{y}" r="{0.6+1.1*z}" fill="${ink}" opacity="{${o}*(0.4+0.6*z)}"/>` })
add('blizzard', 'premiere-neige', 'Première neige', ['calme'], 'Peu de flocons, gros et lents, sur une nuit bleue sans vent.', 'La neige monte avec le contexte, sans jamais bondir.',
  dark('#060c14', '#eaf4fa', '#8cc8ea', blizB), { blur: 0, opacity: 0.3 },
  S({ defs: lin('n', 0, 0, 0, 200, [[0, '#070d16'], [0.7, '#0f1e2d'], [1, '#17303f']]) + lin('g', 0, 150, 0, 200, [[0, '#47667a'], [1, '#1d3240']]), layers: [box('url(#n)'), ridge(168, 26, 0.013, 4, '#0c1824'), flakes(38, '#d9ebf5', 0.6), ground('url(#g)', '#86a5b6')] }))
add('blizzard', 'jour-blanc', 'Jour blanc', ['clair', 'calme'], 'Le même paysage en plein jour : ciel de lait, collines effacées, neige bleutée.', 'La neige monte avec le contexte.',
  light('#eaf1f6', '#1a2c38', '#256a94', { bg: '#d3e4ef', fg: '#14303f', r: '12px' }), { blur: 0, opacity: 0.28 },
  S({ defs: lin('n', 0, 0, 0, 200, [[0, '#e3ecf3'], [1, '#f3f7fa']]), layers: [box('url(#n)'), ridge(150, 44, 0.012, 4, '#d9e5ed'), ridge(168, 30, 0.018, 9, '#cddde7'), flakes(38, '#9fbccd', 0.75), ground('#fbfdfe', '#b4cbd9')] }))
const pine = (x, y, s, c) => `<path d="M${x} ${y}l${-7 * s} ${11 * s}h${4 * s}l${-6 * s} ${11 * s}h${18 * s}l${-6 * s} ${-11 * s}h${4 * s}Z" fill="${c}"/>`
add('blizzard', 'refuge', 'Refuge', ['clic', 'sombre'], 'Une cabane dans la nuit polaire, une fenêtre éclairée. La cheminée fume quand Claude travaille.', 'Clique : tu allumes ou éteins la lanterne du porche. La lumière monte quand une réponse est prête.',
  dark('#060c14', '#eaf4fa', '#8cc8ea', blizB), { blur: 0, opacity: 0.28 },
  S({ align: 'xMidYMax', let: { lamp: 'clicks%2', glow: '0.5+0.3*working+if(done>=0&&done<6000,0.5*(1-done/6000),0)+0.03*sin(t*0.7)' },
    defs: lin('n', 0, 0, 0, 200, [[0, '#070d16'], [0.7, '#0f1e2d'], [1, '#17303f']]) + lin('g', 0, 150, 0, 200, [[0, '#45647a'], [1, '#1d3240']]) + rad('w', 276, 160, 46, [[0, '#ffb45e', 0.55], [1, '#ffb45e', 0]]) + rad('l', 249, 160, 34, [[0, '#ffcf8a', 0.7], [1, '#ffcf8a', 0]]),
    layers: [box('url(#n)'), ridge(158, 40, 0.013, 4, '#0c1824'), { svg: pine(236, 144, 1.1, '#0a141d') + pine(309, 138, 1.3, '#0a141d') + pine(22, 142, 1.2, '#0a141d') + pine(40, 150, 0.9, '#0c1822') },
      { if: 'working', repeat: 6, let: { l: 'fract(t*0.05+i/6)' }, svg: '<circle cx="{292+l*16+2*sin(l*7+i)}" cy="{138-l*44}" r="{1.6+l*6}" fill="#8fa9b8" opacity="{0.2*(1-l)}"/>' },
      { svg: '<rect x="289" y="138" width="6" height="12" fill="#1a1512"/><path d="M258 158L277 142L300 158V178H258Z" fill="#231b16"/><path d="M253 159L277 {139.5-ctx*0.03}L305 159L301 160.5L277 144L257 160.5Z" fill="#a9c6d6"/><rect x="270" y="160" width="12" height="10" rx=".6" fill="#ffc478" opacity="{glow+0.15}"/><path d="M276 160v10M270 165h12" stroke="#3a2415" stroke-width=".9"/><circle cx="276" cy="160" r="46" fill="url(#w)" opacity="{glow}"/>' },
      { svg: '<path d="M253 160.5v-3h-4" stroke="#1a1512" stroke-width="1.2" fill="none"/><rect x="247" y="158" width="4" height="5" rx="1" fill="{if(lamp,\'#ffdf9e\',\'#2a211a\')}"/>' }, { if: 'lamp', svg: '<circle cx="249" cy="160" r="34" fill="url(#l)"/>' },
      ground('url(#g)', '#86a5b6', 187, 0.07), flakes(34, '#d9ebf5', 0.55)] }))

// ------------------------------------------------------------------- Boréal
const borB = { bg: '#123b3a', fg: '#d8fff0', r: '14px' }
const veil = (y0, amp, tall, seed, inks, o, dir = -1) => inks.map((ink, k) => ({ repeat: 122, let: { x: 'if(i<61,i,121-i)*5.4-2', y: dir < 0 ? `${y0}+${amp}*(noise(x*0.012+t*0.008,${seed})-0.5)*2` : `${y0}`, h: `${(1 - k / inks.length).toFixed(2)}*${tall}*(0.3+0.7*noise(x*0.02+t*0.012,${seed}+3))*(0.7+ctx*0.006)` }, line: `{x} {y+if(i<61,${dir}*h,0)}`, svg: `<path d="{path}Z" fill="${ink}" opacity="{${o}+0.03*energy}"/>` }))
const night = ['#4a3fa8', '#3f55a8', '#33729f', '#2f8f92', '#33a884', '#3fcf96'], day = ['#cfc8ee', '#c3d3ec', '#b5dce4', '#a9dfd4', '#9fdec4', '#93dcb9']
const stars = n => ({ repeat: n, svg: '<circle cx="{320*rand(i+11)}" cy="{110*rand(i+111)}" r="{0.25+0.4*rand(i+211)}" fill="#cfe9e6" opacity="{0.2+0.35*noise(i*3.7,t*0.08)}"/>' })
add('boreal', 'murmure', 'Murmure', ['calme'], 'Un seul voile, très bas en lumière, qui se déplace comme un nuage.', 'Le voile s’allonge un peu avec le contexte.',
  dark('#03080e', '#e6f6f2', '#3fe0a0', borB), { blur: 0, opacity: 0.3 },
  S({ layers: [box('#03080e'), stars(40), ...veil(88, 16, 74, 2, night, 0.085), ridge(176, 40, 0.02, 5, '#071019')] }))
add('boreal', 'aube', 'Aube', ['clair', 'calme'], 'L’aurore s’efface dans le petit matin : ciel de nacre, voile menthe à peine visible, montagnes bleu pâle.', 'Le voile s’allonge avec le contexte.',
  light('#eef1f3', '#1b2f36', '#18745c', { bg: '#d3ece3', fg: '#14392f', r: '14px' }), { blur: 0, opacity: 0.28 },
  S({ defs: lin('s', 0, 0, 0, 200, [[0, '#e2e7f1'], [0.55, '#f6efec'], [1, '#f4e6df']]), layers: [box('url(#s)'), ...veil(88, 16, 74, 2, day, 0.16), ridge(160, 46, 0.016, 8, '#d3dde4'), ridge(182, 40, 0.02, 5, '#bccbd5')] }))
add('boreal', 'lac', 'Lac', ['clic', 'sombre'], 'L’aurore se reflète dans un lac immobile, au pied des montagnes.', 'Clique : une pierre touche l’eau et les ronds traversent le reflet.',
  dark('#03080e', '#e6f6f2', '#3fe0a0', borB), { blur: 0, opacity: 0.28 },
  S({ let: taps(), defs: lin('e', 0, 134, 0, 200, [[0, '#0a1c26'], [1, '#040a10']]),
    layers: [box('#03080e'), stars(34), ...veil(74, 14, 64, 2, night, 0.1), ridge(140, 36, 0.022, 5, '#081420'), { svg: '<rect y="134" width="320" height="66" fill="url(#e)"/>' },
      ...veil(136, 0, 52, 2, night, 0.05, 1),
      { repeat: 15, svg: '<path d="M{320*rand(i+5)-30+3*sin(t*0.2+i)} {138+i*4.2}h{24+60*rand(i+25)}" stroke="#7fc9c0" stroke-width=".5" opacity="{0.05+0.05*rand(i)}"/>' },
      { repeat: 12, let: { k: 'floor(i/4)', a: 'if(click(k)<0,99,click(k)/1000)-(i%4)*0.55', r: 'a*17' }, if: 'a>0&&a<6', svg: '<ellipse cx="{cx(k)*320}" cy="{clamp(cy(k)*200,150,188)}" rx="{r}" ry="{r*0.24}" fill="none" stroke="#a9f5d2" stroke-width=".9" opacity="{0.6*(1-a/6)}"/>' }] }))

// ------------------------------------------------------------------- Braise
const brB = { bg: '#3a1a10', fg: '#ffe2c4', r: '14px 14px 3px 14px' }
add('braise', 'cendres', 'Cendres', ['calme'], 'Le feu est couvert : une cendre brune, avec quelques braises qui respirent dessous.', 'Le lit de braises s’épaissit avec le contexte.',
  dark('#0b0807', '#f5e3d8', '#f0a060', brB), { blur: 0, opacity: 0.3 },
  F({ align: 'xMidYMax', layers: [{ cols: 160, rows: 100, steps: 6, cell: 0.25, colors: ['#0b0807', '#17100d', '#2b1b14', '#5b2a17', '#a4532a'], let: { ...U, top: '0.86-ctx*0.0022-0.07*(noise(u*3,1)-0.5)', d: 'clamp((v-top)/(1.04-top),0,1)' }, shade: '0.16*clamp((v-0.45)*1.6,0,1)+d^0.8*(0.26+0.62*noise(u*7+t*0.012,v*9-t*0.02)^2*(0.75+0.25*sin(t*0.25+u*5))+0.1*energy)' }] }))
add('braise', 'terre-cuite', 'Terre cuite', ['clair', 'calme'], 'La chaleur sans la nuit : un fond d’argile claire et une lueur abricot au ras du sol.', 'La lueur monte avec le contexte.',
  light('#f8eee6', '#3a2219', '#a8481c', { bg: '#f3d6c2', fg: '#43210f', r: '14px 14px 3px 14px' }), { blur: 0, opacity: 0.25 },
  S({ align: 'xMidYMax', defs: lin('g', 0, '{150-ctx*0.6}', 0, 204, [[0, '#f8eee6', 0], [0.6, '#f0bf9c', 0.55], [1, '#e39a6c', 0.8]]), layers: [box('#f8eee6'), box('url(#g)'), { repeat: 22, let: { l: 'fract(rand(i)+t*0.006)' }, svg: '<circle cx="{320*rand(i+20)+6*sin(t*0.1+i)}" cy="{204-l*70}" r="{0.8+1.6*rand(i+9)}" fill="#d9763f" opacity="{0.4*(1-l)*min(1,l*6)}"/>' }] }))
add('braise', 'etincelles', 'Étincelles', ['clic', 'sombre'], 'Un lit de braises rouge sombre, bien en bas. L’air au-dessus reste vide.', 'Clique : tu remues le feu, une poignée d’étincelles s’envole et s’éteint. Chaque outil de Claude en lance une petite.',
  dark('#0b0605', '#f8e4d8', '#ffb04d', brB), { blur: 0, opacity: 0.28 },
  S({ align: 'xMidYMax', defs: lin('g', 0, '{176-ctx*0.4}', 0, 204, [[0, '#7a2210', 0], [0.6, '#7d2710', 0.5], [1, '#b04c1f', 0.75]]), layers: [box('#0b0605'), box('url(#g)'),
    { repeat: 46, let: { g: 'noise(i*3.1,t*0.12)' }, svg: '<ellipse cx="{320*rand(i+3)}" cy="{200-8*rand(i+30)}" rx="{3+5*rand(i+60)}" ry="{1.5+2*rand(i+80)}" fill="#ff9a4d" opacity="{0.06+0.26*g*g}"/>' },
    { repeat: 54, let: { k: 'floor(i/18)', a: 'if(click(k)<0,99,click(k)/1000)', r: 'rand(i+k*50)', q: 'rand(i+400)' }, if: 'a<2+3*q', svg: '<circle cx="{cx(k)*320+(r-0.5)*46*sqrt(a+0.05)+4*sin(a*2+i)}" cy="{cy(k)*200-a*(9+20*q)}" r="{0.7+0.9*r}" fill="#ffc27a" opacity="{0.95*(1-a/(2+3*q))}"/>' },
    { repeat: 'min(calls,5)*4', let: { k: 'floor(i/4)', a: 'call(k)/1000', s: 'rand(tools-k)', q: 'rand(i+90)' }, if: 'a<4', svg: '<circle cx="{40+240*s+(q-0.5)*22*sqrt(a+0.05)}" cy="{190-a*(10+14*q)}" r="{0.6+0.7*q}" fill="#ffb06a" opacity="{0.75*(1-a/4)}"/>' }] }))

// ------------------------------------------------------------------- Bulles
add('bulles', 'respiration', 'Respiration', ['clair', 'calme'], 'Trois grandes bulles presque transparentes, qui se gonflent et se dégonflent lentement, comme un souffle.', 'Aucune réaction à l’écriture : c’est le plus reposant des trois.',
  light('#f5f2fc', '#1f1936', '#5a4fe0', { bg: '#e4e6fd', fg: '#1a2350', r: '24px' }), { blur: 0, opacity: 0.2 },
  S({ let: { b: 'sin(t*0.42)' }, defs: lin('s', 0, 0, 320, 200, [[0, '#f8f0fa'], [1, '#edf2fd']]) + rad('i', '.5', '.5', '.5', [[0, '#ffffff', 0]]).replace('gradientUnits="userSpaceOnUse" ', '').replace('<stop offset="0" stop-color="#ffffff" stop-opacity="0"/>', '<stop offset=".6" stop-color="#ffffff" stop-opacity="0"/><stop offset=".86" stop-color="#d9c8ff" stop-opacity=".3"/><stop offset=".96" stop-color="#b9e0ff" stop-opacity=".5"/><stop offset="1" stop-color="#ffc9e6" stop-opacity=".6"/>'),
    layers: [box('url(#s)'), { svg: '<circle cx="258" cy="{66+2*b}" r="{74+3.5*b}" fill="url(#i)"/><circle cx="46" cy="{152-2*b}" r="{58-3*b}" fill="url(#i)"/><circle cx="196" cy="{186+1.5*b}" r="{30+1.5*b}" fill="url(#i)"/><path d="M212 26q10 -12 26 -15" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".9"/>' }] }))
const rim = '<linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9fd0"/><stop offset=".5" stop-color="#9f9bff"/><stop offset="1" stop-color="#6fe0d0"/></linearGradient>'
add('bulles', 'nuit', 'Nuit', ['sombre', 'calme'], 'Les bulles en pleine nuit : il ne reste que leur bord irisé, fin comme un cheveu.', 'Il y en a un peu plus quand le contexte se remplit.',
  dark('#0f0e1a', '#ece8fb', '#a79bff', { bg: '#29264a', fg: '#efeaff', r: '24px' }), { blur: 0, opacity: 0.28 },
  S({ defs: rim + lin('s', 0, 0, 320, 200, [[0, '#14111f'], [1, '#0b111c']]), layers: [box('url(#s)'), { repeat: '9+ctx/12', let: { r: '7+24*rand(i+2)^2', x: '320*fract(0.15+i*0.618)+6*sin(t*0.05+i)', y: '230-260*fract(rand(i+40)+t*(0.0016+0.0014*rand(i)))' }, svg: '<circle cx="{x}" cy="{y}" r="{r}" fill="#a79bff" fill-opacity=".025" stroke="url(#r)" stroke-width=".8" opacity=".55"/><path d="M{x-r*0.55} {y-r*0.45}q{r*0.15} -{r*0.25} {r*0.42} -{r*0.3}" stroke="#fff" stroke-width=".9" stroke-linecap="round" fill="none" opacity=".4"/>' }] }))
add('bulles', 'eclats', 'Éclats', ['clic', 'clair'], 'Des bulles bien rondes sur fond pastel. Elles montent sans se presser.', 'Clique sur une bulle : elle éclate en gouttelettes, puis une petite renaît au même endroit.',
  light('#f4f0fd', '#1c1730', '#5a4fe0', { bg: '#e4e6fd', fg: '#1a2350', r: '24px' }), { blur: 0, opacity: 0.25 },
  S({ let: taps(), defs: rim + lin('s', 0, 0, 320, 200, [[0, '#fbeef8'], [1, '#e9f1ff']]), fn: { 'hit(x,y,r,ax,ay,a)': 'if(a<7&&hypot(x-ax,y-ay)<r+5,clamp((a-3)/4,0,1),1)' },
    layers: [box('url(#s)'), { repeat: 13, let: { g: '9+17*rand(i+2)', x: '320*fract(0.1+i*0.618)+6*sin(t*0.05+i)', y: '226-250*fract(rand(i+40)+t*(0.0016+0.0014*rand(i)))', r: 'g*min(hit(x,y,g,x0,y0,a0),min(hit(x,y,g,x1,y1,a1),hit(x,y,g,x2,y2,a2)))' }, if: 'r>0.5', svg: '<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" fill-opacity=".35" stroke="url(#r)" stroke-width="1.1" opacity=".8"/><path d="M{x-r*0.55} {y-r*0.45}q{r*0.15} -{r*0.25} {r*0.42} -{r*0.3}" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/>' },
      { repeat: 36, let: { k: 'floor(i/12)', a: 'if(click(k)<0,99,click(k)/1000)', q: '(i%12)*0.5236+rand(k)', d: '6+22*(1-exp(0-a*2.2))' }, if: 'a<1.8', svg: '<circle cx="{cx(k)*320+d*cos(q)}" cy="{cy(k)*200+d*sin(q)+a*a*3}" r="{1.5*(1-a/1.8)+0.3}" fill="{if(i%3==0,\'#ff9fd0\',if(i%3==1,\'#8f8bff\',\'#5fd6c4\'))}" opacity="{1-a/1.8}"/>' }] }))
export { add, U, swap, theme }
