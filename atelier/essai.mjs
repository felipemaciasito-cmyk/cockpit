// Essaie la page (clic, simulation, choix, rechargement) en 1280, 720 et 390 px. Lancer page.mjs avant.
import {createRequire} from 'module'; const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? '/opt/node-tools/node_modules/playwright')
import fs from 'fs';import http from 'http';import path from 'path'
const H=new URL('.',import.meta.url).pathname,srv=http.createServer((q,r)=>{const f=path.join(H,'page',q.url==='/'?'index.html':path.normalize(q.url));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'text/javascript','.json':'application/json'}[path.extname(f)]??'text/plain'});r.end(fs.readFileSync(f))}).listen(8123)
fs.mkdirSync(H+'vues',{recursive:true})
const b=await chromium.launch(),O=H+'vues/',err=[]
const open=async(w,h,o={})=>{const p=await b.newPage({viewport:{width:w,height:h},...o});p.setDefaultTimeout(4000);p.on('pageerror',e=>err.push(w+' '+e.message));p.on('console',m=>m.type()==='error'&&!/fonts|ERR_/.test(m.text())&&err.push(w+' '+m.text()));await p.goto('http://localhost:8123/');await p.waitForSelector('#app');await p.waitForTimeout(900);return p}
await Promise.all([
 (async()=>{const p=await open(1280,900);await p.screenshot({path:O+'p1.png'});
  // clic, simulation, vote
  await p.selectOption('#theme','abysses');await p.click('[data-k="abysses--sillage"]');await p.waitForTimeout(300);const r=await p.locator('#app').boundingBox();await p.mouse.click(r.x+r.width*.8,r.y+r.height*.2);await p.waitForTimeout(1700);await p.screenshot({path:O+'p2.png'})
  await p.click('#vote [data-v=oui]');await p.click('#next');await p.click('#next');await p.click('#vote [data-v=revoir]');await p.fill('#mot','un peu plus sombre');await p.click('#play');await p.waitForTimeout(4200);console.log(await p.textContent('#count'),'|',await p.textContent('#nom'),'|',await p.textContent('#live'));
  await p.click('#play');await p.reload();await p.waitForSelector('#app');console.log('après rechargement',await p.textContent('#count'),await p.inputValue('#mot'))
  await p.locator('#galerie').scrollIntoViewIfNeeded();await p.evaluate(()=>scrollTo(0,document.querySelector('#galerie').offsetTop));await p.waitForTimeout(1200);await p.screenshot({path:O+'p3.png'})
  const t0=Date.now();await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){scrollTo(0,y);await new Promise(r=>setTimeout(r,90))}});await p.waitForTimeout(1500);console.log('vignettes vides',await p.evaluate(()=>[...document.querySelectorAll('.thumb img')].filter(i=>!i.src||!i.naturalWidth).length),Date.now()-t0+'ms')
  await p.addStyleTag({content:'.sum{display:none}'});await p.locator('#list').screenshot({path:O+'gal.png'})})(),
 (async()=>{const p=await open(720,900,{colorScheme:'dark'});await p.screenshot({path:O+'p4.png'})})(),
 (async()=>{const p=await open(390,844,{isMobile:true,hasTouch:true});await p.screenshot({path:O+'p5.png'});console.log('déborde',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));await p.evaluate(()=>scrollTo(0,document.querySelector('#galerie').offsetTop));await p.waitForTimeout(900);await p.screenshot({path:O+'p6.png'})})(),
 (async()=>{const p=await open(800,600,{reducedMotion:'reduce'});console.log('réduit',await p.isVisible('#still'));
  for(const k of await p.$$eval('.thumb',l=>l.map(x=>x.dataset.k))){await p.evaluate(k=>document.querySelector(`.thumb[data-k="${k}"]`).click(),k)}})()])
await b.close();srv.close();console.log('erreurs',err)
