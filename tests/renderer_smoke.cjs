/* Dependency-free renderer contract test. Fake GL validates JS execution,
   draw submission and scene state; real shader/pixel tests remain in playtest.py. */
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8');
const code=source.slice(source.indexOf('/* ---------- 3D lab scene: Winter Workshop'),source.indexOf('/* ---------- 3D lab scene: 2D fallback'));
assert(code.length>5000);
let draws=0,uploads=0,lastText='',failGl=false,frame=0;
function makeGL(){
 const constants={TRIANGLES:4,LINES:1,POINTS:0,ARRAY_BUFFER:34962,STATIC_DRAW:35044,DYNAMIC_DRAW:35048,FLOAT:5126};
 let gl=new Proxy(constants,{get(o,k){if(k in o)return o[k];if(k==='getShaderParameter'||k==='getProgramParameter')return ()=>true;if(k==='getAttribLocation')return (_p,n)=>n==='pos'?0:1;if(k==='getUniformLocation'||k.startsWith('create'))return ()=>({});if(k==='drawArrays')return (_mode,_first,n)=>{assert(n>0);draws++;};if(k==='bufferData')return (_t,a)=>{assert(a.length>0);assert(Array.from(a).every(Number.isFinite));uploads++;};if(k==='uniformMatrix4fv')return (_l,_t,m)=>{assert.equal(m.length,16);assert(Array.from(m).every(Number.isFinite));};return ()=>{};}});
 return gl;
}
const gl=makeGL(),ids={},all=[];
const c2d=new Proxy({},{get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});if(k==='fillText')return t=>{lastText=t};return o[k]||(()=>{});}});
function makeEl(tag='div',id){
 let classes=new Set(),listeners={},kids=[],data={};const e={tagName:tag.toUpperCase(),style:{},dataset:data,children:kids,attributes:{},textContent:'',value:'',width:960,height:540,
  classList:{toggle(k,v){if(v===undefined)v=!classes.has(k);v?classes.add(k):classes.delete(k);return v},contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)},
  append(x){kids.push(x);x.parentNode=e;},after(x){all.push(x);},insertBefore(x){kids.push(x);x.parentNode=e;},setAttribute(k,v){this.attributes[k]=String(v)},addEventListener(k,v){listeners[k]=v},dispatch(k,arg={}){listeners[k]?.(arg)},setPointerCapture(){},click(){this.onclick?.()},getContext(k){if(k==='2d')return c2d;return failGl?null:gl},getClientRects(){return [{width:1000,height:625}]},getBoundingClientRect(){return {width:1000,height:625}},
  querySelectorAll(sel){let name=sel==='[data-camera]'?'camera':sel==='[data-zoom]'?'zoom':null;return name?kids.filter(x=>x.dataset[name]):[]}
 };
 Object.defineProperty(e,'id',{get(){return id},set(v){id=v;ids[v]=e}});if(id)ids[id]=e;
 Object.defineProperty(e,'innerHTML',{set(v){for(const [_,k,val] of v.matchAll(/data-(camera|zoom)="([^"]+)"/g)){let b=makeEl('button');b.dataset[k]=val;kids.push(b);}for(const [_,i] of v.matchAll(/id="([^"]+)"/g))makeEl('span',i);}});
 all.push(e);return e;
}
const root=makeEl(),world=makeEl('canvas','world'),clock=makeEl('span','clock');root.append(world);clock.textContent='DAY 01 · 07:00 / CLEAR';
const state={minute:420,online:true,devices:[{id:1,type:'cpu',enabled:true},{id:2,type:'npu',enabled:true}],battery:1.8,capacity:3,reserve:24,credits:450,solar:1.6,grid:true,outageUntil:0,temp:32,queue:[]};
const pl={stage:0,loss:9.8};const power={pv:0,compute:.025,grid:0,active:[{id:2}]};
let fallback=0,inspect='';
const fakeDocument={hidden:false,createElement:tag=>makeEl(tag),getElementById:id=>ids[id],querySelector(sel){if(sel.startsWith('[data-inspect='))return{click(){inspect=sel}};return null},activeElement:null};
const localStorage=new Map();const context={document:fakeDocument,$:id=>ids[id],PL:{state,power,reserve:1.25,runtime:36.1},T:{ensure:()=>pl,stageRate:()=>18,STAGES:[{name:'Corpus Assembly'}]},clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),localStorage:{getItem:k=>localStorage.get(k),setItem:(k,v)=>localStorage.set(k,v)},console,Math,Float32Array,Number,Object,Array,performance:{now:()=>frame++},Image:class{},window:null};
context.window=context;context.devicePixelRatio=1.5;context.matchMedia=()=>({matches:false});context.addEventListener=()=>{};context.__pl3d2d=()=>fallback++;
vm.createContext(context);vm.runInContext('(function(){'+code+'})()',context);
context.__pl3d(1000);
assert(context.__plLabView.live());assert(draws>25);assert(context.__plLabView.meshCount()>=5);assert.equal(ids.glRuntime.textContent,'36.1 h');assert.equal(ids.glWorkers.textContent,'1 / 2');assert.equal(ids.glStage.textContent,'1 / 12');
const toolbar=all.find(e=>e.className==='gl-toolbar');toolbar.querySelectorAll('[data-camera]').find(e=>e.dataset.camera==='rack').click();
assert.equal(context.__plLabView.camera(),'rack');assert(inspect.includes('compute'));assert.equal(toolbar.querySelectorAll('[data-camera]').find(e=>e.dataset.camera==='rack').attributes['aria-pressed'],'true');
ids.glQuality.value='eco';ids.glQuality.onchange();assert.equal(context.__plLabView.quality(),'eco');assert.equal(localStorage.get('ceti-powerlab-render'),'eco');
const prevFrame=context.__plLabView.frame();context.__pl3d(1020);assert.equal(context.__plLabView.frame(),prevFrame);context.__pl3d(1200);assert(context.__plLabView.frame()>prevFrame);
state.online=false;state.battery=.01;context.PL.runtime=.1;context.__pl3d(1400);assert.equal(ids.glRoomState.textContent,'MYA OFFLINE');assert(ids.glSignal.classList.contains('off'));
state.online=true;state.devices=Array.from({length:10},(_,i)=>({id:i,type:'v100',enabled:true}));power.active=state.devices;pl.stage=12;context.__pl3d(1600);assert.equal(ids.glWorkers.textContent,'10 / 10');assert.equal(ids.glStage.textContent,'PUBLISH');
context.__plLabView.reset();assert.equal(context.__plLabView.camera(),'overview');
ids.worldGL.dispatch('webglcontextlost',{preventDefault(){}});context.__pl3d(1800);assert.equal(fallback,1);assert.equal(ids.glRenderMode.textContent,'2D FALLBACK');assert.equal(ids.worldGL.style.display,'none');assert.equal(world.style.display,'');
console.log('PASS: render submission, cached meshes, state HUD, camera selection, eco throttling, 10 bays, offline state, context-loss fallback; '+draws+' draws, '+uploads+' buffer uploads');
