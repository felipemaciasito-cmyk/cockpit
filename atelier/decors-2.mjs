import { S, F, box, lin, rad, ridge, taps, waves, warm, dark, light, mix } from './base.mjs'
import { A, add, U, swap, theme } from './decors-1.mjs'
export { A }

// ------------------------------------------------------------------ Circuit
const track = { y: '5+i*7.6', a: '10+130*rand(i+1)', d: '8+floor(26*rand(i+30))', s: 'if(rand(i+60)>0.5,1,-1)', e: 'a+d+40+240*rand(i+90)' }
const D = 'M-2 {y}H{a}l{d} {d*s}H{e}'
const pads = (fill, ink) => ({ repeat: 26, let: track, if: 'e<318', svg: `<circle cx="{e}" cy="{y+d*s}" r="2.4" fill="${fill}" stroke="${ink}" stroke-width=".9"/>` })
const call = ink => ({ repeat: 'min(calls,3)', let: { k: 'floor(rand(tools-i)*26)', y: '5+k*7.6', a: '10+130*rand(k+1)', d: '8+floor(26*rand(k+30))', s: 'if(rand(k+60)>0.5,1,-1)', e: 'a+d+40+240*rand(k+90)', p: 'call(i)/5000' }, if: 'p<1', svg: `<path d="${D}" fill="none" pathLength="100" stroke="${ink}" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="10 200" stroke-dashoffset="{10-p*110}"/>` })
const cirB = { bg: '#0c2a1c', fg: '#ffe9b0', bd: '#8c7434', r: '2px 10px 2px 10px', mono: 1 }
add('circuit', 'veille', 'Veille', ['calme'], 'La carte est au repos : les pistes se devinent à peine, vert sombre sur vert noir.', 'Une seule impulsion, lente, par outil lancé. Les pastilles s’allument une à une avec le contexte.',
  dark('#050f0a', '#e4f5e6', '#d9b45a', cirB), { blur: 0, opacity: 0.3 },
  S({ layers: [box('#050f0a'), { repeat: 26, let: track, path: D, svg: '<path d="{path}" fill="none" stroke="#0e2e20" stroke-width=".9"/>' }, pads('#050f0a', '#174a34'), { repeat: 26, let: track, if: 'e<318&&rand(i+300)<ctx/100', svg: '<circle cx="{e}" cy="{y+d*s}" r="1.3" fill="#d9b45a" opacity=".75"/>' }, call('#d9b45a')] }))
add('circuit', 'epure', 'Épure', ['clair', 'calme'], 'Le plan de la carte, tel qu’un ingénieur le dessine : encre verte et fine sur papier blanc.', 'Les pastilles se remplissent avec le contexte.',
  light('#f3f7f3', '#16281e', '#1c7a4c', { bg: '#dcebe0', fg: '#143020', bd: '#a9cbb5', r: '2px 10px 2px 10px', mono: 1 }), { blur: 0, opacity: 0.28 },
  S({ defs: '<pattern id="q" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#e2ebe4" stroke-width=".6"/></pattern>', layers: [box('#f3f7f3'), box('url(#q)'), { repeat: 26, let: track, path: D, svg: '<path d="{path}" fill="none" stroke="#c9dfd1" stroke-width=".9"/>' }, pads('#f3f7f3', '#abcdb9'), { repeat: 26, let: track, if: 'e<318&&rand(i+300)<ctx/100', svg: '<circle cx="{e}" cy="{y+d*s}" r="1.3" fill="#1c7a4c" opacity=".7"/>' }, call('#1c7a4c')] }))
add('circuit', 'cuivre', 'Cuivre', ['clic', 'sombre'], 'La même carte avant la peinture : du cuivre nu sur fond brun.', 'Clique : le courant arrive sous ton doigt et rougit les pistes autour, puis elles refroidissent.',
  dark('#110b08', '#f4e6da', '#d99a68', { bg: '#3a2418', fg: '#ffe6d0', bd: '#8a5a3a', r: '2px 10px 2px 10px', mono: 1 }), { blur: 0, opacity: 0.3 },
  S({ let: { ...taps(), g0: 'if(a0>6,0,1-a0/6)', g1: 'if(a1>6,0,1-a1/6)', g2: 'if(a2>6,0,1-a2/6)' }, defs: [0, 1, 2].map(k => rad(`c${k}`, `{x${k}}`, `{y${k}}`, `{10+min(a${k},6)*17}`, [[0, '#ffc79a', 1], [0.6, '#d98a50', 0.8], [1, '#d98a50', 0]])).join(''),
    layers: [box('#110b08'), { repeat: 26, let: track, path: D, svg: '<path d="{path}" fill="none" stroke="#322014" stroke-width="1.1"/>' + [0, 1, 2].map(k => `<path d="{path}" fill="none" stroke="url(#c${k})" stroke-width="1.5" opacity="{g${k}}"/>`).join('') }, pads('#110b08', '#553421'), { repeat: 26, let: track, if: 'e<318&&rand(i+300)<ctx/100', svg: '<circle cx="{e}" cy="{y+d*s}" r="1.3" fill="#d99a68" opacity=".75"/>' }, call('#d99a68')] }))

// --------------------------------------------------------------- Crépuscule
const crB = { bg: '#6d2a5e', fg: '#ffe9f6', r: '14px 14px 4px 14px' }
const grid = (y, ink, o) => ({ svg: `<g stroke="${ink}" stroke-width=".7" opacity="${o}"><path fill="none" d="M160 ${y}L-300 202M160 ${y}L-190 202M160 ${y}L-100 202M160 ${y}L-20 202M160 ${y}L50 202M160 ${y}L115 202M160 ${y}V202M160 ${y}L205 202M160 ${y}L270 202M160 ${y}L340 202M160 ${y}L420 202M160 ${y}L510 202M160 ${y}L620 202"/></g>` })
const rows = (y, ink, o) => ({ repeat: 7, let: { p: '(i+fract(t*0.012))/7' }, path: `M0 {${y}+${202 - y}*p*p}H320`, svg: `<path d="{path}" stroke="${ink}" stroke-width=".7" opacity="${o}"/>` })
add('crepuscule', 'derniere-lueur', 'Dernière lueur', ['calme'], 'Dix minutes plus tard : le soleil est couché, il ne reste qu’un liseré rose et la grille qui s’éteint.', 'Les étoiles se lèvent avec le contexte.',
  dark('#100a1c', '#fbe6f2', '#e87bb4', crB), { blur: 0, opacity: 0.3 },
  S({ defs: lin('s', 0, 0, 0, 146, [[0, '#0f0a1b'], [0.6, '#24123a'], [0.88, '#4a1f50'], [1, '#7a3260']]) + lin('f', 0, 146, 0, 200, [[0, '#1d0f2c'], [1, '#0d0817']]), layers: [box('url(#s)'), { repeat: '4+ctx*0.5', svg: '<circle cx="{320*rand(i+4)}" cy="{100*rand(i+104)^1.3}" r="{0.35+0.45*rand(i+204)}" fill="#ffe3f3" opacity="{0.25+0.35*noise(i*2.3,t*0.07)}"/>' }, { svg: '<rect y="146" width="320" height="56" fill="url(#f)"/>' }, grid(146, '#b0508c', 0.22), rows(146, '#b0508c', 0.22), { svg: '<path d="M0 146H320" stroke="#e58ab8" stroke-width=".8" opacity=".55"/>' }] }))
add('crepuscule', 'heure-doree', 'Heure dorée', ['clair', 'calme'], 'Une heure plus tôt : ciel pêche, soleil pâle et collines de brume. Le rose est là, sans le néon.', 'Le soleil descend vers les collines avec le contexte.',
  light('#fbeee8', '#3b1f33', '#b23a72', { bg: '#f6cfd6', fg: '#4a1631', r: '14px 14px 4px 14px' }), { blur: 0, opacity: 0.28 },
  S({ defs: lin('s', 0, 0, 0, 200, [[0, '#f6e6ee'], [0.55, '#fdeadf'], [1, '#fbd9cf']]) + lin('o', 0, 0, 0, 1, []).replace(/.*/, '<linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6"/><stop offset="1" stop-color="#fbc9b0"/></linearGradient>'), layers: [box('url(#s)'), { svg: '<circle cx="238" cy="{50+ctx*0.95}" r="30" fill="url(#o)"/>' }, ridge(146, 34, 0.014, 6, '#f3cfd0'), ridge(166, 34, 0.018, 12, '#ebbdc4'), ridge(186, 30, 0.022, 3, '#e0abb8')] }))
add('crepuscule', 'filante', 'Filante', ['clic', 'sombre'], 'La nuit violette, la grille au loin et un ciel presque vide.', 'Clique dans le ciel : une étoile filante part de là. Une petite étoile s’allume à chaque réponse terminée.',
  dark('#120a20', '#fbe6f2', '#ff86bd', crB), { blur: 0, opacity: 0.28 },
  S({ defs: lin('s', 0, 0, 0, 156, [[0, '#120a20'], [0.7, '#2b1444'], [1, '#54235c']]) + lin('f', 0, 156, 0, 200, [[0, '#1b0e2a'], [1, '#0e0818']]), layers: [box('url(#s)'),
    { repeat: 46, svg: '<circle cx="{320*rand(i+4)}" cy="{130*rand(i+104)}" r="{0.35+0.45*rand(i+204)}" fill="#ffe3f3" opacity="{0.2+0.35*noise(i*2.3,t*0.07)}"/>' },
    { if: 'done>=0&&done<9000', svg: '<circle cx="268" cy="38" r="{1.6+0.6*sin(done/600)}" fill="#fff" opacity="{0.9*(1-done/9000)}"/><circle cx="268" cy="38" r="7" fill="#ff86bd" opacity="{0.25*(1-done/9000)}"/>' },
    { repeat: 3, let: { a: 'if(click(i)<0,99,click(i)/1000)', q: 'if(i%2==0,-1,1)', p: 'a*74', b: 'min(p,70)', x: 'cx(i)*320+q*p', y: 'cy(i)*200+p*0.36' }, if: 'a<2.8', svg: '<path d="M{x} {y-1.3}L{x-q*b} {y-b*0.36}L{x} {y+1.3}Z" fill="#ffe9f6" opacity="{0.55*(1-a/2.8)}"/><circle cx="{x}" cy="{y}" r="1.5" fill="#fff" opacity="{0.95*(1-a/2.8)}"/>' },
    { svg: '<rect y="156" width="320" height="46" fill="url(#f)"/>' }, grid(156, '#a64f94', 0.26), rows(156, '#a64f94', 0.26), { svg: '<path d="M0 156H320" stroke="#e58ab8" stroke-width=".8" opacity=".5"/>' }] }))

// ----------------------------------------------------------------- Daylight
const dayL = (g0, bub) => light(g0, '#24292f', '#7a48d0', { bg: bub, fg: '#24292f', r: '14px' })
add('daylight', 'fenetre', 'Fenêtre', ['clair', 'calme'], 'Le soleil entre par une fenêtre et dessine ses carreaux sur un mur blanc.', 'La tache de lumière traverse le mur au rythme du contexte : un coup d’œil suffit.',
  dayL('#f3f1ec', '#e6e1f3'), { blur: 0, opacity: 0.22 },
  S({ let: { x: '-10+ctx*2.1', k: '0.9+0.1*noise(t*0.03,2)' }, layers: [box('#f1eee8'), { svg: '<g transform="translate({x} 18) skewX(-18)" fill="#fffaf0" opacity="{k}">' + [0, 1].flatMap(c => [0, 1, 2].map(r => `<rect x="${74 + c * 48}" y="${r * 52}" width="43" height="47" rx="1.5"/>`)).join('') + '</g><g transform="translate({x} 18) skewX(-18)" fill="none" stroke="#fff7e6" stroke-width="5" opacity=".45">' + [0, 1].flatMap(c => [0, 1, 2].map(r => `<rect x="${74 + c * 48}" y="${r * 52}" width="43" height="47" rx="3"/>`)).join('') + '</g>' }] }))
add('daylight', 'carnet', 'Carnet', ['clair', 'infos'], 'Une page de carnet à points. Chaque point vaut un peu de contexte.', 'Les points se colorent ligne par ligne : la page est pleine quand le contexte l’est.',
  dayL('#fbfaf6', '#e9e3f6'), { blur: 0, opacity: 0.2 },
  S({ layers: [box('#fbfaf6'), { repeat: 260, path: 'M{8+(i%20)*16} {8+floor(i/20)*15.3}h0', svg: '<path d="{path}" stroke="#dcd8cc" stroke-width="1.9" stroke-linecap="round"/>' }, { repeat: 'ctx*2.6', path: 'M{8+(i%20)*16} {8+floor(i/20)*15.3}h0', svg: '<path d="{path}" stroke="#cbbcec" stroke-width="2.6" stroke-linecap="round"/>' }] }))
const leaf = 'M0 0Q7 -8 20 0Q7 8 0 0Z'
add('daylight', 'feuillage', 'Feuillage', ['clic', 'clair'], 'L’ombre d’un arbre sur le mur. Les feuilles bougent comme par une fenêtre entrouverte.', 'Clique : une brise passe, les branches se balancent puis se posent.',
  dayL('#f4f2ec', '#e6e1f3'), { blur: 0, opacity: 0.22 },
  S({ let: { ...taps(), gust: 'exp(0-a0/1.8)+exp(0-a1/1.8)+exp(0-a2/1.8)', sway: '2*sin(t*0.35)+gust*7*sin(t*2.1)' }, layers: [box('#f4f2ec'),
    { svg: '<g fill="none" stroke="#dcd7c9" stroke-width="2" stroke-linecap="round"><path d="M330 14Q270 {24+sway*0.5} 206 {62+sway}"/><path d="M330 60Q286 {70+sway*0.4} 236 {116+sway*0.8}"/><path d="M-8 186Q38 {170+sway*0.3} 82 {176+sway*0.7}"/></g>' },
    { repeat: 58, let: { b: 'if(i<26,0,if(i<46,1,2))', n: 'if(b==0,i/26,if(b==1,(i-26)/20,(i-46)/12))', x: 'if(b==0,326-120*n,if(b==1,326-90*n,80*n))', y: 'if(b==0,16+46*n^1.6,if(b==1,62+54*n^1.4,186-12*n))', w: 'sway*n+gust*3*sin(t*2.6+i)' }, svg: `<path d="${leaf}" transform="translate({x} {y+w}) rotate({if(b==2,-60,120)+if(i%2==0,46,-46)+30*(rand(i)-0.5)+w*2.4}) scale({0.75+0.6*rand(i+50)})" fill="#e3dece"/>` }] }))

// ------------------------------------------------------------------ Gruvbox
const grB = { bg: '#504133', fg: '#fbf1c7', r: '8px' }
const track70 = (r) => `M-4 ${200 - r}H${170}A${r} ${r} 0 0 0 ${170 + r} ${200 - r - r}V-4`
add('gruvbox', 'seventies', 'Seventies', ['infos', 'calme'], 'Les grandes bandes courbes des années 70, brique, orange, moutarde et olive, sur fond de velours brun.', 'Chaque bande est une jauge : contexte, 5 heures, 7 jours, cache. Rien ne bouge sinon.',
  dark('#1d1c1b', '#ebdbb2', '#fe8019', grB), { blur: 0, opacity: 0.32 },
  S({ let: { q0: 'ctx', q1: 'max(0,five)', q2: 'max(0,seven)', q3: 'min(100,cache/60*100)' }, layers: [box('#211f1e'), { svg: ['#b5402f', '#c9692a', '#c4902f', '#7f8038'].map((c, k) => { const o = 14 + k * 13, d = `M-6 ${200 - o}H${196 + k * 13 - 40}A${66 - 0 * k} 66 0 0 0 ${222 + k * 13} ${134 - o}V-6`; return `<path d="${d}" fill="none" stroke="${mix('#211f1e', c, 0.2)}" stroke-width="10"/><path d="${d}" fill="none" stroke="${mix('#211f1e', c, 0.52)}" stroke-width="10" pathLength="100" stroke-dasharray="{q${k}} 200"/>` }).join('') }] }))
add('gruvbox', 'creme', 'Crème', ['clair', 'calme'], 'La palette claire de Gruvbox : papier beurre et dunes caramel, comme une couverture de livre de poche.', 'Le soleil glisse derrière les dunes avec le contexte.',
  light('#fbf3d3', '#3c3836', '#a8480c', { bg: '#ecdcae', fg: '#3c3836', r: '8px' }), { blur: 0, opacity: 0.28 },
  S({ layers: [box('#fbf3d3'), { svg: '<circle cx="{40+ctx*2.3}" cy="{78+ctx*0.55}" r="24" fill="#f3c98a"/>' }, ridge(142, 40, 0.010, 21, '#f3e4b6'), ridge(162, 36, 0.013, 5, '#ecd8a2'), ridge(184, 32, 0.017, 14, '#e2c98c')] }))
add('gruvbox', 'vinyle', 'Vinyle', ['clic', 'sombre'], 'Un 33 tours tourne dans l’angle. Un reflet glisse sur les sillons, très lentement.', 'Le bras avance vers le centre avec le contexte. Clique : une onde parcourt les sillons.',
  dark('#1d1c1b', '#ebdbb2', '#fe8019', grB), { blur: 0, opacity: 0.3 },
  S({ align: 'xMaxYMax', let: { ...taps(), r: '122-ctx*0.8' }, fn: { 'k(d,a)': 'if(a>4,0,(1-a/4)*exp(0-((d-20-a*34)/9)^2))' }, defs: rad('m', 262, 160, 130, [[0, '#2b2725'], [1, '#191716']]), layers: [box('#211f1e'), { svg: '<circle cx="262" cy="160" r="128" fill="url(#m)"/>' },
    { repeat: 30, let: { d: '36+i*3', g: 'min(1,k(d,a0)+k(d,a1)+k(d,a2))' }, svg: '<circle cx="262" cy="160" r="{d}" fill="none" stroke="{if(g>0.15,\'#d79921\',\'#3c3633\')}" stroke-width=".6" opacity="{0.55+0.25*g}"/>' },
    { repeat: 10, let: { b: 'floor(i/5)', z: '0.05+0.045*(i%5)', q: '0-0.72+0.14*sin(t*0.05)+b*pi' }, svg: '<path d="M262 160L{262+126*cos(q-z)} {160+126*sin(q-z)}A126 126 0 0 1 {262+126*cos(q+z)} {160+126*sin(q+z)}Z" fill="#fbf1c7" opacity=".013"/>' },
    { svg: '<circle cx="262" cy="160" r="30" fill="#84431f"/><circle cx="262" cy="160" r="23" fill="none" stroke="#9c6b2e" stroke-width="1.2"/><circle cx="{262+15*cos(t*0.12)}" cy="{160+15*sin(t*0.12)}" r="2" fill="#ebdbb2" opacity=".7"/><circle cx="262" cy="160" r="2" fill="#1d1c1b"/><circle cx="262" cy="160" r="{r}" fill="none" stroke="#fe8019" stroke-width=".9" opacity=".55"/><path d="M314 26L{262+r*0.42} {160-r*0.9075}" stroke="#7c6f64" stroke-width="2" stroke-linecap="round"/><circle cx="314" cy="26" r="6" fill="#504945"/>' }] }))

// --------------------------------------------------------------------- Holo
const holoF = (colors, extra, more = {}) => F({ ...more, layers: [{ cols: 160, rows: 100, steps: 6, cell: 0.25, colors, let: { ...U, warp: 'noise(u*1.5+t*0.012,v*1.5-t*0.008)' }, shade: `fract((u*0.5+v*0.42+0.75*warp)*(0.9+ctx*0.003)+t*0.003${extra})` }] })
add('holo', 'nacre', 'Nacre', ['clair', 'calme'], 'L’intérieur d’un coquillage : presque blanc, avec un soupçon de rose, de vert et de bleu.', 'Le reflet se déplace si lentement qu’on ne le voit pas bouger.',
  light('#f7f5fa', '#1f1936', '#7a3ff0', { bg: 'linear-gradient(120deg,#fbeef5,#efecfb,#e9f5f8)', fg: '#24163f', r: '18px' }), { blur: 0, opacity: 0.25 },
  holoF(['#f8f5fb', '#f8eef5', '#f1edfa', '#eaf2f9', '#ecf6f3', '#f8f5ec', '#f8f5fb'], ''))
add('holo', 'nuit-holo', 'Film noir', ['sombre', 'calme'], 'La feuille holographique imprimée sur du noir : les couleurs ne sont plus que des reflets sombres.', 'Les plis se resserrent un peu avec le contexte.',
  dark('#0e0d14', '#ece9f6', '#b79bff', { bg: 'linear-gradient(120deg,#3a2438,#2c2848,#1f3742)', fg: '#f3efff', r: '18px' }), { blur: 0, opacity: 0.32 },
  holoF(['#0e0d14', '#22151f', '#1b1730', '#12222e', '#12251f', '#211f14', '#0e0d14'], ''))
add('holo', 'prisme', 'Prisme', ['clic', 'clair'], 'L’hologramme de référence, en deux fois plus doux.', 'Clique : la feuille plie sous ton doigt, et les couleurs s’écartent en onde.',
  light('#f6f2fc', '#1f1936', '#7a3ff0', { bg: 'linear-gradient(120deg,#fde3f0,#e6dffd,#dbf2fb)', fg: '#24163f', r: '18px' }), { blur: 0, opacity: 0.3 },
  holoF(['#f9eef6', '#fbdeed', '#e5dcfb', '#d5eafb', '#d8f6eb', '#fbf4da', '#f9eef6'], '+0.22*wave(x,y)', { let: taps(160, 100), fn: waves(20, 13, 5) }))

// ----------------------------------------------------------------- Kintsugi
const kin = theme('kintsugi').addons.basic.scene
const soft = s => ({ ...s, layers: s.layers.slice(0, 12).map(l => JSON.parse(JSON.stringify(l).split('+energy*2,0,1').join(',0,1').split('0.05+0.1*energy').join('0.05').split('+energy*0.5').join('').split('{0.5+on*0.9}').join('{0.4+on*0.7}').split('t*13%260').join('t*5%260').split('opacity=\\"{on}\\"').join('opacity=\\"{on*0.42}\\"'))) })
add('kintsugi', 'celadon', 'Céladon', ['calme'], 'La même réparation à l’or sur un émail vert d’eau très sombre, celui des bols coréens.', 'L’or gagne les fissures avec le contexte. Plus de barres qui montent quand tu écris.',
  dark('#0e1715', '#edf2e6', '#c9a85c', { bg: '#1f332d', fg: '#f3e7c4', bd: '#7d6a3a', r: '3px' }), { blur: 0, opacity: 0.35 },
  swap(soft(kin), [['t*13%260', 't*5%260'], ['#1a130d', '#1d2f2a'], ['#080605', '#0d1614'], ['#2a1f12', '#294039'], ['#ffcf6b', '#d9c27a'], ['#8a621c', '#7a6530'], ['#dba94a', '#bb9c56'], ['#fff3cc', '#efe2b4']]))
const kbase = /<path d=\\?"(M212 90[^"\\]*)/.exec(kin.layers[0].svg)[1]
const gin = swap(soft(kin), [['t*13%260', 't*5%260'], ['#1a130d', '#1b2025'], ['#080605', '#0b0d10'], ['#2a1f12', '#2c343b'], ['#ffcf6b', '#c9d6de'], ['#8a621c', '#58636c'], ['#dba94a', '#9fabb4'], ['#fff3cc', '#eef4f8']])
add('kintsugi', 'argent', 'Argent', ['clic', 'sombre'], 'La variante à l’argent, le gintsugi : ardoise sombre et veines gris clair, sans couleur chaude.', 'Clique : la lumière court le long des fissures autour de ton doigt, comme sur du métal poli.',
  dark('#0c0f12', '#e6ecf0', '#b4c2cc', { bg: '#232b32', fg: '#eef4f8', bd: '#66737d', r: '3px' }), { blur: 0, opacity: 0.33 },
  { ...gin, let: { ...taps(), g0: 'if(a0>5,0,1-a0/5)', g1: 'if(a1>5,0,1-a1/5)', g2: 'if(a2>5,0,1-a2/5)' }, defs: gin.defs + [0, 1, 2].map(k => rad(`c${k}`, `{x${k}}`, `{y${k}}`, `{12+min(a${k},5)*26}`, [[0, '#ffffff', 1], [0.7, '#cfe0ea', 0.75], [1, '#cfe0ea', 0]])).join(''), layers: [...gin.layers, { svg: [0, 1, 2].map(k => `<path d="${kbase}" fill="none" stroke="url(#c${k})" stroke-width="1.2" stroke-linejoin="round" opacity="{g${k}}"/>`).join('') }] })

// --------------------------------------------------------------------- Lave
const lavF = { 'vein(a,b)': '1-abs(2*noise(a,b)-1)', 'crack(u,v,bend)': 'max(vein(u*2.2+bend+t*0.004,v*2.2-t*0.006),0.92*vein(u*4.7-bend*2,v*4.7+t*0.008))' }
const lavU = { u: '(x+0.5)/100', v: '(y+0.5)/100', bend: 'noise(u*1.6+t*0.008,v*1.6)*1.4' }
add('lave', 'basalte', 'Basalte', ['calme'], 'La coulée a refroidi en orgues de basalte. Un rouge sourd reste au fond des joints.', 'De plus en plus de joints rougeoient avec le contexte.',
  dark('#0b0908', '#f3e5dc', '#e07a4a', { bg: '#4a2115', fg: '#ffe6d8', r: '12px 3px 12px 12px' }), { blur: 0, opacity: 0.3 },
  S({ layers: [box('#0b0908'), { repeat: 216, let: { c: 'i%18', r: 'floor(i/18)', x: 'c*19+if(r%2==0,0,9.5)-4', y: 'r*16.45-2', s: '10.1+0.7*(rand(i+5)-0.5)', q: 'rand(i+500)' }, svg: '<path d="M{x} {y-s}l{s*0.866} {s*0.5}v{s}l-{s*0.866} {s*0.5}l-{s*0.866} -{s*0.5}v-{s}Z" fill="{if(q<0.33,\'#12100e\',if(q<0.66,\'#151210\',\'#181412\'))}" stroke="#0b0908" stroke-width="1.2"/>' },
    { repeat: 216, let: { c: 'i%18', r: 'floor(i/18)', x: 'c*19+if(r%2==0,0,9.5)-4', y: 'r*16.45-2', q: 'noise(c*0.35,r*0.4)*0.75+0.25*rand(i+90)', k: 'clamp((ctx/100*0.62+0.12-q)*5,0,1)' }, if: 'k>0', svg: '<path d="M{x} {y-10.4}l9 5.2v10.4l-9 5.2" fill="none" stroke="#c4431c" stroke-width="1.1" stroke-linejoin="round" opacity="{k*(0.35+0.22*noise(i,t*0.1))}"/>' }] }))
add('lave', 'ponce', 'Pierre ponce', ['clair', 'calme'], 'La lave en version pierre claire : gris rosé, avec des veines corail très fines.', 'Les veines s’élargissent avec le contexte.',
  light('#f3ede9', '#33211b', '#b0431c', { bg: '#efd3c6', fg: '#451c0e', r: '12px 3px 12px 12px' }), { blur: 0, opacity: 0.28 },
  F({ fn: lavF, let: { open: '0.25+ctx/100*0.45' }, layers: [{ cols: 160, rows: 100, steps: 6, cell: 0.25, colors: ['#f3ede9', '#efe4de', '#f1cdbd', '#e8a48b'], let: lavU, shade: 'min(1,0.12*noise(u*9,v*9)+1.05*crack(u,v,bend)^(15-6*open)*(0.6+0.5*open))' }] }))
add('lave', 'veine', 'Veine', ['clic', 'sombre'], 'La roche de référence, refroidie : les fissures sont là, presque éteintes.', 'Clique : la pierre chauffe sous ton doigt, le magma remonte dans les fissures, puis refroidit en huit secondes.',
  dark('#0a0504', '#f8e6dc', '#ff8a52', { bg: '#5a2413', fg: '#ffe9dc', r: '12px 3px 12px 12px' }), { blur: 0, opacity: 0.3 },
  F({ fn: { ...lavF, ...warm(24, 8) }, let: { ...taps(160, 100), open: '0.2+ctx/100*0.35' }, layers: [{ cols: 160, rows: 100, steps: 6, cell: 0.25, colors: ['#0a0504', '#2a0e09', '#7a2411', '#e8662f', '#ffc98a'], let: { ...lavU, k: 'heat(x,y)' }, shade: 'crack(u,v,bend)^(10-5*open-4*k)*(0.34+0.3*open+0.62*k)+0.05*k' }] }))

// ------------------------------------------------------------------ Méduses
const bell = 'M{x-r} {y}C{x-r} {y-h*1.25} {x+r} {y-h*1.25} {x+r} {y}Q{x+r*0.5} {y+h*0.26} {x} {y+h*0.06}Q{x-r*0.5} {y+h*0.26} {x-r} {y}Z'
const medB = { bg: '#0f3f49', fg: '#dcfffa', r: '22px 22px 6px 22px' }
const jelly = (n, fn, ink, fill, o, tail = 7) => [
  { repeat: `(${n})*${tail}`, let: { k: `floor(i/${tail})`, j: `i%${tail}-${(tail - 1) / 2}`, x: `mx(k)+j*wide(k)*${(1.9 / tail).toFixed(2)}`, y: 'my(k)+size(k)*0.1', l: 'size(k)*(2+1.2*rand(i+400))', s: 'size(k)*0.3*sin(t*0.4+k+j*0.6)' }, svg: `<path d="M{x} {y}q{s} {l*0.35} {0-s*0.4} {l*0.7}t{s*0.6} {l*0.35}" fill="none" stroke="${ink}" stroke-width=".6" opacity="{${o}*0.55}"/>` },
  { repeat: n, let: { x: 'mx(i)', y: 'my(i)', r: 'wide(i)', h: 'high(i)', k: 'i' }, svg: `<path d="${bell}" fill="${fill}" stroke="${ink}" stroke-width=".8" opacity="{${o}}"/><path d="M{x-r*0.45} {y-h*0.5}q{r*0.45} -{h*0.32} {r*0.9} 0" fill="none" stroke="${ink}" stroke-width=".6" opacity="{${o}*0.6}"/>` }]
const jfn = (n, extra = {}) => ({ 'beat(k)': '0.5+0.5*sin(t*(0.5+0.12*rand(k+2))+k*2.3)', 'wide(k)': 'size(k)*(1-0.09*beat(k))', 'high(k)': 'size(k)*(1.02+0.12*beat(k))', ...extra })
add('meduses', 'berceuse', 'Berceuse', ['calme'], 'Une seule grande méduse, à droite, qui bat au ralenti dans une eau presque noire.', 'Elle descend doucement avec le contexte.',
  dark('#030d14', '#def7f4', '#5fe6d6', medB), { blur: 0, opacity: 0.3 },
  S({ defs: lin('d', 0, 0, 0, 200, [[0, '#062431'], [1, '#030a10']]) + rad('b', 262, '{60+ctx*0.5}', 60, [[0, '#2fd0c2', 0.28], [1, '#2fd0c2', 0.04]]), fn: jfn(1, { 'size(k)': '44', 'mx(k)': '262+5*sin(t*0.05)', 'my(k)': '76+ctx*0.5+3*sin(t*0.08)' }), layers: [box('url(#d)'), ...jelly('1', 0, '#6fd8cc', 'url(#b)', '0.5', 13)] }))
add('meduses', 'aquarium', 'Aquarium', ['clair', 'calme'], 'Des méduses rose pêche derrière une vitre, dans une eau claire de fin d’après-midi.', 'Une de plus tous les quarts de contexte.',
  light('#eaf4f5', '#17323a', '#0f7480', { bg: '#cfe8ea', fg: '#123840', r: '22px 22px 6px 22px' }), { blur: 0, opacity: 0.28 },
  S({ defs: lin('d', 0, 0, 0, 200, [[0, '#f1f8f8'], [1, '#d5e9ec']]), fn: jfn(5, { 'size(k)': '13+13*rand(k+11)', 'mx(k)': '30+270*fract(0.62+k*0.618)+6*sin(t*0.05+k*1.9)', 'my(k)': '240-290*fract(0.35+k*0.41+t*0.0014)' }), layers: [box('url(#d)'), ...jelly('3+floor(ctx/25)', 0, '#e29a8c', '#f7cfc4', '0.6')] }))
add('meduses', 'caresse', 'Caresse', ['clic', 'sombre'], 'Quelques méduses éteintes, posées dans le noir.', 'Clique près d’une méduse : elle s’illumine et s’écarte un peu, puis revient à sa place.',
  dark('#01070d', '#def7f4', '#5fe6d6', medB), { blur: 0, opacity: 0.28 },
  S({ let: taps(), defs: lin('d', 0, 0, 0, 200, [[0, '#052733'], [0.6, '#020e16'], [1, '#01070d']]), fn: { 'n1(px,py,ax,ay,a)': 'if(a>7,0,min(1,a*2.5+0.2)*(1-a/7)*exp(0-(hypot(px-ax,py-ay)/52)^2))', 'px(k)': '26+275*fract(0.31+k*0.7549)', 'py(k)': '245-300*fract(0.2+k*0.5698+t*0.0014)', 'near(k)': 'min(1,n1(px(k),py(k),x0,y0,a0)+n1(px(k),py(k),x1,y1,a1)+n1(px(k),py(k),x2,y2,a2))', 'push(k)': 'n1(px(k),py(k),x0,y0,a0)*if(px(k)<x0,-1,1)', ...jfn(7, { 'size(k)': '10+12*rand(k+11)', 'mx(k)': 'px(k)+5*sin(t*0.06+k*1.9)+16*push(k)', 'my(k)': 'py(k)-10*near(k)' }) }, layers: [box('url(#d)'), ...jelly('7', 0, '#7ff5e6', '#0d4a52', '0.24+0.7*near(k)')] }))

// --------------------------------------------------------------------- Mono
const monoB = { bg: '#2a2a2a', fg: '#f2f2f2', r: '10px' }
add('mono', 'brouillard', 'Brouillard', ['calme'], 'Des nappes de gris sur fond charbon. Aucun contour net, donc rien n’accroche l’œil.', 'Le brouillard monte avec le contexte.',
  dark('#121212', '#ececec', '#c9c9c9', monoB, { colors: { ok: '#bdbdbd', warn: '#e2e2e2', crit: '#ffffff', muted: '#8a8a8a' } }), { blur: 0, opacity: 0.3 },
  S({ defs: lin('g', 0, 0, 0, 1, []).replace(/.*/, '<radialGradient id="g"><stop offset="0" stop-color="#8a8a8a" stop-opacity=".22"/><stop offset="1" stop-color="#8a8a8a" stop-opacity="0"/></radialGradient>'), layers: [box('#121212'), { repeat: 9, svg: '<ellipse cx="{380*fract(rand(i+2)+t*0.0007*(1+rand(i)))-30}" cy="{212-ctx*0.8*rand(i+8)-26*rand(i+20)}" rx="{110+80*rand(i+40)}" ry="{24+26*rand(i+60)}" fill="url(#g)"/>' }] }))
add('mono', 'encre', 'Encre', ['clair', 'calme'], 'Un lavis d’encre qui boit dans le papier, depuis le coin.', 'La tache gagne avec le contexte, comme de l’eau dans une feuille.',
  light('#f7f7f5', '#1b1b1b', '#3d3d3d', { bg: '#e4e4e1', fg: '#1b1b1b', r: '10px' }, { colors: { ok: '#6b6b6b', warn: '#3d3d3d', crit: '#000000', muted: '#6b6b6b' } }), { blur: 0, opacity: 0.25 },
  F({ layers: [{ cols: 288, rows: 180, steps: 8, cell: 0.25, colors: ['#f7f7f5', '#ebebe8', '#d9d9d5', '#c4c4bf'], let: { u: '(x+0.5)/180', v: '(y+0.5)/180', d: 'hypot(u-1.62,(v-1.02)*1.15)+0.34*(noise(u*3.2,v*3.2)-0.5)+0.1*(noise(u*9,v*9)-0.5)', r: '0.42+ctx*0.0075' }, shade: 'if(d<r,0.3+0.32*exp(0-((r-d)/0.03)^2)+0.2*(noise(u*5+3,v*5)-0.3)*clamp((r-d)*4,0,1),0)' }] }, 288))
add('mono', 'zen', 'Jardin zen', ['clic', 'sombre'], 'Du sable gris peigné au râteau, avec un seul galet.', 'Clique : tu poses un galet et le sable se ratisse autour. Les cinq derniers restent en place toute la session.',
  dark('#141414', '#ececec', '#c9c9c9', monoB, { colors: { ok: '#bdbdbd', warn: '#e2e2e2', crit: '#ffffff', muted: '#8a8a8a' } }), { blur: 0, opacity: 0.3 },
  S({ layers: [box('#141414'), { repeat: 41, path: 'M0 {i*5+0.5}Q80 {i*5+0.5+3*sin(i*0.35)} 160 {i*5+0.5}T320 {i*5+0.5}', svg: '<path d="{path}" fill="none" stroke="#222222" stroke-width="1.1"/>' },
    { repeat: 6, let: { a: 'if(i==0,99,if(click(5-i)<0,-1,click(5-i)/1000))', x: 'if(i==0,262,cx(5-i)*320)', y: 'if(i==0,138,cy(5-i)*200)', g: '1-exp(0-a*1.1)' }, if: 'a>=0', svg: '<circle cx="{x}" cy="{y}" r="{8+27*g}" fill="#141414"/><g fill="none" stroke="#2a2a2a" stroke-width="1.1"><circle cx="{x}" cy="{y}" r="{8+6*g}"/><circle cx="{x}" cy="{y}" r="{8+11*g}"/><circle cx="{x}" cy="{y}" r="{8+16*g}"/><circle cx="{x}" cy="{y}" r="{8+21*g}"/><circle cx="{x}" cy="{y}" r="{8+26*g}"/></g><ellipse cx="{x}" cy="{y+1.6}" rx="8.6" ry="6.2" fill="#0c0c0c"/><ellipse cx="{x}" cy="{y}" rx="8" ry="5.6" fill="#4a4a4a"/><ellipse cx="{x-2}" cy="{y-1.8}" rx="3.6" ry="1.7" fill="#626262"/>' }] }))

// --------------------------------------------------------------------- Nord
const noB = { bg: '#3b4860', fg: '#eceff4', r: '10px' }
add('nord', 'fjord', 'Fjord', ['calme'], 'Des parois bleu nuit l’une derrière l’autre, et l’eau plate au fond.', 'La brume se lève avec le contexte.',
  dark('#232833', '#e5e9f0', '#88c0d0', noB), { blur: 0, opacity: 0.3 },
  S({ defs: lin('s', 0, 0, 0, 200, [[0, '#2a303c'], [1, '#3a4557']]) + lin('m', 0, '{190-ctx*0.9}', 0, 200, [[0, '#88a3b8', 0], [1, '#88a3b8', 0.3]]), layers: [box('url(#s)'), ridge(96, 74, 0.014, 31, '#343d4d'), ridge(128, 66, 0.017, 13, '#2e3644'), box('url(#m)'), ridge(160, 60, 0.02, 44, '#282f3b'), { svg: '<rect y="176" width="320" height="26" fill="#2b3341"/>' }, { repeat: 9, svg: '<path d="M{330*rand(i+2)-20+4*sin(t*0.06+i)} {179+i*2.4}h{30+60*rand(i+9)}" stroke="#4c5a70" stroke-width=".7" opacity=".7"/>' }] }))
const floe = '{repeat}'
add('nord', 'banquise', 'Banquise', ['clair', 'calme'], 'Des plaques de glace blanches sur une mer gris-bleu, vues du ciel.', 'Les plaques s’écartent un peu avec le contexte.',
  light('#e8edf3', '#2e3440', '#3b6ea0', { bg: '#cfdbe8', fg: '#2e3440', r: '10px' }), { blur: 0, opacity: 0.28 },
  F({ let: { gap: '0.035+ctx*0.0009' }, fn: { 'px(i,j)': 'i+0.5+0.36*sin(i*127.1+j*311.7)+0.02*sin(t*0.05+i)', 'py(i,j)': 'j+0.5+0.36*sin(i*269.5+j*183.3)+0.02*cos(t*0.05+j)', 'dd(u,v,i,j)': 'hypot(u-px(i,j),v-py(i,j))' }, layers: [{ cols: 240, rows: 150, steps: 4, cell: 0.25, colors: ['#dbe5ed', '#e4ecf2', '#f0f4f8', '#f6f9fb'], let: { u: '(x+0.5)/44+0.25*noise(x*0.055,y*0.055)', v: '(y+0.5)/44+0.25*noise(x*0.055+7,y*0.055)', i: 'floor(u)', j: 'floor(v)', ...Object.fromEntries([-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => [`d${a + 1}${b + 1}`, `dd(u,v,i+${a}+0,j+${b}+0)`.replaceAll('+-', '-')]))), m: 'min(d00,d01,d02,d10,d11,d12,d20,d21,d22)', n: 'min(' + ['00', '01', '02', '10', '11', '12', '20', '21', '22'].map(k => `if(d${k}>m,d${k},9)`).join(',') + ')' }, shade: 'if(n-m<gap*2.2,0.02,if(n-m<gap*2.2+0.05,0.5,0.78+0.2*noise(i*3.1,j*5.7)))' }] }, 240))
add('nord', 'bruine', 'Bruine', ['clic', 'sombre'], 'Une pluie fine sur un étang. On ne voit que les ronds, pas les gouttes.', 'Clique : tu ajoutes ta propre goutte. Il pleut un peu plus quand Claude travaille.',
  dark('#232833', '#e5e9f0', '#88c0d0', noB), { blur: 0, opacity: 0.28 },
  S({ defs: lin('s', 0, 0, 0, 200, [[0, '#2a303c'], [1, '#262c38']]), layers: [box('url(#s)'),
    { repeat: '9+8*working', let: { T: '9+5*rand(i+7)', q: 't/T+rand(i)', n: 'floor(q)', l: 'fract(q)', x: '320*rand(i*31+n*7)', y: '204*rand(i*17+n*13+500)', r: '2+26*l' }, svg: '<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*0.42}" fill="none" stroke="#88c0d0" stroke-width=".7" opacity="{0.42*(1-l)}"/><ellipse cx="{x}" cy="{y}" rx="{r*0.5}" ry="{r*0.21}" fill="none" stroke="#88c0d0" stroke-width=".6" opacity="{0.3*(1-l)}"/>' },
    { repeat: 12, let: { k: 'floor(i/4)', a: 'if(click(k)<0,99,click(k)/1000)-(i%4)*0.5', r: 'a*15' }, if: 'a>0&&a<6', svg: '<ellipse cx="{cx(k)*320}" cy="{cy(k)*200}" rx="{r}" ry="{r*0.42}" fill="none" stroke="#d8eef4" stroke-width=".9" opacity="{0.7*(1-a/6)}"/>' }] }))

// ------------------------------------------------------------------ Panneau
const led = (ink, o = 1) => `<path d="{path}" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" fill="none" opacity="${o}"/>`
const paB = { bg: '#5a3a10', fg: '#ffe9c4', r: '3px', mono: 1 }
const lamps = (c, r = 0.8) => `<pattern id="off" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="${r}" fill="${c}"/></pattern>`
const pct = v => `{if(${v}<0,'--',round(${v}))}{if(${v}<0,'','%')}`
add('panneau', 'quai', 'Quai', ['infos', 'calme'], 'Le tableau des départs d’une petite gare, la nuit : quatre lignes à droite, rien qui défile.', 'Contexte, 5 heures, 7 jours et minutes de cache, toujours au même endroit.',
  dark('#0b0a09', '#f6e6cc', '#e0a24a', paB), { blur: 0, opacity: 0.3 },
  S({ align: 'xMaxYMin', defs: '<pattern id="off" width="2.5" height="2.5" patternUnits="userSpaceOnUse"><circle cx="1.25" cy="1.25" r=".5" fill="#1a1711"/></pattern>', layers: [box('#0b0a09'), box('url(#off)'), ...[['CTX', pct('ctx')], ['5 H', pct('five')], ['7 J', pct('seven')], ['CACHE', "{if(cache>0,round(cache),'FROID')}"]].flatMap(([a, b], k) => [{ text: a, led: 2.5, x: 83, y: 5 + k * 9, svg: led('#8a6a3a', 0.55).replace('2.5', '1.6') }, { text: b, led: 2.5, x: 123, y: 5 + k * 9, right: true, svg: led('#d99a45', 0.7).replace('2.5', '1.6') }])] }))
add('panneau', 'liseuse', 'Liseuse', ['clair', 'calme', 'infos'], 'Le même affichage sur papier électronique : gris doux, aucun éclat, aucune animation.', 'L’image ne change que lorsqu’un chiffre change.',
  light('#ecebe6', '#2b2a27', '#4a4841', { bg: '#d9d8d1', fg: '#2b2a27', r: '3px', mono: 1 }), { blur: 0, opacity: 0.25 },
  S({ align: 'xMaxYMin', layers: [box('#e9e8e2'), { text: 'CONTEXTE', x: 306, y: 14, px: 1.5, right: true, svg: '<path d="{path}" fill="#b5b3a9"/>' }, { text: '{round(ctx)}%', x: 307, y: 28, px: 6, right: true, svg: '<path d="{path}" fill="#c3c1b7"/>' },
    { svg: '<rect x="206" y="78" width="100" height="4" fill="#dbd9d1"/><rect x="206" y="78" width="{ctx}" height="4" fill="#b0aea3"/>' }, { text: `5 H ${pct('five')} · 7 J ${pct('seven')}`, x: 306, y: 90, px: 1.2, right: true, svg: '<path d="{path}" fill="#b5b3a9"/>' }] }))
add('panneau', 'onde', 'Onde', ['clic', 'sombre'], 'Une matrice d’ampoules presque éteintes, parcourue d’une houle à peine visible.', 'Clique : les ampoules s’allument en cercle autour de ton doigt et l’onde s’éloigne.',
  dark('#0c0804', '#ffe8c8', '#ffb04a', paB), { blur: 0, opacity: 0.28 },
  S({ let: { ...taps(80, 50) }, fn: waves(9, 3.4, 5), defs: '<pattern id="m" width="1" height="1" patternUnits="userSpaceOnUse"><path fill-rule="evenodd" d="M0 0H1V1H0ZM.5 .16A.34 .34 0 0 0 .5 .84A.34 .34 0 0 0 .5 .16Z" fill="#0c0804"/></pattern>', size: [80, 50], layers: [{ cols: 80, rows: 50, steps: 1, colors: ['#1a1108', '#2a1a0a', '#4a2c0c', '#7d4a12', '#b9701c', '#f0a23c'], shade: '0.05+0.26*noise(x*0.07+t*0.02,y*0.09-t*0.015)^1.5*(0.7+ctx*0.006)+0.7*wave(x,y)' }, { svg: '<rect width="80" height="50" fill="url(#m)"/>' }] }))

// ---------------------------------------------------------------- Phosphore
const phB = { bg: '#0d2f1a', fg: '#c6ffd3', bd: '#2f8f52', r: '0', mono: 1 }
add('phosphore', 'lissajous', 'Lissajous', ['calme'], 'Une seule courbe d’oscilloscope, qui se noue et se dénoue sur plusieurs minutes.', 'La figure se complique d’une boucle à chaque tiers de contexte.',
  dark('#040b07', '#cdeed5', '#5fd98a', phB), { blur: 0, opacity: 0.3 },
  S({ let: { n: '2+floor(ctx/34)', f: 't*0.02' }, defs: '<pattern id="q" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#0b2415" stroke-width=".6"/></pattern>', layers: [box('#040b07'), box('url(#q)'), { repeat: 181, let: { a: 'i*pi/90' }, line: '{236+64*sin(a*n+f)} {100+64*sin(a*(n+1))}', svg: '<path d="{path}" fill="none" stroke="#39c56e" stroke-width="3.6" opacity=".09"/><path d="{path}" fill="none" stroke="#5fd98a" stroke-width=".9" opacity=".38"/>' }] }))
add('phosphore', 'listing', 'Listing', ['clair', 'calme'], 'Le papier d’imprimante à bandes vertes, avec ses trous sur les côtés. L’ancêtre du terminal, en clair.', 'Le papier avance d’un cran à chaque outil lancé.',
  light('#f6f8f1', '#1d2f22', '#1f7a44', { bg: '#dcebd8', fg: '#17301f', bd: '#a8c8a8', r: '0', mono: 1 }), { blur: 0, opacity: 0.3 },
  S({ let: { o: '(tools-1+if(calls>0,min(1,call(0)/2500),1))*4%20' }, layers: [box('#f8faf4'), { repeat: 12, svg: '<rect x="18" y="{i*20-20+o}" width="284" height="10" fill="#e4efdf"/>' }, { repeat: 24, svg: '<circle cx="9" cy="{i*10-15+o%10}" r="2.6" fill="#dfe5da"/><circle cx="311" cy="{i*10-15+o%10}" r="2.6" fill="#dfe5da"/>' }, { svg: '<path d="M18 0V200M302 0V200" stroke="#d5ddd0" stroke-width=".8" stroke-dasharray="2 2"/>' }] }))
add('phosphore', 'sonar', 'Sonar', ['clic', 'sombre'], 'Le radar devient un sonar : le faisceau ne tourne plus, l’écran attend.', 'Clique : un écho part de ton doigt et révèle les derniers outils, dispersés dans l’eau.',
  dark('#030d08', '#cdeed5', '#5fd98a', phB), { blur: 0, opacity: 0.28 },
  S({ let: taps(), fn: waves(30, 7, 6), layers: [box('#030d08'), { svg: '<g fill="none" stroke="#0c2c19" stroke-width=".7"><circle cx="160" cy="100" r="40"/><circle cx="160" cy="100" r="80"/><circle cx="160" cy="100" r="120"/><circle cx="160" cy="100" r="160"/><path d="M0 100H320M160 0V200"/></g>' },
    { repeat: 26, let: { x: '14+292*rand(i*3+9)', y: '10+180*rand(i*5+2)', g: 'wave(x,y)', z: 'i<min(26,tools)' }, svg: '<circle cx="{x}" cy="{y}" r="{1.3+1.6*g}" fill="#9dffbf" opacity="{if(z,0.16,0.05)+if(z,0.84,0.3)*g}"/>' },
    { repeat: 6, let: { k: 'floor(i/2)', a: 'if(click(k)<0,99,click(k)/1000)-(i%2)*0.35', r: 'a*30' }, if: 'a>0&&a<6', svg: '<circle cx="{cx(k)*320}" cy="{cy(k)*200}" r="{r}" fill="none" stroke="#5fd98a" stroke-width="{1.3-0.5*(i%2)}" opacity="{0.55*(1-a/6)}"/>' }] }))

// --------------------------------------------------------------------- Puce
const puB = { bg: '#1d4a34', fg: '#e8f8ea', r: '0', mono: 1 }
const cells = { c: 'i%35', r: 'floor(i/35)', x: '4+c*9', y: '4+r*9', off: 'c%9==8||r%8==7' }
add('puce', 'basse-tension', 'Basse tension', ['calme', 'infos'], 'La puce en veille : des cases vides, à peine tracées.', 'Une case s’allume pour chaque fraction de contexte, et elle le reste. Plus rien ne clignote.',
  dark('#050f0a', '#e0f0e2', '#5fc98a', puB), { blur: 0, opacity: 0.3 },
  S({ layers: [box('#050f0a'), { repeat: 770, let: cells, if: '!off'.replace('!off', 'off==0'), path: 'M{x} {y}h6.4v6.4h-6.4z', svg: '<path d="{path}" fill="#08170f" stroke="#0c2417" stroke-width=".7"/>' }, { repeat: 770, let: cells, if: 'off==0&&rand(i+77)<ctx/100*0.42', path: 'M{x} {y}h6.4v6.4h-6.4z', svg: '<path d="{path}" fill="#184d33" opacity=".5"/>' }, { repeat: 770, let: cells, if: 'off==0&&rand(i+77)<ctx/100*0.022', path: 'M{x} {y}h6.4v6.4h-6.4z', svg: '<path d="{path}" fill="#94732f" opacity=".5"/>' }] }))
add('puce', 'galette', 'Galette', ['sombre', 'calme'], 'Avant la découpe : une galette de silicium entière, avec ses reflets irisés très sourds.', 'Les reflets glissent lentement. Les puces gravées gagnent du terrain avec le contexte.',
  dark('#090a0f', '#e6e8f0', '#9fb4e0', { bg: '#262c44', fg: '#eef1fb', r: '0', mono: 1 }), { blur: 0, opacity: 0.3 },
  S({ size: [240, 150], defs: '<pattern id="g" width="11" height="11" patternUnits="userSpaceOnUse"><path d="M11 0H0V11" fill="none" stroke="#090a0f" stroke-width=".8"/></pattern>', layers: [{ cols: 240, rows: 150, steps: 6, cell: 0.25, colors: ['#090a0f', '#15172a', '#182438', '#1a2f38', '#1c332f', '#2a2f27', '#302b2a'], let: { dx: 'x/1.5-116', dy: 'y/1.5-52', d: 'hypot(dx,dy)', a: 'floor(x/11)', b: 'floor(y/11)' }, shade: 'if(d>62,0,if(d>60.5,0.16,0.14+(0.36+0.34*sin(dx*0.03+dy*0.045+1.6*noise(a*0.25,b*0.25)+t*0.02))*if(d<18+ctx*0.45,1,0.3)))' }, { svg: '<rect width="240" height="150" fill="url(#g)"/>' }] }))
add('puce', 'contact', 'Contact', ['clic', 'sombre'], 'Les cases dorment, vert très sombre.', 'Clique : elles s’allument sous ton doigt comme si tu posais la main sur la puce, puis s’éteignent une à une.',
  dark('#050f0a', '#e0f0e2', '#5fc98a', puB), { blur: 0, opacity: 0.28 },
  S({ size: [160, 100], let: taps(160, 100), fn: warm(17, 6), layers: [{ cols: 160, rows: 100, steps: 1, colors: ['#050f0a', '#081a11', '#0d2a1b', '#17482f', '#277a4e', '#5fc98a', '#e2c26a'], let: { a: 'floor(x/5)', b: 'floor(y/5)', q: 'noise(a*7.3,b*5.1)', h: 'heat(a*5+2,b*5+2)' }, shade: 'if(x-5*a<4&&y-5*b<4&&a%9!=8&&b%8!=7,0.14+0.09*noise(a*0.5+t*0.015,b*0.6)+0.1*(ctx/100)*q+h*(0.45+0.5*q),0)' }] }))

// ---------------------------------------------------------------- Thermique
add('thermique', 'empreinte', 'Empreinte', ['clic', 'sombre'], 'Une surface froide, violet nuit, filmée par la caméra infrarouge.', 'Clique : ton doigt laisse une trace tiède, qui refroidit en douze secondes. Le fond tiédit avec le contexte.',
  dark('#08070f', '#efeaff', '#f0955a', { bg: '#5a2a55', fg: '#ffece0', r: '10px' }), { blur: 0, opacity: 0.3 },
  F({ let: taps(160, 100), fn: { 'h1(px,py,ax,ay,a)': 'if(a>12,0,(1-a/12)^1.4*min(1,a*2+0.4)*exp(0-(hypot(px-ax,(py-ay)*0.86)/(11+a*1.3))^2))' }, layers: [{ cols: 160, rows: 100, steps: 6, cell: 0.25, colors: ['#08070f', '#170d30', '#33124f', '#6e1f56', '#b84a45', '#f0a05c'], let: U, shade: '0.06+0.24*noise(u*2+t*0.012,v*2.4-t*0.01)*(0.55+ctx*0.007)+0.66*min(1,h1(x,y,x0,y0,a0)+h1(x,y,x1,y1,a1)+h1(x,y,x2,y2,a2))' }] }))
