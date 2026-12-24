// Fabrique la page d’essai : page/addons.json, page/stills.json et page/engine/ (non suivis par git).
import fs from 'fs'; import {A} from './decors-2.mjs'; import {live} from './moteur.mjs'
const H=new URL('.',import.meta.url).pathname,P=new URL('..',import.meta.url).pathname,J=p=>JSON.parse(fs.readFileSync(P+p)),OUT=H+'page/'
const TITLES={boreal:'Boréal',crepuscule:'Crépuscule',meduses:'Méduses'}
const BEST=new Set('abysses:plongee aurora:soie bayer:pleine-lune blizzard:refuge boreal:lac braise:etincelles bulles:nuit circuit:cuivre crepuscule:filante daylight:fenetre gruvbox:seventies holo:nacre kintsugi:celadon lave:basalte meduses:berceuse mono:zen nord:bruine panneau:quai phosphore:lissajous puce:contact thermique:empreinte'.split(' '))
const app=(x,mode)=>{const u=x.style?.UserMessage??{},g=u.fill?.gradient;return{mode:x.mode==='light'?'light':'dark',g:x.grays,accent:x.roles.accent,mono:JSON.stringify(x.style?.Text??'').includes('mono')?1:0,bubble:{bg:g?`linear-gradient(${g.angle??120}deg,${g.stops.map(s=>s.color??s).join(',')})`:u.backgroundColor??x.grays[2],fg:u.color??x.grays[4],bd:u.borderColor,r:(u.radius??14)+'px'}}}
const pick=c=>({ok:c.ok??c.accent,warn:c.warn,crit:c.crit,muted:c.muted})
const out=[]
for(const t of fs.readdirSync(P+'themes').filter(n=>fs.existsSync(P+`themes/${n}/cockpit-theme.json`))){
 const d=J(`themes/${t}/cockpit-theme.json`),title=d.title??TITLES[t]??t[0].toUpperCase()+t.slice(1),b=d.addons.basic??{},lightBar=t==='daylight'
 const look=d.app?app(d.app):lightBar?{mode:'light',g:['#faf9f5','#f5f4ef','#ffffff','#ffffff','#1f1e1b','#4b4a45','#73726c'],accent:'#8250df',mono:0,bubble:{bg:'#eeece4',fg:'#1f1e1b',r:'14px'}}:{mode:'dark',g:['#262624','#2b2b29','#30302e','#3a3a37','#f4f3ee','#c9c7be','#a09e95'],accent:d.colors.accent??'#d8d8d8',mono:0,bubble:{bg:'#141413',fg:'#f4f3ee',r:'14px'}}
 out.push({t,title,id:'basic',n:'Référence',kind:'ref',tags:[],d:d.app?'Le thème tel qu’il est aujourd’hui.':'Le thème tel qu’il est aujourd’hui : il ne colore que la barre. Ses AddOns lui ajoutent un fond.',r:'',look,colors:pick(d.colors),band:d.band??{full:'█',empty:'░'},glass:b.glass??{blur:12,opacity:.72},place:b.place,ground:b.ground,scene:b.scene})
 for(const x of fs.readdirSync(P+'addons').filter(n=>fs.existsSync(P+`addons/${n}/cockpit-addon.json`))){const o=J(`addons/${x}/cockpit-addon.json`);if(o.theme!==t)continue;const[k,s]=Object.entries(o.addons)[0]
  out.push({t,title,id:k,n:s.name,kind:'old',tags:s.app?.mode==='light'?['clair']:['sombre'],d:(s.description.fr[0].toUpperCase()+s.description.fr.slice(1))+'.',r:'Cet AddOn existe déjà : il compte parmi les trois.',look:app({...d.app,...s.app}),colors:pick({...d.colors,...s.colors}),band:s.band??d.band,glass:s.glass??b.glass??{blur:12,opacity:.72},place:s.place,ground:s.ground,scene:s.scene})}
 for(const a of A.filter(a=>a.theme===t)){const tags=[...a.tags];if(!tags.includes('clair')&&!tags.includes('sombre'))tags.unshift(a.mode==='light'?'clair':'sombre')
  if((a.mode==='light')!==tags.includes('clair'))throw Error('mode '+a.id)
  out.push({t,title,id:a.id,n:a.name,kind:'new',best:BEST.delete(t+':'+a.id)||undefined,tags,d:a.desc,r:a.react,look:{mode:a.mode,g:a.grays,accent:a.accent,mono:a.bubble.mono??0,bubble:{bg:a.bubble.bg,fg:a.bubble.fg,bd:a.bubble.bd,r:a.bubble.r}},colors:a.colors?pick(a.colors):{ok:a.accent,warn:'#e8b04a',crit:'#ef6a55',muted:a.grays[6]},band:d.band??{full:'█',empty:'░'},glass:a.glass,place:a.place,ground:a.ground,scene:a.scene})}}
if(BEST.size)throw Error('conseillés inconnus '+[...BEST])
fs.writeFileSync(OUT+'addons.json','[\n'+out.map(o=>JSON.stringify(o)).join(',\n')+'\n]\n')
const stills={};for(const o of out)if(o.scene?.layers.some(l=>l.shade)){const l=await live(o.scene,o.id);stills[o.t+'--'+o.id]=l.draw({t:20,energy:0,ctx:45,five:32,seven:26,cacheMin:41,isWorking:false,tools:9,errors:0,pulses:[],clicks:[]})}
fs.writeFileSync(OUT+'stills.json',JSON.stringify(Object.entries(stills).map(([id,svg])=>({id,svg}))).replaceAll('},{','},\n{'))
fs.mkdirSync(OUT+'engine',{recursive:true});fs.writeFileSync(OUT+'engine/formula.js',fs.readFileSync(H+'formula.mjs'));fs.writeFileSync(OUT+'engine/scene.js',fs.readFileSync(H+'scene.mjs','utf8').replace(/from (['"])\.\/formula\.mjs\1/,"from './formula.js'"))
const by=Object.groupBy(out,o=>o.t);for(const[k,v]of Object.entries(by))if(v.length!==4)console.log('compte',k,v.length)
console.log(out.length,out.filter(o=>o.kind==='new').length,(fs.statSync(OUT+'addons.json').size/1024|0)+'Ko',(fs.statSync(OUT+'stills.json').size/1024|0)+'Ko',Object.keys(stills).length)
