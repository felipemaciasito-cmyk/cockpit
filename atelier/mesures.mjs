// Mesures : lisibilité du texte sur le décor nu, mouvement d'une image à l'autre, poids.
import fs from 'fs'; import {live} from './moteur.mjs'
import {createRequire} from 'module'; const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright')
const {A}=await import('./decors-2.mjs')
const T=new URL('..',import.meta.url).pathname+'themes/'
const base=o=>({five:32,seven:26,cacheMin:41,tools:9,errors:0,pulses:[],clicks:[],isWorking:false,energy:0,t:20,ctx:45,...o})
const list=A.map(a=>({id:a.theme+'/'+a.id,scene:a.scene,ink:a.grays[4],sub:a.grays[5],conv:a.place==='conversation'}))
for(const n of fs.readdirSync(T)){if(!fs.existsSync(T+n+'/cockpit-theme.json'))continue;const d=JSON.parse(fs.readFileSync(T+n+'/cockpit-theme.json'));if(d.addons.basic.scene)list.push({id:'*'+n,scene:d.addons.basic.scene,ink:d.app.grays[4],sub:d.app.grays[5],conv:d.addons.basic.place==='conversation'})}
const jobs=[];for(const a of list){const l=await live(a.scene,a.id);const f=[];
 for(const c of[10,50,90])f.push(l.draw(base({ctx:c,t:20+c})))
 for(const s of[0,1])f.push(l.draw(base({t:40+s})))           // calme, 1 image/s
 for(const s of[0,1,2])f.push(l.draw(base({t:40+s*.65,energy:1,isWorking:true})))  // écriture, 4 images/s
 jobs.push({id:a.id,ink:a.ink,sub:a.sub,conv:a.conv,kb:Math.max(...f.map(x=>x.length))/1024,f})}
const b=await chromium.launch();const out=(await Promise.all([0,1,2,3].map(async k=>{const p=await b.newPage();return p.evaluate(async js=>{const lin=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;const L=(r,g,b)=>.2126*lin(r)+.7152*lin(g)+.0722*lin(b);const res=[]
 for(const j of js){const px=[];for(const s of j.f){const im=new Image();im.src='data:image/svg+xml,'+encodeURIComponent(s);await im.decode().catch(()=>{});const c=document.createElement('canvas');c.width=480;c.height=j.conv?34:300;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);const d=g.getImageData(0,0,c.width,c.height).data;const o=new Float32Array(d.length/4);for(let i=0;i<o.length;i++)o[i]=L(d[i*4],d[i*4+1],d[i*4+2]);px.push(o)}
 const h=c=>L(...[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));const cr=ink=>{let w=99;const li=h(ink);for(const o of px.slice(0,3)){const v=[...o].map(x=>(Math.max(x,li)+.05)/(Math.min(x,li)+.05)).sort((a,b)=>a-b);w=Math.min(w,v[v.length*.01|0])}return w}
 const enc=x=>Math.cbrt(x)*100;const mv=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(enc(a[i])-enc(b[i]));return s/a.length};const pic=o=>{let s=0;for(const x of o)s+=x;return s/o.length}
 res.push({id:j.id,kb:Math.round(j.kb),c1:+cr(j.ink).toFixed(1),c2:+cr(j.sub).toFixed(1),calm:+mv(px[3],px[4]).toFixed(2),write:+((mv(px[5],px[6])+mv(px[6],px[7]))/2).toFixed(2),lum:+pic(px[1]).toFixed(3)})}
 return res},jobs.filter((_,i)=>i%4===k))}))).flat();await b.close()
out.sort((a,b)=>b.write-a.write);fs.mkdirSync(new URL('.',import.meta.url).pathname+'vues',{recursive:true});fs.writeFileSync(new URL('.',import.meta.url).pathname+'vues/mesures.json',JSON.stringify(out))
const n=out.filter(o=>o.id[0]!='*'),o=out.filter(o=>o.id[0]=='*'),av=(l,k)=>(l.reduce((s,x)=>s+x[k],0)/l.length).toFixed(2)
console.log('nouveaux',n.length,'calme',av(n,'calm'),'écrit',av(n,'write'),'| référence',o.length,'calme',av(o,'calm'),'écrit',av(o,'write'))
console.log('contraste faible',n.filter(x=>x.c1<7||x.c2<4.5).map(x=>`${x.id} ${x.c1}/${x.c2}`).join(', '))
console.log('lourds',n.filter(x=>x.kb>45).map(x=>x.id+' '+x.kb).join(', '))
console.log('mouvement',n.slice(0,22).map(x=>`${x.id} ${x.calm}/${x.write}`).join(', '));console.log('réf',o.map(x=>`${x.id} ${x.calm}/${x.write} c${x.c1}/${x.c2}`).join(', '))
