import {compileScene} from './scene.mjs'; import {runField, IMPORTS} from './formula.mjs'
export async function live(raw, name){const scene=compileScene(raw,name);const ex=[];for(const f of scene.fields){const m=await WebAssembly.instantiate(f.bytes,{m:IMPORTS,Math:IMPORTS,env:IMPORTS});ex.push(m.instance.exports)}
return {scene,draw:d=>scene.draw(d,(i,v,p)=>runField(scene.fields[i],ex[i],v,p))}}
