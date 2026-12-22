/* CETI: PowerLab v1.1 — game UI layer.
   Tabbed screens (Jero Terminal style), a guided objective bar, a real
   3D lab scene (software renderer, no libraries), Ren'Py-style story
   player wiring, chapter replay + backlog. Grafted over the v1.0 sim:
   every panel keeps its IDs and logic, only its home screen changes. */
(function(){
'use strict';
var PL=window.__POWERLAB, T=window.__PL_TEST__; if(!PL||!T) return;
var $=function(id){return document.getElementById(id)};
var clamp=function(x,a,b){return Math.max(a,Math.min(b,x))};

/* ---------- tab screens ---------- */
var TABS=[
 {id:'lab',label:'LAB',panels:['Homelab / cutaway','Survival control','Energy telemetry']},
 {id:'skills',label:'SKILLS',panels:['Skill training queue','Lab character']},
 {id:'pipeline',label:'PIPELINE',panels:['Frontier 8B pipeline']},
 {id:'market',label:'MARKET',panels:['Research operations','Local compute rack','Surplus hardware market','Night Market · via Bathinda']},
 {id:'story',label:'STORY',panels:['Campaign chapters','Story · chapters']},
 {id:'ledger',label:'LEDGER',panels:['CETI terminal','Research archive']}
];
var topbar=document.querySelector('.topbar');
var tabbar=document.createElement('nav'); tabbar.className='tabbar'; tabbar.setAttribute('aria-label','Game screens');
var screens={};
TABS.forEach(function(tb){
 var b=document.createElement('button'); b.type='button'; b.dataset.tab=tb.id;
 b.innerHTML=tb.label+'<span class="tab-badge" id="badge-'+tb.id+'"></span>';
 b.onclick=function(){showTab(tb.id)}; tabbar.append(b);
 var scr=document.createElement('div'); scr.className='tab-screen'; scr.id='tab-'+tb.id; screens[tb.id]=scr;
});
topbar.after(tabbar);
var host=document.createElement('div'); host.id='tabHost'; tabbar.after(host);
TABS.forEach(function(tb){host.append(screens[tb.id])});
function panelByHead(text){var found=null;
 document.querySelectorAll('.panel h2').forEach(function(h){ if(h.textContent.trim()===text) found=h.closest('.panel'); });
 return found;}
TABS.forEach(function(tb){ tb.panels.forEach(function(name){ var p=panelByHead(name); if(p) screens[tb.id].append(p); }); });
['campaignGrid'].forEach(function(id){var el=$(id); if(el&&!el.children.length) el.style.display='none';});
document.querySelectorAll('section.grid').forEach(function(g){ if(!g.children.length) g.style.display='none'; });
var CHAPTERS=[
 {id:'ch1',n:1,title:'First Light',day:1},{id:'ch2',n:2,title:'Corpus Winter',day:4},
 {id:'contract1',n:3,title:'First Contract',day:6},{id:'ch3',n:4,title:'Specialization',day:8},
 {id:'quiet',n:5,title:'The Quiet Hours',day:10},{id:'broker',n:6,title:'The Bathinda Broker',day:12},
 {id:'ch4',n:7,title:'The Long Run',day:15},{id:'spike',n:8,title:'Loss Spike',day:17},
 {id:'party',n:9,title:'The Launch Party',day:19},{id:'ch5',n:10,title:'The Offer',day:22},
 {id:'evaleve',n:11,title:'Eval Eve',day:24},{id:'buyout',n:12,title:'The Fade-Away Offer',day:26},
 {id:'ch6',n:13,title:'Eval Week',day:27},{id:'publish',n:14,title:'Publish Day',day:31}
];
var currentTab='lab';
function showTab(id){ currentTab=id;
 TABS.forEach(function(tb){ screens[tb.id].classList.toggle('on',tb.id===id); });
 tabbar.querySelectorAll('button').forEach(function(b){ b.classList.toggle('on',b.dataset.tab===id); });
 try{localStorage.setItem('ceti-powerlab-tab',id)}catch(e){}
 if(id==='story') renderStory();
 window.scrollTo({top:0,behavior:'smooth'}); }
window.__plShowTab=showTab;
var savedTab='lab'; try{savedTab=localStorage.getItem('ceti-powerlab-tab')||'lab'}catch(e){}
showTab(TABS.some(function(t){return t.id===savedTab})?savedTab:'lab');

/* ---------- objective bar (Mya guides you) ---------- */
var obj=document.createElement('div'); obj.className='objective'; obj.id='objectiveBar';
var bootImg=document.querySelector('.boot-inner>img[alt="Mya"]');
obj.innerHTML='<img class="obj-mya" alt="Mya"><div class="obj-body"><div class="obj-next" id="objNext">…</div><div class="obj-coach" id="objCoach"></div></div><button class="obj-btn" id="objBtn" type="button">Go</button>';
if(bootImg) obj.querySelector('.obj-mya').src=bootImg.src;
tabbar.before(obj);
var objAction=null;
function objective(){var s=PL.state,pl=T.ensure();
 if(pl.ending&&!pl.sandbox) return {text:'Campaign sealed: '+pl.ending.toUpperCase()+' · sandbox or start a new winter',btn:'New campaign',act:function(){$('newBtn').click()}};
 if(window.__plVn&&__plVn.isOpen()) return {text:'A story scene is waiting for your choice',btn:'Continue scene',act:function(){}};
 if(pl.stage>=12) return {text:'Publish window open — name the model and choose its release',btn:'To the story',act:function(){showTab('story')}};
 if(T.stageRate(s)<=0) return {text:'Pipeline stalled — no powered compute reaches it. Check rack, cap and reserve',btn:'Fix power',act:function(){showTab('lab')}};
 if(!pl.skillQueue.length) return {text:'Skill queue is empty — queue training, it runs while you sleep',btn:'Queue skills',act:function(){showTab('skills')}};
 var hasV100=s.devices.some(function(d){return d.type==='v100'});
 if(!hasV100&&s.credits>=240) return {text:'You can afford a V100 — it multiplies your training rate',btn:'To market',act:function(){showTab('market')}};
 if(s.credits<70&&!s.queue.length) return {text:'Credits are low and bills settle daily — queue a verified contract',btn:'Queue contract',act:function(){showTab('market')}};
 if(!pl.spec&&PL.day()>=8) return {text:'Day 8 — declare your specialization in the story scene',btn:'To the story',act:function(){showTab('story')}};
 return {text:(window.__plNext?__plNext():'Lab running'),btn:'Sleep 8h',act:function(){var b=$('sleepBtn'); if(b) b.click();}};}
function coachText(){var pl=T.ensure(); if(pl.coach>=3||pl.coach===99) return '';
 if(pl.skillQueue.length&&pl.coach<1) pl.coach=1;
 if(pl.stage>=1&&pl.coach<2) pl.coach=2;
 if(pl.spec&&pl.coach<3) pl.coach=3;
 return ['Coach: 1) Grow the skill tree in SKILLS — it trains offline. 2) Keep contracts running in MARKET to pay the daily bills. 3) Sleep 8h to advance the story.',
 'Coach: good — training is queued. Watch the PIPELINE gates: work alone cannot beat the calendar.',
 'Coach: first stage sealed. Day 8 brings your specialization choice in STORY.'][pl.coach]||'';}
function renderObjective(){var o=objective();
 $('objNext').textContent='NEXT · '+o.text;
 $('objBtn').textContent=o.btn; objAction=o.act;
 $('objCoach').textContent=coachText();
 $('objCoach').style.display=$('objCoach').textContent?'':'none';
 var s=PL.state,pl=T.ensure();
 $('badge-skills').classList.toggle('on',!pl.skillQueue.length&&!pl.ending);
 $('badge-market').classList.toggle('on',s.credits>=240&&!s.devices.some(function(d){return d.type==='v100'}));
 $('badge-story').classList.toggle('on',!!(window.__plVn&&__plVn.isOpen()));}
$('objBtn').onclick=function(){ if(objAction) objAction(); };
$('objCoach').onclick=function(){ T.ensure().coach=99; renderObjective(); };
setInterval(renderObjective,700); renderObjective();

/* ---------- story screen: chapters, replay, backlog ---------- */

function renderStory(){var pl=T.ensure(); var hostEl=$('storyChapters'); if(!hostEl) return; if(window.__plRenderGallery) __plRenderGallery();
 hostEl.innerHTML=CHAPTERS.map(function(c){
  var done=!!pl.scenesDone[c.id];
  var choice=pl.choicesMade[c.id];
  return '<div class="story-ch '+(done?'read':'locked')+'"><b>CH '+c.n+' · '+c.title+'</b><span>'+(done?(choice?'Your choice: '+choice:'Read'):'Day '+c.day+' · not yet')+'</span>'+
   (done?'<button type="button" data-replay="'+c.id+'">Replay</button>':'')+'</div>';}).join('');
 hostEl.querySelectorAll('[data-replay]').forEach(function(b){ b.onclick=function(){ window.__plReplay(b.dataset.replay); }; });
 var bl=$('storyBacklog');
 if(pl.backlog&&pl.backlog.length){ bl.innerHTML=pl.backlog.slice(-60).map(function(e){
   return '<div class="bl-line'+(e.choice?' choice':'')+'"><b>'+e.who+'</b><span>'+e.text+'</span></div>';}).join('');
  bl.scrollTop=bl.scrollHeight; } }
setInterval(function(){ if(currentTab==='story') renderStory(); },1500);

/* ---------- VN quick menu (Ren'Py style) ---------- */
function renderBacklog(){var pl=T.ensure(); var list=$('vnBacklogList'); if(!list) return;
 list.innerHTML=(pl.backlog||[]).map(function(e){
  return '<div class="bl-line'+(e.choice?' choice':'')+'"><b>'+e.who+'</b><span>'+e.text+'</span></div>';}).join('')||'<span class="muted">Nothing yet.</span>';
 list.scrollTop=list.scrollHeight; }
var bb=$('vnBacklogBtn'); if(bb) bb.onclick=function(ev){ev.stopPropagation(); renderBacklog(); $('vnBacklog').classList.remove('hide');};
var bc=$('vnBacklogClose'); if(bc) bc.onclick=function(ev){ev.stopPropagation(); $('vnBacklog').classList.add('hide');};
var ab=$('vnAutoBtn'); if(ab) ab.onclick=function(ev){ev.stopPropagation(); ab.classList.toggle('on',window.__plVn.auto());};
var sb=$('vnSkipBtn'); if(sb) sb.onclick=function(ev){ev.stopPropagation(); window.__plVn.skip();};

/* ---------- 3D lab scene: Winter Workshop (v1.4) ---------- */
var canvas2d=$('world'); if(!canvas2d) return;
var glWrap=document.createElement('div'); glWrap.className='gl-wrap';
canvas2d.parentNode.insertBefore(glWrap,canvas2d); glWrap.append(canvas2d);
var glCanvas=document.createElement('canvas'); glCanvas.id='worldGL'; glWrap.append(glCanvas);
var glLabels=document.createElement('div'); glLabels.id='glLabels'; glWrap.append(glLabels);
var glVig=document.createElement('div'); glVig.className='gl-vignette'; glWrap.append(glVig);
var glOff=document.createElement('div'); glOff.className='gl-offline'; glOff.textContent='⚠ MYA OFFLINE — RESTORE POWER'; glOff.style.display='none'; glWrap.append(glOff);
var yaw=.06,yawTarget=.06,dragging=false,dragX=0,dragY=0,orbitPitch=0,pitchTarget=0,zoom=1,zoomTarget=1;
var reducedMotion=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var cameraPresets={
 overview:{target:[0,1.55,-1.35],yaw:.06,dist:10.2,height:3.5},
 rack:{target:[3.15,1.65,-2.05],yaw:.18,dist:5.2,height:2.25},
 power:{target:[-3.8,1.25,-2.1],yaw:-.18,dist:5.6,height:2.6},
 mya:{target:[-.8,1.65,-1.75],yaw:0,dist:4.8,height:2.15}
};
var cameraMode='overview',cameraTarget=cameraPresets.overview.target.slice(),cameraDist=10.2,cameraHeight=3.5;
var quality='auto',adaptiveDpr=1.25,frameEMA=0,slowFrames=0,fastFrames=0,lastRender=0,lastFrameT=0,softwareGL=false;
function ecoLike(){return quality==='eco'||(quality==='auto'&&softwareGL);}
try{ var storedQuality=localStorage.getItem('ceti-powerlab-render'); if(['auto','eco','high'].indexOf(storedQuality)>=0) quality=storedQuality; }catch(e){}
var glToolbar=document.createElement('div'); glToolbar.className='gl-toolbar';
glToolbar.innerHTML='<div class="gl-cam-group" role="group" aria-label="Lab camera"><button type="button" data-camera="overview" class="on" aria-pressed="true">Lab</button><button type="button" data-camera="rack" aria-pressed="false">Rack</button><button type="button" data-camera="power" aria-pressed="false">Power</button><button type="button" data-camera="mya" aria-pressed="false">Mya</button></div><div class="gl-zoom" role="group" aria-label="Camera zoom"><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-zoom="out" aria-label="Zoom out">−</button></div><label class="gl-quality">Graphics <select id="glQuality" aria-label="Graphics quality"><option value="auto">Auto</option><option value="eco">Eco</option><option value="high">High</option></select></label>';
glWrap.after(glToolbar);
var glHud=document.createElement('div'); glHud.className='gl-hud';
glHud.innerHTML='<div class="gl-hud-status"><span id="glSignal" class="gl-signal"></span><span id="glRoomState">MYA ONLINE</span></div><div class="gl-hud-info"><span id="glWeather"></span><span id="glRenderMode">WEBGL</span></div>';
glWrap.append(glHud);
var glStrip=document.createElement('div'); glStrip.className='gl-strip';
glStrip.innerHTML='<div><span>Protected runtime</span><b id="glRuntime">—</b></div><div><span>Active workers</span><b id="glWorkers">—</b></div><div><span>Training stage</span><b id="glStage">—</b></div><div><span>Credits</span><b id="glCredits">—</b></div>';
glToolbar.after(glStrip);
var glHint=document.createElement('div');glHint.className='gl-hint';glHint.textContent='Drag to orbit · + / − to zoom';glWrap.append(glHint);
glCanvas.setAttribute('aria-label','Interactive 3D PowerLab. Use camera buttons, arrow keys or drag to orbit.');glCanvas.tabIndex=0;
function setCamera(mode){
 if(!cameraPresets[mode])return;
 cameraMode=mode; yawTarget=cameraPresets[mode].yaw; pitchTarget=0; zoomTarget=1;
 glToolbar.querySelectorAll('[data-camera]').forEach(function(b){var active=b.dataset.camera===mode;b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active));});
 var key={rack:'compute',power:'battery',mya:'inverter'}[mode];
 if(key){var inspect=document.querySelector('[data-inspect="'+key+'"]');if(inspect)inspect.click();}
}
glToolbar.querySelectorAll('[data-camera]').forEach(function(b){b.onclick=function(){setCamera(b.dataset.camera);};});
glToolbar.querySelectorAll('[data-zoom]').forEach(function(b){b.onclick=function(){zoomTarget=clamp(zoomTarget+(b.dataset.zoom==='in'?-.12:.12),.78,1.45);};});
$('glQuality').value=quality;$('glQuality').onchange=function(){quality=this.value;adaptiveDpr=1.25;slowFrames=fastFrames=0;try{localStorage.setItem('ceti-powerlab-render',quality)}catch(e){};};
function orbit(dx,dy){yawTarget=clamp(yawTarget+dx,-.55,.55);pitchTarget=clamp(pitchTarget+dy,-.55,.65);}
glCanvas.addEventListener('pointerdown',function(e){if(e.button!==0&&e.pointerType==='mouse')return;dragging=true;dragX=e.clientX;dragY=e.clientY;if(glCanvas.setPointerCapture)glCanvas.setPointerCapture(e.pointerId);});
function releaseOrbit(){dragging=false;}
glCanvas.addEventListener('pointerup',releaseOrbit);glCanvas.addEventListener('pointercancel',releaseOrbit);glCanvas.addEventListener('lostpointercapture',releaseOrbit);
glCanvas.addEventListener('pointermove',function(e){if(!dragging)return;orbit((e.clientX-dragX)*.003,(e.clientY-dragY)*.004);dragX=e.clientX;dragY=e.clientY;});
glCanvas.addEventListener('wheel',function(e){if(!e.ctrlKey&&document.activeElement!==glCanvas)return;e.preventDefault();zoomTarget=clamp(zoomTarget+Math.sign(e.deltaY)*.10,.78,1.45);},{passive:false});
glCanvas.addEventListener('keydown',function(e){var used=true;switch(e.key){case 'ArrowLeft':orbit(-.08,0);break;case 'ArrowRight':orbit(.08,0);break;case 'ArrowUp':orbit(0,-.10);break;case 'ArrowDown':orbit(0,.10);break;case '+':case '=':zoomTarget=clamp(zoomTarget-.1,.78,1.45);break;case '-':zoomTarget=clamp(zoomTarget+.1,.78,1.45);break;case 'Home':setCamera('overview');break;default:used=false;}if(used)e.preventDefault();});
var labelKeys={rack:'compute',battery:'battery',solar:'solar',mya:'inverter',core:'compute',grid:'grid'};
function updateSceneHud(s,pl,power){
 var runtime=Number(PL.runtime)||0,protectedOK=runtime+.05>=s.reserve;
 $('glRoomState').textContent=!s.online?'MYA OFFLINE':!protectedOK?'RESERVE RECOVERY':s.outageUntil>s.minute?'GRID BLACKOUT':'MYA ONLINE';
 $('glSignal').classList.toggle('warn',!protectedOK||!s.online);$('glSignal').classList.toggle('off',!s.online);
 var clock=$('clock');$('glWeather').textContent=clock?clock.textContent:'Toronto winter';
 $('glRuntime').textContent=runtime.toFixed(1)+' h';$('glWorkers').textContent=(power.active||[]).length+' / '+s.devices.length;
 $('glStage').textContent=pl.stage>=12?'PUBLISH':(pl.stage+1)+' / 12';$('glCredits').textContent=Math.floor(s.credits).toLocaleString()+' CR';
}
var bootImgEl=document.querySelector('.boot-inner>img[alt="Mya"]');
var STAGE_COLORS=['#57d9c5','#57d9c5','#7fd069','#7fd069','#7fd069','#9be15d','#b388ff','#b388ff','#ffd479','#ff9e7a','#8fd0ff','#ffe27a'];
function hexRGB(h){ return [parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]; }

/* ----- minimal mat4 ----- */
function m4mul(a,b){ var o=new Float32Array(16);
 for(var c=0;c<4;c++) for(var r=0;r<4;r++){ var s=0; for(var k=0;k<4;k++) s+=a[k*4+r]*b[c*4+k]; o[c*4+r]=s; } return o; }
function m4persp(fov,asp,n,f){ var t=1/Math.tan(fov/2),o=new Float32Array(16);
 o[0]=t/asp; o[5]=t; o[10]=(f+n)/(n-f); o[11]=-1; o[14]=2*f*n/(n-f); return o; }
function m4trans(x,y,z){ var o=new Float32Array(16); o[0]=o[5]=o[10]=o[15]=1; o[12]=x; o[13]=y; o[14]=z; return o; }
function m4rotY(a){ var o=new Float32Array(16),c=Math.cos(a),s=Math.sin(a); o[0]=c;o[2]=-s;o[5]=1;o[8]=s;o[10]=c;o[15]=1; return o; }
function m4rotX(a){ var o=new Float32Array(16),c=Math.cos(a),s=Math.sin(a); o[0]=1;o[5]=c;o[6]=s;o[9]=-s;o[10]=c;o[15]=1; return o; }
function m4rotZ(a){ var o=new Float32Array(16),c=Math.cos(a),s=Math.sin(a); o[0]=c;o[1]=s;o[4]=-s;o[5]=c;o[10]=1;o[15]=1; return o; }
function m4scale(x,y,z){ var o=new Float32Array(16); o[0]=x;o[5]=y;o[10]=z;o[15]=1; return o; }
function m4apply(m,v){ return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12], m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13], m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14], m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15]]; }

var gl=null; try{ gl=glCanvas.getContext('webgl',{preserveDrawingBuffer:true,antialias:true})||glCanvas.getContext('experimental-webgl'); }catch(e){ gl=null; }
if(gl){ try{ var dbg=gl.getExtension('WEBGL_debug_renderer_info'); var rend=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)||''):''; softwareGL=/swiftshader|llvmpipe|software rasterizer/i.test(rend); }catch(e){} }
if(!gl){ glCanvas.style.display='none'; glVig.style.display='none'; glLabels.style.display='none'; glToolbar.style.display='none'; glHint.style.display='none'; $('glRenderMode').textContent='2D FALLBACK'; }
else { canvas2d.style.display='none'; }

var glReady=false, P1=null, P2=null, BUF={};
function glShader(type,src){ var s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function glProgram(vs,fs){ var p=gl.createProgram(); gl.attachShader(p,glShader(gl.VERTEX_SHADER,vs)); gl.attachShader(p,glShader(gl.FRAGMENT_SHADER,fs));
 gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }
function glBuf(data){ var b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW); return b; }
function glTex(img){ var t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 if(img) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img); return t; }
function glTexUpdate(t,img){ gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img); }

/* geometry builders: [pos3, normal3] interleaved */
function geoBox(w,h,d){ var x=w/2,y=h/2,z=d/2,F=[];
 function quad(a,b,c,dd,n){ F.push(a[0],a[1],a[2],n[0],n[1],n[2], b[0],b[1],b[2],n[0],n[1],n[2], c[0],c[1],c[2],n[0],n[1],n[2],
  a[0],a[1],a[2],n[0],n[1],n[2], c[0],c[1],c[2],n[0],n[1],n[2], dd[0],dd[1],dd[2],n[0],n[1],n[2]); }
 quad([-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z],[0,0,1]);
 quad([x,-y,-z],[-x,-y,-z],[-x,y,-z],[x,y,-z],[0,0,-1]);
 quad([x,-y,z],[x,-y,-z],[x,y,-z],[x,y,z],[1,0,0]);
 quad([-x,-y,-z],[-x,-y,z],[-x,y,z],[-x,y,-z],[-1,0,0]);
 quad([-x,y,z],[x,y,z],[x,y,-z],[-x,y,-z],[0,1,0]);
 quad([-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z],[0,-1,0]);
 return F; }
function geoPlane(w,h){ var x=w/2,y=h/2; return [-x,-y,0,0,0,1, x,-y,0,0,0,1, x,y,0,0,0,1, -x,-y,0,0,0,1, x,y,0,0,0,1, -x,y,0,0,0,1]; }
function geoPlaneUV(w,h){ var x=w/2,y=h/2; return [-x,-y,0,0,1, x,-y,0,1,1, x,y,0,1,0, -x,-y,0,0,1, x,y,0,1,0, -x,y,0,0,0]; }
function geoDisc(r,seg){ var F=[]; for(var i=0;i<seg;i++){ var a1=i/seg*6.283,a2=(i+1)/seg*6.283;
 F.push(0,0,0,0,0,1, Math.cos(a1)*r,Math.sin(a1)*r,0,0,0,1, Math.cos(a2)*r,Math.sin(a2)*r,0,0,0,1); } return F; }
function geoSphere(r,seg){ var F=[];
 for(var i=0;i<seg;i++) for(var j=0;j<seg/2;j++){ var a1=i/seg*6.283,a2=(i+1)/seg*6.283,b1=j/(seg/2)*3.1416,b2=(j+1)/(seg/2)*3.1416;
  function pt(a,b){ return [Math.sin(b)*Math.cos(a)*r,Math.cos(b)*r,Math.sin(b)*Math.sin(a)*r]; }
  var p1=pt(a1,b1),p2=pt(a2,b1),p3=pt(a2,b2),p4=pt(a1,b2);
  [p1,p2,p3,p1,p3,p4].forEach(function(p){ var l=Math.sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2])||1; F.push(p[0],p[1],p[2],p[0]/l,p[1]/l,p[2]/l); }); }
 return F; }
function geoIcoLines(r){ var t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]];
 V=V.map(function(v){ var l=Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]); return [v[0]/l*r,v[1]/l*r,v[2]/l*r]; });
 var E=[[0,1],[0,5],[0,7],[0,10],[0,11],[1,5],[1,7],[1,8],[1,9],[2,3],[2,4],[2,6],[2,10],[2,11],[3,4],[3,6],[3,8],[3,9],[4,5],[4,9],[5,9],[5,11],[6,7],[6,8],[6,10],[7,8],[7,10],[8,9],[10,11],[4,11]];
 var F=[]; E.forEach(function(e){ F.push(V[e[0]][0],V[e[0]][1],V[e[0]][2],0,1,0, V[e[1]][0],V[e[1]][1],V[e[1]][2],0,1,0); }); return F; }
function geoRing(r,seg){ var F=[]; for(var i=0;i<seg;i++){ var a1=i/seg*6.283,a2=(i+1)/seg*6.283;
 F.push(Math.cos(a1)*r,Math.sin(a1)*r,0,0,1,0, Math.cos(a2)*r,Math.sin(a2)*r,0,0,1,0); } return F; }

/* canvas textures: window sky + monitor */
var skyCanvas=document.createElement('canvas'); skyCanvas.width=768; skyCanvas.height=384;
var monCanvas=document.createElement('canvas'); monCanvas.width=512; monCanvas.height=288;
var rackCanvas=document.createElement('canvas');rackCanvas.width=512;rackCanvas.height=128;
var glowCanvas=document.createElement('canvas');glowCanvas.width=64;glowCanvas.height=64;
var grad=glowCanvas.getContext('2d').createRadialGradient(32,32,1,32,32,32);grad.addColorStop(0,'rgba(255,255,255,.9)');grad.addColorStop(.2,'rgba(255,255,255,.55)');grad.addColorStop(1,'rgba(255,255,255,0)');var gc=glowCanvas.getContext('2d');gc.fillStyle=grad;gc.fillRect(0,0,64,64);
var snowPts=[];for(var si=0;si<84;si++)snowPts.push({x:(si*137.7)%768,y:(si*41.3)%384,s:1+(si%4)*.65,v:3+(si%7)*.8});
function drawSky(t,dayF,weatherName){
 var c=skyCanvas.getContext('2d'),W=768,H=384,day=clamp(dayF,0,1),night=day<.16,cloud=/CLOUD|OVERCAST|SNOW/.test(weatherName),snow=/SNOW/.test(weatherName);
 var gr=c.createLinearGradient(0,0,0,H);
 function rgb(a,b,k){return 'rgb('+a.map(function(v,i){return Math.round(v+(b[i]-v)*k);}).join(',')+')';}
 gr.addColorStop(0,rgb([5,15,34],[54,94,127],day));gr.addColorStop(.58,rgb([27,39,76],[161,190,202],day));gr.addColorStop(1,rgb([60,54,72],[212,212,196],day));c.fillStyle=gr;c.fillRect(0,0,W,H);
 if(night&&!cloud){c.fillStyle='#cbdcec';for(var i=0;i<58;i++)c.fillRect((i*127+23)%W,(i*71)%172,i%7?1:2,i%7?1:2);
  c.beginPath();c.arc(116,70,19,0,Math.PI*2);c.fillStyle='#d4e2e6';c.fill();}
 if(!night&&!cloud){var sun=c.createRadialGradient(602,110,1,602,110,100);sun.addColorStop(0,'rgba(255,226,170,.75)');sun.addColorStop(1,'rgba(255,226,170,0)');c.fillStyle=sun;c.fillRect(500,8,204,204);}
 if(cloud){for(var ci=0;ci<9;ci++){var cx=(ci*173)%W,cy=30+(ci*79)%170;var cl=c.createRadialGradient(cx,cy,0,cx,cy,120);cl.addColorStop(0,'rgba(195,207,221,.16)');cl.addColorStop(1,'rgba(150,165,187,0)');c.fillStyle=cl;c.fillRect(cx-120,cy-85,240,170);}}
 // Three parallax-like silhouettes and warm windows. Deterministic skyline.
 for(var layer=0;layer<3;layer++){
  for(var b=0;b<23;b++){var bx=b*36-18+layer*13,bw=27+(b*17+layer*5)%20,bh=34+(b*47+layer*37)%97+layer*15,base=H-18+(layer*11);
   c.fillStyle=rgb([13+layer*4,23+layer*3,40+layer*3],[57-layer*7,83-layer*7,98-layer*7],day);c.fillRect(bx,base-bh,bw,bh);
   c.fillStyle=rgb([40,54,75],[135,157,163],day);c.fillRect(bx,base-bh,bw,2);
   if(layer>0){for(var wy=base-bh+10;wy<base-7;wy+=10){for(var wx=bx+5;wx<bx+bw-4;wx+=8){var lit=(Math.floor(wx*3+wy*7+b*11)%7)<3;c.fillStyle=lit?(night?'rgba(255,193,99,.77)':'rgba(189,214,222,.32)'):'rgba(4,12,23,.48)';c.fillRect(wx,wy,3,4);}}}
  }
 }
 // CN Tower: tapered concrete shaft, observation pod and antenna.
 var tx=475;c.fillStyle=rgb([17,27,42],[72,91,104],day);c.beginPath();c.moveTo(tx-11,H);c.lineTo(tx-5,122);c.lineTo(tx-3,83);c.lineTo(tx+3,83);c.lineTo(tx+5,122);c.lineTo(tx+11,H);c.closePath();c.fill();
 c.beginPath();c.ellipse(tx,134,20,7,0,0,Math.PI*2);c.fill();c.fillRect(tx-15,132,30,10);c.fillRect(tx-8,104,16,5);c.fillRect(tx-1,32,2,84);
 c.fillStyle=night?'#f9c478':'#bac5cc';c.fillRect(tx-13,136,26,2);c.fillStyle='#e96762';if(Math.floor(t/850)%2===0)c.fillRect(tx-2,30,4,4);
 c.fillStyle='rgba(110,154,180,.20)';c.fillRect(0,H-8,W,8);
 if(snow){c.fillStyle='rgba(239,248,255,.65)';snowPts.forEach(function(f){var x=(f.x+t*.009+Math.sin(t*.001+f.s)*16)%W,y=(f.y+t*.013*f.v)%H;c.fillRect(x,y,f.s,f.s*1.7);});}
 // Frost and reflection at the lower glass lip.
 var frost=c.createLinearGradient(0,H-55,0,H);frost.addColorStop(0,'rgba(199,232,239,0)');frost.addColorStop(1,'rgba(199,232,239,.2)');c.fillStyle=frost;c.fillRect(0,H-55,W,55);
}
function drawMonitor(online,s,pl,power,rate){
 var c=monCanvas.getContext('2d'),w=512,h=288,stage=pl.stage<12?T.STAGES[pl.stage].name:'Publish';
 var green=online?'#97f2d6':'#d77c73',dim=online?'#487d83':'#6f4848';
 c.fillStyle='#061419';c.fillRect(0,0,w,h);c.fillStyle='#132d33';c.fillRect(0,0,w,35);c.fillStyle=green;c.font='bold 15px monospace';c.fillText('CETI / TRAINING CONSOLE',15,23);
 c.font='13px monospace';c.fillStyle=dim;c.fillText('CURRENT STAGE',15,58);c.font='bold 17px monospace';c.fillStyle=green;c.fillText(stage.toUpperCase().slice(0,32),15,81);
 var vals=[['WORK RATE',rate.toFixed(1)+' / h'],['RESEARCH',Math.round((power.compute||0)*1000)+' W'],['RACK TEMP',Math.round(s.temp)+' C'],['LOSS',pl.stage>=3&&Number.isFinite(pl.loss)?pl.loss.toFixed(3):'--']];
 vals.forEach(function(v,i){var x=15+(i%2)*250,y=107+Math.floor(i/2)*49;c.fillStyle=dim;c.font='11px monospace';c.fillText(v[0],x,y);c.fillStyle=green;c.font='bold 19px monospace';c.fillText(v[1],x,y+20);});
 c.fillStyle='#1a353b';c.fillRect(15,209,482,9);c.fillStyle=green;c.fillRect(15,209,482*clamp(pl.stage/12,0,1),9);
 c.fillStyle=dim;c.font='12px monospace';c.fillText('PIPELINE '+Math.min(pl.stage,12)+' / 12 STAGES SEALED',15,238);c.fillStyle=green;c.fillText(online?'RESERVE GUARD ONLINE':'NODE OFFLINE / RESEARCH STOPPED',15,264);
 for(var y=0;y<h;y+=4){c.fillStyle='rgba(0,0,0,.085)';c.fillRect(0,y,w,1);}
}
function makeRackTexture(){var c=rackCanvas.getContext('2d');var g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,'#69747b');g.addColorStop(.25,'#343e46');g.addColorStop(.8,'#1b252b');g.addColorStop(1,'#556169');c.fillStyle=g;c.fillRect(0,0,512,128);c.fillStyle='#111c23';c.fillRect(9,10,494,108);for(var yy=15;yy<105;yy+=9){for(var xx=16;xx<495;xx+=10){c.fillStyle=(xx+yy)%3?'#27373e':'#364b53';c.fillRect(xx,yy,5,4);}}c.fillStyle='#7f8a90';c.fillRect(2,4,508,2);c.fillRect(2,122,508,2);}
makeRackTexture();

var texSky=null,texMon=null,texMya=null,texPoster=null,texRack=null,texGlow=null,lastSkyDraw=-1e9,lastMonDraw=-1e9;
var labelEls={};
function makeLabel(id){var d=document.createElement('button');d.type='button';d.className='gl-label';glLabels.append(d);labelEls[id]=d;d.onclick=function(){var key=labelKeys[id],target={rack:'rack',battery:'power',solar:'power',mya:'mya',core:'mya',grid:'power'}[id];if(target)setCamera(target);var inspect=document.querySelector('[data-inspect="'+key+'"]');if(inspect)inspect.click();};return d;}
['rack','battery','solar','core','mya','grid'].forEach(makeLabel);

function glInit(){ if(glReady||!gl) return;
 P1=glProgram(
  'attribute vec3 pos; attribute vec3 nor; uniform mat4 mvp; uniform mat4 model; varying vec3 vN; varying vec3 vW;'+
  'void main(){ vN=normalize(mat3(model)*nor); vec4 w=model*vec4(pos,1.0); vW=w.xyz; gl_Position=mvp*vec4(pos,1.0); gl_PointSize=3.5; }',
  'precision mediump float; varying vec3 vN; varying vec3 vW; uniform vec3 color; uniform vec3 cam; uniform vec3 corePos; uniform vec3 coreCol; uniform float coreI; uniform float amb; uniform vec3 fogCol; uniform float emit; uniform float daylight;'+
  'void main(){ vec3 N=normalize(vN); vec3 L1=normalize(vec3(-0.4,0.8,0.5)); float d1=max(dot(N,L1),0.0);'+
  ' vec3 cd=corePos-vW; float dist=length(cd); float d2=max(dot(N,cd/max(dist,0.001)),0.0)/(1.0+dist*dist*0.22);'+
  ' vec3 V=normalize(cam-vW); float edge=pow(1.0-max(dot(N,V),0.0),3.0); float fill=max(dot(N,normalize(vec3(0.7,0.3,-0.5))),0.0); float light=amb+d1*(0.67+daylight*.16)+fill*.18; vec3 col=color*light+color*coreCol*d2*coreI*1.6+vec3(.065,.13,.15)*edge*(.4+daylight); col=mix(col,color*1.35,emit);'+
  ' float fog=clamp((length(cam-vW)-9.0)/9.0,0.0,0.55); col=mix(col,fogCol,fog);'+
  ' gl_FragColor=vec4(col,1.0); }');
 P2=glProgram(
  'attribute vec3 pos; attribute vec2 uv; uniform mat4 mvp; varying vec2 vUv; void main(){ vUv=uv; gl_Position=mvp*vec4(pos,1.0); }',
  'precision mediump float; varying vec2 vUv; uniform sampler2D tex; uniform vec4 tint; void main(){ vec4 c=texture2D(tex,vUv); gl_FragColor=vec4(c.rgb*tint.rgb,c.a*tint.a); }');
 BUF.box=glBuf(geoBox(1,1,1)); BUF.boxN=36;
 BUF.plane=glBuf(geoPlane(1,1)); BUF.planeN=6;
 BUF.planeUV=glBuf(geoPlaneUV(1,1)); BUF.planeUVN=6;
 BUF.disc=glBuf(geoDisc(1,28)); BUF.discN=84;
 BUF.sphere=glBuf(geoSphere(1,14)); BUF.sphereN=geoSphere(1,14).length/6;
 BUF.ico=glBuf(geoIcoLines(1)); BUF.icoN=geoIcoLines(1).length/6;
 BUF.ring=glBuf(geoRing(1,40)); BUF.ringN=80;
 BUF.dyn=gl.createBuffer();
 texSky=glTex(skyCanvas); texMon=glTex(monCanvas); texRack=glTex(rackCanvas);texGlow=glTex(glowCanvas);buildRoomMesh();
 if(bootImgEl){ var mi=new Image(); mi.onload=function(){ texMya=glTex(mi); }; mi.src=bootImgEl.src; }
 if(window.__PL_ART&&__PL_ART.ch4){ var pi=new Image(); pi.onload=function(){ texPoster=glTex(pi); }; pi.src=__PL_ART.ch4; }
 gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 glReady=true; }
function useFallback(){gl=null;glCanvas.style.display='none';canvas2d.style.display='';glVig.style.display='none';glLabels.style.display='none';glToolbar.style.display='none';glHint.style.display='none';$('glRenderMode').textContent='2D FALLBACK';}
glCanvas.addEventListener('webglcontextlost',function(e){e.preventDefault();useFallback();});

var VP=null,CAM=[0,2.3,8.2];
var U1=null,U2=null;
function drawSolid(buf,n,model,color,mode,emit){ gl.useProgram(P1);
 if(!U1){ U1={}; ['pos','nor','mvp','model','color','cam','corePos','coreCol','coreI','amb','fogCol','emit','daylight'].forEach(function(k){ U1[k]=k==='pos'||k==='nor'?gl.getAttribLocation(P1,k):gl.getUniformLocation(P1,k); }); }
 var loc=U1;
 gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,24,0);
 gl.enableVertexAttribArray(loc.nor); gl.vertexAttribPointer(loc.nor,3,gl.FLOAT,false,24,12);
 gl.uniformMatrix4fv(U1.mvp,false,m4mul(VP,model));
 gl.uniformMatrix4fv(U1.model,false,model);
 gl.uniform3fv(U1.color,color);
 gl.uniform3fv(U1.cam,CAM);
 gl.uniform3fv(U1.corePos,CORE_POS);
 gl.uniform3fv(U1.coreCol,CORE_COL);
 gl.uniform1f(U1.coreI,CORE_I);
 gl.uniform1f(U1.amb,AMB);
 gl.uniform3fv(U1.fogCol,FOG); gl.uniform1f(U1.emit,emit||0); gl.uniform1f(U1.daylight,DAYLIGHT);
 gl.drawArrays(mode===undefined?gl.TRIANGLES:mode,0,n); }
function drawTex(tex,model,tint){ if(!tex) return; gl.useProgram(P2);
 if(!U2){ U2={}; ['pos','uv','mvp','tex','tint'].forEach(function(k){ U2[k]=k==='pos'||k==='uv'?gl.getAttribLocation(P2,k):gl.getUniformLocation(P2,k); }); }
 var loc=U2;
 gl.bindBuffer(gl.ARRAY_BUFFER,BUF.planeUV);
 gl.enableVertexAttribArray(loc.pos); gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,20,0);
 gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv,2,gl.FLOAT,false,20,12);
 gl.uniformMatrix4fv(U2.mvp,false,m4mul(VP,model));
 gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.uniform1i(U2.tex,0);
 gl.uniform4fv(U2.tint,tint||[1,1,1,1]);
 gl.drawArrays(gl.TRIANGLES,0,BUF.planeUVN); }
function boxAt(x,y,z,w,h,d,color,rot,emit){ var m=m4trans(x,y,z); if(rot) m=m4mul(m,rot); m=m4mul(m,m4scale(w,h,d));
 drawSolid(BUF.box,BUF.boxN,m,color,undefined,emit); }
function placeLabel(id,x,y,z,text,color){ var el=labelEls[id]; if(!el) return;
 var p=m4apply(VP,[x,y,z]); if(p[3]<=0){ el.style.display='none'; return; }
 var nx=p[0]/p[3],ny=p[1]/p[3];
 if(nx<-1.05||nx>1.05||ny<-1.05||ny>1.05){ el.style.display='none'; return; }
 el.style.display=''; el.style.left=((nx*0.5+0.5)*100)+'%'; el.style.top=((0.5-ny*0.5)*100)+'%';
 if(el.textContent!==text)el.textContent=text;el.style.borderColor=color||'#4ea99c';
 var focused={rack:['rack'],power:['battery','solar','grid'],mya:['core','mya']}[cameraMode];
 if(focused&&focused.indexOf(id)<0)el.style.display='none';
}
var CORE_POS=[.65,2.42,-2.25],CORE_COL=[0.34,0.85,0.77],CORE_I=0.6,AMB=0.34,DAYLIGHT=0,FOG=[0.03,0.09,0.12];
var particles=[]; for(var pj=0;pj<46;pj++) particles.push({a:Math.random()*6.28,r:0.25+Math.random()*0.75,y:Math.random(),v:0.25+Math.random()*0.6});

/* Static workshop geometry is compiled by material: many bolts and slats,
   a few cached vertex buffers. No CPU geometry allocation while orbiting. */
var roomMeshes=[];
function buildRoomMesh(){
 var buckets={};var unit=geoBox(1,1,1);
 function B(x,y,z,w,h,d,c){var k=c.join(',');var a=buckets[k]||(buckets[k]={color:c,data:[]});for(var j=0;j<unit.length;j+=6){a.data.push(unit[j]*w+x,unit[j+1]*h+y,unit[j+2]*d+z,unit[j+3],unit[j+4],unit[j+5]);}}
 var concrete=[.21,.26,.29], dark=[.075,.10,.13], metal=[.24,.30,.34], black=[.035,.055,.07], wood=[.30,.23,.17], frame=[.13,.17,.21],edge=[.38,.46,.48];
 B(0,-.10,-.8,13,.2,9.2,[.16,.19,.21]);
 B(0,2.25,-4.55,13,4.5,.2,concrete);
 B(-6.45,2.25,-.8,.20,4.5,9.2,concrete);B(6.45,2.25,-.8,.20,4.5,9.2,concrete);
 B(0,4.52,-1,13,.15,8.6,dark);
 // Wall trim, beams, panels and ductwork.
 B(1.67,2.68,-4.32,1.66,2.02,.16,frame); B(1.67,2.68,-4.23,1.55,1.9,.025,black);
 B(0,.12,-4.40,12.8,.20,.1,frame); B(0,4.10,-4.32,12.7,.13,.23,metal);
 for(var k=-6;k<=6;k+=2){B(k,2.25,-4.39,.018,4.4,.025,frame);}
 for(var k=-5;k<=5;k+=2){B(k,4.35,-.7,.14,.22,8.1,frame);}
 for(var k=-5;k<=5;k+=2.5){B(k,.006,-.7,.019,.01,8.7,[.085,.11,.13]);}
 for(var k=-4.5;k<=3.7;k+=1.35){B(0,.008,k,12.7,.012,.015,[.085,.11,.13]);}
 // Broad apartment window and sill with thick, believable frame.
 B(-2.45,3.90,-4.33,6.15,.13,.23,metal);B(-2.45,.95,-4.33,6.15,.13,.23,metal);B(-2.45,.88,-4.20,6.32,.12,.58,edge);
 [-5.48,-3.45,-1.43,.58].forEach(function(x){B(x,2.42,-4.31,.095,2.92,.25,frame);});
 // Baseboard heater/radiator.
 B(-2.45,.48,-4.25,4.7,.52,.18,metal);for(var k=0;k<26;k++)B(-4.67+k*.175,.48,-4.13,.084,.47,.075,edge);
 // Conduit on the rear wall leads to power distribution.
 B(2.85,3.97,-4.29,4.3,.07,.10,metal);B(4.94,2.35,-4.28,.07,3.25,.1,metal);
 B(-5.73,2.8,-4.28,.09,3.1,.1,metal);
 B(-5.65,1.45,-4.12,.65,.85,.28,frame);B(-5.65,1.45,-3.967,.51,.68,.03,metal);
 // Desk: walnut top, metal legs, computer and keyboard.
 B(-.68,.91,-1.88,2.85,.12,1.18,wood); B(-.68,.865,-1.88,2.90,.045,1.20,edge);
 [-1.92,.56].forEach(function(x){[-2.33,-1.45].forEach(function(z){B(x,.45,z,.10,.85,.10,frame);});});
 B(-1.25,1.48,-2.13,1.54,.95,.21,frame);B(-1.25,1.48,-2.01,1.43,.85,.025,black);
 B(-1.25,1.02,-2.13,.13,.22,.13,metal);B(-1.25,.991,-2.13,.57,.05,.34,metal);
 B(.27,1.42,-2.13,.97,.90,.19,frame);B(.27,1.42,-2.03,.87,.80,.02,black);
 B(.27,1.02,-2.13,.16,.23,.15,metal);B(.27,.99,-2.13,.39,.045,.30,metal);
 B(-1.19,1.006,-1.42,1.04,.06,.27,black);
 for(var row=0;row<4;row++)for(var col=0;col<14;col++)B(-1.66+col*.072,1.043,-1.51+row*.055,.049,.018,.038,metal);
 B(-.53,1.01,-1.40,.14,.065,.23,metal);B(.41,.53,-1.94,.56,.72,.7,frame);B(.41,.63,-1.57,.43,.47,.025,black);
 // Chair and wheels.
 B(-.9,.46,-.38,.73,.12,.68,frame);B(-.9,.83,-.09,.72,.70,.12,frame);B(-.9,.22,-.38,.075,.32,.075,metal);B(-.9,.1,-.38,.67,.06,.12,metal);B(-.9,.1,-.38,.12,.06,.67,metal);
 // Dedicated Mya node on the desk, not a human billboard.
 B(.43,1.07,-1.48,.48,.21,.42,metal);B(.43,1.07,-1.255,.43,.13,.03,black);
 // Battery rack base, rails and recessed battery covers.
 B(-3.78,.13,-2.26,1.82,.20,1.10,black);
 for(var yy=.44;yy<=1.52;yy+=.52){B(-3.78,yy,-2.26,1.69,.46,1.02,frame);B(-3.78,yy,-1.735,1.55,.39,.03,metal);B(-3.78,yy,-1.71,1.39,.24,.02,black);B(-4.4,yy,-1.69,.11,.23,.035,edge);B(-3.16,yy,-1.69,.11,.23,.035,edge);}
 B(-3.78,1.83,-2.26,1.78,.11,1.08,metal);B(-3.78,1.98,-2.26,1.60,.17,.88,frame);
 // Full-height server rack with 10 hardware bays; side rails, castors, handles.
 B(3.4,.13,-2.50,2.25,.19,1.42,black);B(3.4,3.79,-2.50,2.25,.17,1.42,metal);
 B(3.4,1.96,-3.16,2.2,3.61,.13,frame);B(2.34,1.96,-2.50,.11,3.65,1.4,frame);B(4.46,1.96,-2.50,.11,3.65,1.4,frame);
 [2.47,4.33].forEach(function(x){B(x,1.96,-1.78,.13,3.61,.13,metal);for(var yy=.36;yy<3.66;yy+=.165)B(x,yy,-1.695,.045,.035,.027,black);});
 B(3.4,3.66,-1.74,1.72,.15,.085,black);
 for(var i=0;i<10;i++){var y=.4+i*.32;B(3.4,y,-2.01,1.72,.025,.52,metal);}
 // Utility cable tray and low shelving behind the rack.
 B(5.45,1.9,-3.5,.09,3.6,.1,metal);B(5.94,1.9,-3.5,.09,3.6,.1,metal);
 for(var i=0;i<4;i++)B(5.7,.37+i*.8,-3.5,.7,.08,.7,metal);
 B(5.7,.66,-3.5,.52,.47,.54,wood);B(5.7,1.47,-3.5,.53,.43,.52,frame);
 // Hologram pedestal and a ring that is lit by the pipeline.
 B(.70,.10,-2.95,1.05,.20,.86,frame);B(.70,.31,-2.95,.61,.23,.55,metal);B(.70,.50,-2.95,.85,.15,.74,black);
 roomMeshes=Object.keys(buckets).map(function(k){var o=buckets[k];return {buf:glBuf(o.data),n:o.data.length/6,color:o.color};});
}
function flatTex(tex,x,y,z,w,h,tint,rot){var m=m4mul(m4trans(x,y,z),m4mul(rot||m4trans(0,0,0),m4scale(w,h,1)));drawTex(tex,m,tint);}
function glow(x,y,z,size,color,alpha,rot){gl.depthMask(false);flatTex(texGlow,x,y,z,size,size,[color[0],color[1],color[2],alpha],rot);gl.depthMask(true);}
function ringAt(x,y,z,r,color,rot,emit){drawSolid(BUF.ring,BUF.ringN,m4mul(m4trans(x,y,z),m4mul(rot||m4trans(0,0,0),m4scale(r,r,1))),color,gl.LINES,emit);}
function renderGL(t){
 var s=PL.state,pl=T.ensure(),power=PL.power||{},active=power.active||[];
 var online=!!s.online,rate=Math.max(0,Number(T.stageRate(s))||0),solarKw=power.pv||0;
 var hour=(s.minute%1440)/60,dayF=clamp(Math.sin((hour-6)/12*Math.PI),0,1),weather=($('clock').textContent.split('/').pop()||'CLEAR').trim();
 var ease=reducedMotion?1:.12, preset=cameraPresets[cameraMode];yaw+=(yawTarget-yaw)*ease;orbitPitch+=(pitchTarget-orbitPitch)*ease;zoom+=(zoomTarget-zoom)*ease;
 for(var i=0;i<3;i++)cameraTarget[i]+=(preset.target[i]-cameraTarget[i])*ease;cameraDist+=(preset.dist-cameraDist)*ease;cameraHeight+=(preset.height-cameraHeight)*ease;
 var rect=glWrap.getBoundingClientRect();if(rect.width<10||rect.height<10)return;
 var maxDpr=ecoLike()?.75:quality==='high'?1.65:adaptiveDpr,dpr=Math.min(window.devicePixelRatio||1,maxDpr);
 var W=Math.max(200,Math.round(rect.width*dpr)),H=Math.max(140,Math.round(rect.height*dpr));
 var pxCap=softwareGL?650000:1550000;if(W*H>pxCap){var scale=Math.sqrt(pxCap/(W*H));W=Math.round(W*scale);H=Math.round(H*scale);}
 if(glCanvas.width!==W||glCanvas.height!==H){glCanvas.width=W;glCanvas.height=H;}
 gl.viewport(0,0,W,H);
 // On mobile fit the whole workshop instead of cropping the rack or UPS.
 var fit=cameraMode==='overview'?Math.max(1,1.70/(W/H)):1;
 var camYaw=yaw+(reducedMotion?0:Math.sin(t/6100)*.035),dist=cameraDist*zoom*fit;
 CAM=[cameraTarget[0]+Math.sin(camYaw)*dist,cameraHeight+orbitPitch+(reducedMotion?0:Math.sin(t/7000)*.035),cameraTarget[2]+Math.cos(camYaw)*dist];
 var fwd=cameraTarget.map(function(v,i){return v-CAM[i];}),fl=Math.hypot(fwd[0],fwd[1],fwd[2]);fwd=fwd.map(function(v){return v/fl;});
 var right=[-fwd[2],0,fwd[0]],rl=Math.hypot(right[0],right[2])||1;right=right.map(function(v){return v/rl;});
 var up=[right[1]*fwd[2]-right[2]*fwd[1],right[2]*fwd[0]-right[0]*fwd[2],right[0]*fwd[1]-right[1]*fwd[0]];
 var view=new Float32Array([right[0],up[0],-fwd[0],0,right[1],up[1],-fwd[1],0,right[2],up[2],-fwd[2],0,-right.reduce(function(a,v,i){return a+v*CAM[i]},0),-up.reduce(function(a,v,i){return a+v*CAM[i]},0),fwd.reduce(function(a,v,i){return a+v*CAM[i]},0),1]);
 VP=m4mul(m4persp(.88,W/H,.1,60),view);
 CORE_COL=online?hexRGB(STAGE_COLORS[clamp(pl.stage,0,11)]||'#57d9c5'):[.65,.19,.15];CORE_I=online?clamp(rate/70,.12,1.35):.02;DAYLIGHT=dayF;
 AMB=online?((s.outageUntil>s.minute||!s.grid) ? .24 : .39)+dayF*.25:.20+dayF*.2;FOG=online?[.035+dayF*.04,.075+dayF*.055,.11+dayF*.065]:[.075,.035,.035];
 gl.clearColor(FOG[0],FOG[1],FOG[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(t-lastSkyDraw>(ecoLike()?1200:350)){drawSky(t,dayF,weather);glTexUpdate(texSky,skyCanvas);lastSkyDraw=t;}
 if(t-lastMonDraw>850){drawMonitor(online,s,pl,power,rate);glTexUpdate(texMon,monCanvas);lastMonDraw=t;}
 roomMeshes.forEach(function(m){drawSolid(m.buf,m.n,m4trans(0,0,0),m.color);});
 flatTex(texSky,-2.45,2.42,-4.43,6.02,2.88);
 if(texPoster)flatTex(texPoster,1.67,2.68,-4.21,1.52,1.86,[.82,.87,.9,1]);
 if(!ecoLike()){[[-3.78,-2.26,2.5],[3.4,-2.5,3.1],[-.8,-1.85,3.2],[-.9,-.38,1.5]].forEach(function(v){glow(v[0],.025,v[1],v[2],[0,0,0],.44,m4rotX(-Math.PI/2));});}
 // Window and ceiling light sources: warm work light vs teal status light.
 var isBlackout=s.outageUntil>s.minute||!s.grid, warm=online&&!isBlackout?[1,.79,.48]:[.39,.18,.12],teal=online?[.26,.82,.84]:[.45,.13,.11];
 [-3.15,2.7].forEach(function(x){boxAt(x,4.25,-1.9,2.2,.035,.24,warm,null,.9);if(!ecoLike())glow(x,4.23,-1.88,1.15,warm,.25,m4rotX(Math.PI/2));});
 boxAt(-5.65,1.65,-3.94,.11,.08,.04,s.grid&&!(s.outageUntil>s.minute)?teal:[.85,.3,.15],null,1);
 // Rooftop array proxy hardware near the balcony window.
 var pvTint=solarKw>.03?[.13,.34,.55]:[.075,.16,.28],pvCount=clamp(Math.ceil((s.solar||.8)/.8),1,3);
 for(var i=0;i<pvCount;i++){var px=-5.1+i*.72;boxAt(px,.62,-3.31,.68,.06,1.08,pvTint,m4rotX(.45));boxAt(px,.3,-3.31,.06,.49,.07,[.30,.36,.38]);for(var j=0;j<3;j++)boxAt(px,.65+(j-1)*.12,-3.31+(j-1)*.27,.68,.018,.018,[.37,.44,.50],m4rotX(.45));}
 var chg=clamp(s.battery/s.capacity,0,1),reserveRatio=clamp(PL.reserve/s.capacity,0,1),safe=s.battery>=PL.reserve;
 boxAt(-3.78,1.98,-1.805,1.35,.10,.02,[.035,.055,.06]);boxAt(-4.43+.65*chg,1.98,-1.785,Math.max(.015,1.30*chg),.075,.025,safe?[.27,.91,.58]:[1,.47,.25],null,1);
 boxAt(-4.43+1.3*reserveRatio,1.98,-1.76,.022,.13,.02,[1,.80,.48],null,1);
 for(var i=0;i<3;i++){var yy=.44+i*.52;boxAt(-3.27,yy,-1.66,.07,.06,.025,chg>(i/3)?teal:[.18,.21,.23],null,1);}
 // Two actual screens, a live console and Mya portrait from the existing CETI artwork.
 flatTex(texMon,-1.25,1.48,-1.995,1.40,.81,online?[1,1,1,1]:[.7,.58,.58,1]);
 if(texMya)flatTex(texMya,.27,1.42,-2.015,.84,.77,online?[.90,1,1,1]:[.31,.28,.29,1]);
 boxAt(.38,1.075,-1.229,.055,.055,.025,online?teal:[.9,.25,.2],null,1);
 if(!ecoLike()&&online)glow(.38,1.075,-1.22,.29,teal,.25);
 // All ten bays visibly correspond to devices; no imaginary busy LEDs.
 for(var i=0;i<10;i++){
  var y=.55+i*.32,d=s.devices[i],powered=d&&d.enabled&&online,a=d&&active.some(function(w){return w.id===d.id;});
  if(!d){boxAt(3.4,y,-1.81,1.71,.26,.06,[.065,.085,.1]);continue;}
  flatTex(texRack,3.4,y,-1.71,1.73,.265,powered?[1,1,1,1]:[.58,.58,.58,1]);
  var light=powered?(a?(s.temp>66?[1,.49,.19]:[.30,.97,.60]):[.30,.60,.72]):[.46,.18,.15];
  boxAt(4.04,y,-1.68,.07,.055,.025,light,null,1);
  if(!ecoLike()){boxAt(2.61,y,-1.675,.045,.18,.04,[.50,.56,.57]);boxAt(4.18,y,-1.675,.045,.18,.04,[.50,.56,.57]);}
  var fanCount=d.type==='v100'?2:1;
  for(var k=0;k<fanCount;k++){var fx=3.02+k*.34;drawSolid(BUF.disc,BUF.discN,m4mul(m4trans(fx,y,-1.672),m4scale(.115,.115,1)),[.035,.055,.06]);if(!ecoLike()){ringAt(fx,y,-1.66,.118,[.32,.39,.43],null,.2);var spin=powered&&!reducedMotion?(a?t/85:t/350):0;for(var j=0;j<3;j++){boxAt(fx,y,-1.65,.18,.027,.02,[.48,.57,.59],m4rotZ(spin+j*Math.PI/3));}}}
  if(a&&!ecoLike()&&(Math.floor(t/250+i)%3!==0))glow(4.04,y,-1.65,.22,light,.36);
 }
 var queueCount=Math.min(s.queue.length,6);
 for(var i=0;i<queueCount;i++){var xx=4.87+(i%2)*.44,yy=.22+Math.floor(i/2)*.37;boxAt(xx,yy,-.84,.41,.32,.55,[.31,.25,.16]);boxAt(xx,yy+.16,-.84,.42,.025,.56,[.44,.38,.23]);}
 // Live power flow uses actual source/consumption state (not fabricated work).
 var paths=[];if(solarKw>.01)paths.push({from:[-5.0,.95,-3.2],to:[-3.78,2.04,-2.26],col:[1,.81,.43]});
 if(power.grid>.01)paths.push({from:[-5.65,1.65,-3.9],to:[-3.78,2.04,-2.26],col:[.44,.72,1]});
 if(online)paths.push({from:[-3.78,2.04,-2.26],to:[.43,1.12,-1.48],col:[.32,.91,.74]});
 if(online&&power.compute>.01)paths.push({from:[-3.78,2.04,-2.26],to:[3.4,2.7,-2.45],col:CORE_COL});
 if(!reducedMotion)paths.forEach(function(path){var dots=[];for(var j=0;j<(ecoLike()?4:9);j++){var f=(t/2000+j/9)%1;dots.push(path.from[0]+(path.to[0]-path.from[0])*f,path.from[1]+(path.to[1]-path.from[1])*f+Math.sin(f*Math.PI)*.24,path.from[2]+(path.to[2]-path.from[2])*f,0,1,0);}gl.bindBuffer(gl.ARRAY_BUFFER,BUF.dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dots),gl.DYNAMIC_DRAW);drawSolid(BUF.dyn,dots.length/6,m4trans(0,0,0),path.col,gl.POINTS,1);});
 // Floating core: concentric orbit rings, a bright nucleus and state-driven particle column.
 var burstAge=Date.now()-(window.__plBurst||0),burst=burstAge>=0&&burstAge<2200,anim=reducedMotion?0:t,pulse=1+(reducedMotion?0:Math.sin(anim/550)*.06),size=(burst?1.18:1)*pulse;
 var cy=CORE_POS[1]+Math.sin(anim/900)*.04,cz=CORE_POS[2],cx=CORE_POS[0];
 var coreRotation=m4mul(m4rotY(anim/1200),m4rotX(anim/1750));
 boxAt(.70,.59,-2.95,.68,.035,.56,online?CORE_COL:[.35,.15,.12],null,.8);
 if(online){var cm=m4mul(m4trans(cx,cy,cz),m4mul(coreRotation,m4scale(.40*size,.40*size,.40*size)));drawSolid(BUF.ico,BUF.icoN,cm,CORE_COL,gl.LINES,1);
  drawSolid(BUF.sphere,BUF.sphereN,m4mul(m4trans(cx,cy,cz),m4scale(.105,.105,.105)),[.67*CORE_COL[0]+.3,.67*CORE_COL[1]+.3,.67*CORE_COL[2]+.3],undefined,1);
  ringAt(cx,cy,cz,.56*size,CORE_COL,m4rotX(.85+anim/1600),1);ringAt(cx,cy,cz,.72*size,CORE_COL,m4mul(m4rotY(anim/1300),m4rotX(-.42)),.7);
  ringAt(.70,.63,-2.95,.43,CORE_COL,m4rotX(-Math.PI/2),1);
  if(!ecoLike()){glow(cx,cy,cz,.97*size,CORE_COL,.23+CORE_I*.09,m4rotY(camYaw));glow(.70,.68,-2.95,.85,CORE_COL,.25,m4rotX(-Math.PI/2));}
  if(!reducedMotion&&rate>0){var pts=[];particles.slice(0,ecoLike()?16:46).forEach(function(p){var f=(p.y+anim*.00016*p.v*(.6+CORE_I))%1,a=p.a+anim/1800,rr=p.r*(burst?1.5:1)*(.4+.5*f);pts.push(cx+Math.cos(a)*rr,.86+f*1.6,cz+Math.sin(a)*rr*.6,0,1,0);});gl.bindBuffer(gl.ARRAY_BUFFER,BUF.dyn);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.DYNAMIC_DRAW);drawSolid(BUF.dyn,pts.length/6,m4trans(0,0,0),CORE_COL,gl.POINTS,1);}
 }
 placeLabel('rack',3.4,3.96,-1.71,'RACK · '+s.devices.length+' DEVICES');
 placeLabel('battery',-3.78,2.28,-1.72,'UPS · '+Math.round(chg*100)+'%',safe?'#57d9c5':'#ff9e7a');
 placeLabel('solar',-5.0,1.22,-3.16,'PV · '+Math.round(solarKw*1000)+' W','#ffd479');
 placeLabel('core',cx,cy+.87,cz,pl.stage<12?'CORE · '+(pl.stage+1)+'/12':'CORE · PUBLISH','#ffd479');
 placeLabel('mya',.28,1.99,-1.72,online?'MYA · ONLINE':'MYA · OFFLINE',online?'#57d9c5':'#ff8a8a');
 placeLabel('grid',-5.66,2.10,-3.94,'UTILITY');
 glOff.style.display=online?'none':'';
}
var glFrame=0;
window.__pl3d=function(t){
 var bEl=null; try{bEl=$('boot');}catch(e){}
 if(bEl&&!bEl.classList.contains('hide'))return; /* never render behind the boot overlay */
 if(document.hidden||!glWrap.getClientRects().length)return;
 var aiSt=window.__PL_AI__?__PL_AI__.status():'off',aiBusy=window.__PL_AI__&&__PL_AI__.busy&&__PL_AI__.busy();
 var interval=aiSt==='loading'?240:aiBusy?130:ecoLike()?100:reducedMotion?160:quality==='high'||dragging?16:33;
 if(t-lastRender<interval)return;lastRender=t;glFrame++;
 var s=PL.state,pl=T.ensure(),power=PL.power||{};
 updateSceneHud(s,pl,power);
 if(gl){try{glInit();if(glReady){renderGL(t);
   var dt=lastFrameT?Math.min(250,t-lastFrameT):16;lastFrameT=t;frameEMA=frameEMA*.8+dt*.2;
   if(quality==='auto'&&aiSt!=='loading'&&!aiBusy){if(frameEMA>55){slowFrames++;fastFrames=0;}else if(frameEMA<24){fastFrames++;slowFrames=0;}else slowFrames=fastFrames=0;
    if(slowFrames>=8){adaptiveDpr=Math.max(.6,adaptiveDpr-.15);slowFrames=0;}if(fastFrames>=240){adaptiveDpr=Math.min(1.5,adaptiveDpr+.08);fastFrames=0;}}
   $('glRenderMode').textContent='WEBGL · '+quality.toUpperCase()+(softwareGL?' · SOFTWARE GL':'');return;}}catch(e){console.warn('PowerLab WebGL switched to fallback:',e.message);useFallback();}}
 if(window.__pl3d2d)__pl3d2d(t);
};
window.__plLabView={camera:function(){return cameraMode;},quality:function(){return quality;},frame:function(){return glFrame;},meshCount:function(){return roomMeshes.length;},live:function(){return !!gl&&glReady;},reset:function(){setCamera('overview');}};

/* ---------- 3D lab scene: 2D fallback ---------- */
var canvas=$('world'); if(!canvas) return;
var g=canvas.getContext('2d'); var W=canvas.width,H=canvas.height;
/* fallback uses the same yaw state */
canvas.addEventListener('pointerdown',function(e){dragging=true;dragX=e.clientX;});
window.addEventListener('pointerup',function(){dragging=false;});
canvas.addEventListener('pointermove',function(e){ if(!dragging) return;
 yawTarget=clamp(yawTarget+(e.clientX-dragX)*0.003,-0.55,0.55); dragX=e.clientX; });
var myaImg=new Image(); if(bootImg) myaImg.src=bootImg.src;
window.__plPosterImg=new Image(); if(window.__PL_ART&&__PL_ART.ch4) __plPosterImg.src=__PL_ART.ch4;
var snow=[]; for(var i=0;i<90;i++) snow.push({x:Math.random(),y:Math.random(),s:0.5+Math.random()*1.4,v:0.2+Math.random()*0.6});
var tokens=[]; for(var j=0;j<40;j++) tokens.push({a:Math.random()*6.28,r:0.4+Math.random()*0.8,y:Math.random(),v:0.3+Math.random()*0.7});
function proj(x,y,z){ var cy=Math.cos(yaw),sy=Math.sin(yaw);
 var X=x*cy-z*sy, Z=x*sy+z*cy+9.2, Y=y-1.7;
 var f=600/Z; return [W/2+X*f, H*0.58-Y*f, Z, f]; }
function face(pts,fill,stroke){ g.beginPath(); pts.forEach(function(p,i){ i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]); });
 g.closePath(); g.fillStyle=fill; g.fill(); if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();} }
var faces=[];
function box(x,y,z,w,h,d,cTop,cLeft,cRight,stroke){ var x2=x+w,y2=y+h,z2=z+d;
 var A=proj(x,y,z),B=proj(x2,y,z),C=proj(x2,y2,z),D=proj(x,y2,z),E=proj(x,y,z2),F=proj(x2,y,z2),G=proj(x2,y2,z2),Hh=proj(x,y2,z2);
 faces.push({z:(A[2]+G[2])/2,pts:[D,C,G,Hh],fill:cTop,stroke:stroke});
 faces.push({z:(A[2]+B[2])/2,pts:[A,B,C,D],fill:cLeft,stroke:stroke});
 faces.push({z:(B[2]+G[2])/2,pts:[B,F,G,C],fill:cRight,stroke:stroke}); }
function label(x,y,z,text,color){ var p=proj(x,y,z); g.font='600 11px ui-monospace,monospace';
 var w=g.measureText(text).width+10; g.fillStyle='rgba(4,18,22,.78)'; g.fillRect(p[0]-w/2,p[1]-9,w,16);
 g.strokeStyle=color||'#4ea99c'; g.strokeRect(p[0]-w/2,p[1]-9,w,16);
 g.fillStyle='#dff7ef'; g.textAlign='center'; g.fillText(text,p[0],p[1]+3); g.textAlign='left'; }
var STAGE_COLORS=['#57d9c5','#57d9c5','#7fd069','#7fd069','#7fd069','#9be15d','#b388ff','#b388ff','#ffd479','#ff9e7a','#8fd0ff','#ffe27a'];
window.__pl3d2d=function(t){ var s=PL.state,pl=T.ensure(); yaw+=(yawTarget-yaw)*0.08;
 var hour=(s.minute%1440)/60, day=clamp(Math.sin((hour-6)/12*Math.PI),0,1);
 var online=s.online, rate=T.stageRate(s), solarKw=(PL.power&&PL.power.pv)||0;
 g.clearRect(0,0,W,H);
 /* sky */
 var sky=g.createLinearGradient(0,0,0,H);
 if(online){ sky.addColorStop(0,day>0.4?'#123a4a':'#060d1e'); sky.addColorStop(1,day>0.4?'#1d5a63':'#0a1a26'); }
 else { sky.addColorStop(0,'#0a0505'); sky.addColorStop(1,'#140a0a'); }
 g.fillStyle=sky; g.fillRect(0,0,W,H);
 faces=[];
 /* floor + back wall */
 box(-6.5,-0.12,-4.2,13,0.12,8,'#16404f','#0d2733','#12333f','#2a6a7a');
 box(-6.5,0,-4.35,13,4.4,0.15,'#173d4c','#102e3a','#14333f','#2a6a7a');
 /* window glow quad (drawn in face pass via box frame) */
 box(-3.6,1.15,-4.28,4.1,2.3,0.06, online?(day>0.4?'#7fc7d9':'#10263f'):'#1a0d0d','#0d2733','#0d2733','#4ea99c');
 faces.sort(function(a,b){return b.z-a.z}); faces.forEach(function(f){face(f.pts,f.fill,f.stroke)}); faces=[];
 /* skyline + CN tower in window */
 var wA=proj(-3.5,1.2,-4.2),wB=proj(0.4,3.4,-4.2);
 g.save(); g.beginPath(); g.rect(wA[0],wB[1],wB[0]-wA[0],wA[1]-wB[1]); g.clip();
 var wsk=g.createLinearGradient(0,wB[1],0,wA[1]);
 if(online&&day>0.4){wsk.addColorStop(0,'#3d7f9e');wsk.addColorStop(1,'#9fd3d9');}
 else if(online){wsk.addColorStop(0,'#0a1e3d');wsk.addColorStop(1,'#1d3a5c');}
 else {wsk.addColorStop(0,'#140808');wsk.addColorStop(1,'#241010');}
 g.fillStyle=wsk; g.fillRect(wA[0],wB[1],wB[0]-wA[0],wA[1]-wB[1]);
 if(online&&day<=0.4){ g.fillStyle='rgba(255,255,255,.85)';
  for(var si=0;si<26;si++){ var sx=wA[0]+((si*67)%100)/100*(wB[0]-wA[0]), sy=wB[1]+((si*41)%60)/100*(wA[1]-wB[1]);
   g.fillRect(sx,sy,1.6,1.6); }
  g.beginPath(); g.arc(wA[0]+(wB[0]-wA[0])*0.2,wB[1]+22,9,0,6.29); g.fillStyle='#e8f4ff'; g.fill(); }
 g.fillStyle=online?(day>0.4?'#0e2c3a':'#050b16'):'#0d0505';
 var bw=(wB[0]-wA[0])/9;
 for(var bi=0;bi<9;bi++){ var bh=(wA[1]-wB[1])*(0.25+((bi*37)%40)/100);
  g.fillRect(wA[0]+bi*bw,wA[1]-bh,bw-2,bh);
  g.fillStyle=online?'rgba(255,212,121,.85)':'rgba(120,40,40,.5)';
  for(var wy=0;wy<3;wy++) if((bi+wy)%2) g.fillRect(wA[0]+bi*bw+3,wA[1]-bh+5+wy*9,3,3);
  g.fillStyle=online?(day>0.4?'#0e2c3a':'#050b16'):'#0d0505'; }
 var tx=wA[0]+(wB[0]-wA[0])*0.78; g.fillRect(tx-2,wB[1]+6,4,wA[1]-wB[1]-6);
 g.beginPath(); g.ellipse(tx,wB[1]+16,7,4,0,0,6.29); g.fill();
 g.fillStyle='rgba(255,80,80,'+(0.4+0.6*Math.abs(Math.sin(t/600)))+')'; g.fillRect(tx-1,wB[1]+2,2,2);
 /* snow */
 g.fillStyle='rgba(255,255,255,.8)';
 snow.forEach(function(f){ f.y+=f.v*0.004; f.x+=Math.sin(t/900+f.s)*0.0004; if(f.y>1){f.y=0;f.x=Math.random();}
  g.fillRect(wA[0]+f.x*(wB[0]-wA[0]),wB[1]+f.y*(wA[1]-wB[1]),f.s,f.s); });
 g.restore();
 /* solar panel outside */
 box(-5.6,0.5,-3.4,1.7,0.08,1.1, solarKw>0.1?'#2a6f8f':'#17384a','#0d2733','#12303d','#4ea99c');
 /* battery bank */
 box(-5.2,0,-2.4,1.5,1.1,0.9,'#1d4a5c','#12333f','#173d4c','#57d9c5');
 box(-5.2,1.15,-2.4,1.5,0.9,0.9,'#1d4a5c','#12333f','#173d4c','#57d9c5');
 /* desk + monitor */
 box(-1.4,0.75,-1.2,2.2,0.08,0.9,'#2a5a68','#173d4c','#1d4a5c','#57d9c5');
 box(-1.3,0,-1.1,0.08,0.75,0.7,'#102b36','#0c222b','#102b36');
 box(0.6,0,-1.1,0.08,0.75,0.7,'#102b36','#0c222b','#102b36');
 box(-0.9,0.83,-1.15,1.1,0.65,0.06, online?'#57d9c5':'#241212','#0c222b','#0c222b','#4ea99c');
 /* rack */
 box(3.1,0,-2.6,1.7,3.1,1.0,'#1d4a5c','#12333f','#173d4c','#57d9c5');
 var uy=0.25;
 s.devices.forEach(function(d){ var uh=d.type==='v100'?0.55:(d.type==='npu'?0.28:0.4);
  box(3.25,uy,-1.72,1.4,uh,0.1, d.enabled?'#1d4a55':'#1a2429','#0c222b','#0c222b','#57d9c5');
  uy+=uh+0.14; });
 /* contract crates */
 for(var ci=0;ci<Math.min(s.queue.length,4);ci++) box(2.2,ci*0.42,-0.9,0.55,0.4,0.55,'#4a3a1a','#2e2410','#3a2d14','#8a6d2f');
 faces.sort(function(a,b){return b.z-a.z}); faces.forEach(function(f){face(f.pts,f.fill,f.stroke)}); faces=[];
 /* floor grid, rug, wall poster */
 g.strokeStyle='rgba(87,217,197,.16)'; g.lineWidth=1;
 for(var gx=-6;gx<=6;gx+=1.5){ var g1=proj(gx,0.01,-4),g2=proj(gx,0.01,3); g.beginPath(); g.moveTo(g1[0],g1[1]); g.lineTo(g2[0],g2[1]); g.stroke(); }
 for(var gz=-4;gz<=3;gz+=1.4){ var h1=proj(-6.4,0.01,gz),h2=proj(6.4,0.01,gz); g.beginPath(); g.moveTo(h1[0],h1[1]); g.lineTo(h2[0],h2[1]); g.stroke(); }
 var rp=proj(0.2,0.02,0.9); g.fillStyle='rgba(87,217,197,.10)'; g.beginPath(); g.ellipse(rp[0],rp[1],120,26,0,0,6.29); g.fill();
 var poster=window.__plPosterImg;
 if(poster&&poster.complete&&poster.naturalWidth){ var pp1=proj(1.2,3.6,-4.2),pp2=proj(2.9,1.7,-4.2);
  g.drawImage(poster,pp1[0],pp1[1],pp2[0]-pp1[0],pp2[1]-pp1[1]);
  g.strokeStyle='#57d9c5'; g.strokeRect(pp1[0],pp1[1],pp2[0]-pp1[0],pp2[1]-pp1[1]); }
 /* device LEDs + fans */
 uy=0.25; s.devices.forEach(function(d,di){ var uh=d.type==='v100'?0.55:(d.type==='npu'?0.28:0.4);
  var p=proj(4.45,uy+uh/2,-1.6);
  g.fillStyle=d.enabled&&online?(((t/300+di)%2<1)?'#7fd069':'#57d9c5'):'#5a2a2a';
  g.beginPath(); g.arc(p[0],p[1],3,0,6.29); g.fill();
  if(d.type==='v100'&&d.enabled&&online){ var fp=proj(3.7,uy+uh/2,-1.6);
   g.strokeStyle='rgba(159,240,220,.7)'; g.beginPath(); g.arc(fp[0],fp[1],7,0,6.29); g.stroke();
   for(var bl=0;bl<3;bl++){ var a=t/60+bl*2.09; g.beginPath(); g.moveTo(fp[0],fp[1]); g.lineTo(fp[0]+Math.cos(a)*6,fp[1]+Math.sin(a)*6); g.stroke(); } }
  uy+=uh+0.14; });
 /* battery charge bar */
 var bp=proj(-4.45,1.35,-1.45); g.fillStyle='#081a22'; g.fillRect(bp[0]-26,bp[1]-5,52,9);
 g.fillStyle=s.battery/s.capacity>0.3?'#7fd069':'#ff9e7a'; g.fillRect(bp[0]-25,bp[1]-4,50*clamp(s.battery/s.capacity,0,1),7);
 /* energy flow dashes solar->battery->rack */
 if(online&&solarKw>0.05){ g.strokeStyle='rgba(255,212,121,.8)'; g.setLineDash([5,5]); g.lineDashOffset=-t/40;
  var p1=proj(-4.7,0.7,-3),p2=proj(-4.45,1,-1.6),p3=proj(3.9,1.6,-1.7);
  g.beginPath(); g.moveTo(p1[0],p1[1]); g.lineTo(p2[0],p2[1]); g.lineTo(p3[0],p3[1]); g.stroke(); g.setLineDash([]); }
 /* training core hologram */
 var core=proj(0.9,2.5,-1.1), glow=online?clamp(rate/90,0.08,1):0.03;
 var cc=STAGE_COLORS[clamp(pl.stage,0,11)]||'#57d9c5';
 var pulse=1+Math.sin(t/500)*0.06;
 g.save(); g.translate(core[0],core[1]);
 var rad=g.createRadialGradient(0,0,2,0,0,70*pulse);
 rad.addColorStop(0,cc); rad.addColorStop(1,'rgba(0,0,0,0)');
 g.globalAlpha=0.25+glow*0.5; g.fillStyle=rad; g.beginPath(); g.arc(0,0,70*pulse,0,6.29); g.fill(); g.globalAlpha=1;
 g.strokeStyle=cc; g.lineWidth=2;
 for(var ring=0;ring<2;ring++){ g.beginPath();
  for(var hp=0;hp<=6;hp++){ var a=t/(900+ring*500)+hp*Math.PI/3, rr=(26+ring*12)*pulse;
   var hx=Math.cos(a)*rr,hy=Math.sin(a)*rr*0.62; hp?g.lineTo(hx,hy):g.moveTo(hx,hy); }
  g.stroke(); }
 g.fillStyle=cc; g.beginPath(); g.arc(0,0,4+glow*3,0,6.29); g.fill();
 tokens.forEach(function(tk){ tk.y+=tk.v*0.006*(0.3+glow); if(tk.y>1) tk.y=0;
  var a2=tk.a+t/1400, rr2=tk.r*44;
  g.globalAlpha=(1-tk.y)*glow; g.fillRect(Math.cos(a2)*rr2,-tk.y*70,2.4,2.4); });
 g.globalAlpha=1; g.restore();
 /* Mya billboard */
 var mp=proj(-2.1,0,-0.5), mh=150*(mp[3]/60), bob=Math.sin(t/800)*2;
 if(myaImg.complete&&myaImg.naturalWidth){ g.save();
  g.shadowColor=online?'rgba(87,217,197,.55)':'rgba(255,80,80,.4)'; g.shadowBlur=18;
  var mw=mh*0.62; g.beginPath();
  if(g.roundRect) g.roundRect(mp[0]-mw/2,mp[1]-mh+bob,mw,mh,10); else g.rect(mp[0]-mw/2,mp[1]-mh+bob,mw,mh);
  g.clip(); g.globalAlpha=online?1:0.45; g.drawImage(myaImg,mp[0]-mw/2,mp[1]-mh+bob,mw,mh); g.restore();
  g.strokeStyle=online?'#57d9c5':'#7a3a3a'; g.strokeRect(mp[0]-mw/2,mp[1]-mh+bob,mw,mh); }
 /* cat */
 var cp=proj(1.9,0.02,0.7);
 g.fillStyle='#0e2833'; g.beginPath(); g.ellipse(cp[0],cp[1],20,7,0,0,6.29); g.fill();
 g.beginPath(); g.arc(cp[0]+15,cp[1]-4,6,0,6.29); g.fill();
 g.beginPath(); g.moveTo(cp[0]+11,cp[1]-9); g.lineTo(cp[0]+13,cp[1]-14); g.lineTo(cp[0]+15,cp[1]-9); g.fill();
 g.fillStyle='#57d9c5'; g.font='10px ui-monospace,monospace'; g.fillText('z z',cp[0]+22,cp[1]-12+Math.sin(t/700)*1.5);
 /* labels */
 label(3.95,3.35,-2.1,'RACK · '+s.devices.length+' DEVICES');
 label(-4.45,2.3,-2,'BATTERY '+Math.round(s.battery/s.capacity*100)+'%');
 label(-4.7,1.5,-3,'SOLAR '+solarKw.toFixed(1)+' kW','#ffd479');
 label(0.9,3.3,-1.1, pl.stage<12?('CORE · '+T.STAGES[pl.stage].name.toUpperCase()):'CORE · PUBLISH','#ffd479');
 label(-2.1,2.75,-0.5, online?'MYA · ONLINE':'MYA · OFFLINE', online?'#57d9c5':'#ff8a8a');
 if(!online){ g.fillStyle='rgba(60,8,8,.28)'; g.fillRect(0,0,W,H);
  g.fillStyle='#ff8a8a'; g.font='700 15px ui-monospace,monospace'; g.textAlign='center';
  g.fillText('⚠ MYA OFFLINE — RESTORE POWER',W/2,26); g.textAlign='left'; }
 /* drag hint */
 g.fillStyle='rgba(190,230,220,.5)'; g.font='10px ui-monospace,monospace';
 g.fillText('drag to orbit · tap devices to inspect',10,H-10);
};
document.querySelectorAll('[data-diff]').forEach(function(b){ b.onclick=function(){
 document.querySelectorAll('[data-diff]').forEach(function(x){x.classList.toggle('on',x===b)});
 try{localStorage.setItem('ceti-powerlab-difficulty',b.dataset.diff)}catch(e){} }; });
var curDiff='casual'; try{curDiff=localStorage.getItem('ceti-powerlab-difficulty')||'casual'}catch(e){}
document.querySelectorAll('[data-diff]').forEach(function(x){x.classList.toggle('on',x.dataset.diff===curDiff)});
var mb=$('musicBtn'); if(mb) mb.onclick=function(){ var on=window.__plMusicToggle&&__plMusicToggle(); mb.textContent='Ambient music: '+(on?'on':'off'); };
window.__PL_UI__={showTab:showTab,renderStory:renderStory,renderObjective:renderObjective};
})();
