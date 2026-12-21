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

/* ---------- 3D lab scene: WebGL (v1.3) ---------- */
var canvas2d=$('world'); if(!canvas2d) return;
var glWrap=document.createElement('div'); glWrap.className='gl-wrap';
canvas2d.parentNode.insertBefore(glWrap,canvas2d); glWrap.append(canvas2d);
var glCanvas=document.createElement('canvas'); glCanvas.id='worldGL'; glWrap.append(glCanvas);
var glLabels=document.createElement('div'); glLabels.id='glLabels'; glWrap.append(glLabels);
var glVig=document.createElement('div'); glVig.className='gl-vignette'; glWrap.append(glVig);
var glOff=document.createElement('div'); glOff.className='gl-offline'; glOff.textContent='⚠ MYA OFFLINE — RESTORE POWER'; glOff.style.display='none'; glWrap.append(glOff);
var yaw=0.1,yawTarget=0.1,dragging=false,dragX=0;
glCanvas.addEventListener('pointerdown',function(e){dragging=true;dragX=e.clientX;});
window.addEventListener('pointerup',function(){dragging=false;});
glCanvas.addEventListener('pointermove',function(e){ if(!dragging) return;
 yawTarget=clamp(yawTarget+(e.clientX-dragX)*0.003,-0.55,0.55); dragX=e.clientX; });
canvas2d.addEventListener('pointerdown',function(e){dragging=true;dragX=e.clientX;});
canvas2d.addEventListener('pointermove',function(e){ if(!dragging) return;
 yawTarget=clamp(yawTarget+(e.clientX-dragX)*0.003,-0.55,0.55); dragX=e.clientX; });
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
if(!gl){ glCanvas.style.display='none'; glVig.style.display='none'; }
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
var skyCanvas=document.createElement('canvas'); skyCanvas.width=512; skyCanvas.height=320;
var monCanvas=document.createElement('canvas'); monCanvas.width=256; monCanvas.height=160;
var snowPts=[]; for(var si=0;si<110;si++) snowPts.push({x:Math.random()*512,y:Math.random()*320,s:0.6+Math.random()*1.8,v:0.4+Math.random()*1.2});
function drawSky(t,dayF,online){ var c=skyCanvas.getContext('2d');
 var gr=c.createLinearGradient(0,0,0,320);
 if(!online){ gr.addColorStop(0,'#160808'); gr.addColorStop(1,'#2a1010'); }
 else if(dayF>0.4){ gr.addColorStop(0,'#3d7f9e'); gr.addColorStop(1,'#a8d8dc'); }
 else { gr.addColorStop(0,'#081a36'); gr.addColorStop(1,'#1d3a5c'); }
 c.fillStyle=gr; c.fillRect(0,0,512,320);
 if(online&&dayF<=0.4){ c.fillStyle='rgba(255,255,255,.9)';
  for(var i=0;i<40;i++){ c.fillRect((i*67)%512,(i*41)%170,1.8,1.8); }
  c.beginPath(); c.arc(105,48,14,0,6.29); c.fillStyle='#e8f4ff'; c.fill();
  c.beginPath(); c.arc(112,44,12,0,6.29); c.fillStyle='#0a1e3d'; c.fill(); }
 if(online&&dayF>0.4){ c.beginPath(); c.arc(430,55,20,0,6.29); c.fillStyle='#ffe9a8'; c.fill();
  c.beginPath(); c.arc(430,55,30,0,6.29); c.fillStyle='rgba(255,233,168,.25)'; c.fill(); }
 c.fillStyle=online?(dayF>0.4?'#0e2c3a':'#040a16'):'#0d0505';
 var bw=512/11;
 for(var b=0;b<11;b++){ var bh=60+((b*37)%70); c.fillRect(b*bw,320-bh,bw-3,bh);
  c.fillStyle=online?'rgba(255,212,121,.9)':'rgba(140,50,50,.5)';
  for(var wy=0;wy<4;wy++) if((b+wy)%2) c.fillRect(b*bw+5,320-bh+8+wy*13,4,4);
  c.fillStyle=online?(dayF>0.4?'#0e2c3a':'#040a16'):'#0d0505'; }
 var tx=400; c.fillRect(tx-3,60,6,260);
 c.beginPath(); c.ellipse(tx,96,11,6,0,0,6.29); c.fill();
 c.fillStyle='rgba(255,80,80,'+(0.35+0.65*Math.abs(Math.sin(t/600)))+')'; c.fillRect(tx-2,54,4,4);
 c.fillStyle='rgba(255,255,255,.85)';
 snowPts.forEach(function(f){ f.y+=f.v; f.x+=Math.sin(t/900+f.s)*0.3; if(f.y>320){f.y=0;f.x=Math.random()*512;} c.fillRect(f.x,f.y,f.s,f.s); }); }
var monScroll=0;
function drawMonitor(t,online,loss,stageName){ var c=monCanvas.getContext('2d');
 c.fillStyle=online?'#06222b':'#160a0a'; c.fillRect(0,0,256,160);
 c.font='10px monospace'; monScroll=(monScroll+1)%14;
 var lines=['$ ceti train --stage '+stageName,'loss '+loss.toFixed(3)+'  lr 2e-4','ckpt sealed · regula_core OK','tokens/s 41,208 · ctx 8192','eval: deterministic · no judge','reserve guard: ARMED','queue: skills offline-ready','shard 0417 ✓ dedupe ✓ license ✓'];
 for(var i=0;i<9;i++){ c.fillStyle=online?(i%3?'#7fe8d4':'#ffd479'):'#7a4a4a';
  c.fillText(lines[(i+Math.floor(t/1400))%lines.length],8,18+i*14-(monScroll%14)+14); }
 c.strokeStyle=online?'#57d9c5':'#5a2a2a'; c.beginPath();
 for(var x=0;x<120;x++){ var y=140-Math.exp(-x/38)*46-Math.sin(x/6+t/300)*3; x?c.lineTo(126+x,y):c.moveTo(126+x,y); } c.stroke();
 c.fillStyle=online?'#dff7ef':'#8a5a5a'; c.fillText('LOSS',126,104); }

var texSky=null,texMon=null,texMya=null,texPoster=null,lastSkyDraw=0,lastMonDraw=0;
var labelEls={};
function makeLabel(id){ var d=document.createElement('div'); d.className='gl-label'; glLabels.append(d); labelEls[id]=d; return d; }
['rack','battery','solar','core','mya','cat'].forEach(makeLabel);

function glInit(){ if(glReady||!gl) return;
 P1=glProgram(
  'attribute vec3 pos; attribute vec3 nor; uniform mat4 mvp; uniform mat4 model; varying vec3 vN; varying vec3 vW;'+
  'void main(){ vN=normalize(mat3(model)*nor); vec4 w=model*vec4(pos,1.0); vW=w.xyz; gl_Position=mvp*vec4(pos,1.0); gl_PointSize=3.5; }',
  'precision mediump float; varying vec3 vN; varying vec3 vW; uniform vec3 color; uniform vec3 cam; uniform vec3 corePos; uniform vec3 coreCol; uniform float coreI; uniform float amb; uniform vec3 fogCol;'+
  'void main(){ vec3 N=normalize(vN); vec3 L1=normalize(vec3(-0.4,0.8,0.5)); float d1=max(dot(N,L1),0.0);'+
  ' vec3 cd=corePos-vW; float dist=length(cd); float d2=max(dot(N,cd/max(dist,0.001)),0.0)/(1.0+dist*dist*0.22);'+
  ' vec3 col=color*(amb+d1*0.75)+color*coreCol*d2*coreI;'+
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
 texSky=glTex(skyCanvas); texMon=glTex(monCanvas);
 if(bootImgEl){ var mi=new Image(); mi.onload=function(){ texMya=glTex(mi); }; mi.src=bootImgEl.src; }
 if(window.__PL_ART&&__PL_ART.ch4){ var pi=new Image(); pi.onload=function(){ texPoster=glTex(pi); }; pi.src=__PL_ART.ch4; }
 gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 glReady=true; }

var VP=null,CAM=[0,2.3,8.2];
var U1=null,U2=null;
function drawSolid(buf,n,model,color,mode){ gl.useProgram(P1);
 if(!U1){ U1={}; ['pos','nor','mvp','model','color','cam','corePos','coreCol','coreI','amb','fogCol'].forEach(function(k){ U1[k]=k==='pos'||k==='nor'?gl.getAttribLocation(P1,k):gl.getUniformLocation(P1,k); }); }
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
 gl.uniform3fv(U1.fogCol,FOG);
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
function boxAt(x,y,z,w,h,d,color,rot){ var m=m4trans(x,y,z); if(rot) m=m4mul(m,rot); m=m4mul(m,m4scale(w,h,d));
 drawSolid(BUF.box,BUF.boxN,m,color); }
function placeLabel(id,x,y,z,text,color){ var el=labelEls[id]; if(!el) return;
 var p=m4apply(VP,[x,y,z]); if(p[3]<=0){ el.style.display='none'; return; }
 var nx=p[0]/p[3],ny=p[1]/p[3];
 if(nx<-1.05||nx>1.05||ny<-1.05||ny>1.05){ el.style.display='none'; return; }
 el.style.display=''; el.style.left=((nx*0.5+0.5)*100)+'%'; el.style.top=((0.5-ny*0.5)*100)+'%';
 el.textContent=text; el.style.borderColor=color||'#4ea99c'; }
var CORE_POS=[1.1,2.35,-1.2],CORE_COL=[0.34,0.85,0.77],CORE_I=0.6,AMB=0.34,FOG=[0.03,0.09,0.12];
var particles=[]; for(var pj=0;pj<46;pj++) particles.push({a:Math.random()*6.28,r:0.25+Math.random()*0.75,y:Math.random(),v:0.25+Math.random()*0.6});

function renderGL(t){ var s=PL.state,pl=T.ensure();
 yaw+=(yawTarget-yaw)*0.08;
 var hour=(s.minute%1440)/60, dayF=clamp(Math.sin((hour-6)/12*Math.PI),0,1);
 var online=s.online, rate=T.stageRate(s), solarKw=(PL.power&&PL.power.pv)||0;
 var rect=glWrap.getBoundingClientRect(); var dpr=Math.min(window.devicePixelRatio||1,1.5);
 var W=Math.max(320,Math.round(rect.width*dpr)), H=Math.max(200,Math.round(rect.width*0.52*dpr));
 if(glCanvas.width!==W||glCanvas.height!==H){ glCanvas.width=W; glCanvas.height=H; }
 gl.viewport(0,0,W,H);
 var sway=Math.sin(t/4200)*0.05, camYaw=yaw+sway;
 CAM=[Math.sin(camYaw)*7.3,2.15+Math.sin(t/5200)*0.12,Math.cos(camYaw)*7.3];
 var view=m4mul(m4rotX(0.10),m4mul(m4rotY(-camYaw),m4trans(-CAM[0],-CAM[1],-CAM[2])));
 /* lookAt via manual: build view from camera orbit around target */
 var tgt=[0,1.5,-1.2];
 var fwd=[tgt[0]-CAM[0],tgt[1]-CAM[1],tgt[2]-CAM[2]]; var fl=Math.sqrt(fwd[0]*fwd[0]+fwd[1]*fwd[1]+fwd[2]*fwd[2]); fwd=fwd.map(function(v){return v/fl});
 var right=[fwd[2]*0-fwd[1]*0+ (0*fwd[2]-1*0),0,0];
 right=[fwd[1]*0-fwd[2]*1, fwd[2]*0-fwd[0]*0, fwd[0]*1-fwd[1]*0];
 var rl=Math.sqrt(right[0]*right[0]+right[1]*right[1]+right[2]*right[2])||1; right=right.map(function(v){return v/rl});
 var up=[right[1]*fwd[2]-right[2]*fwd[1], right[2]*fwd[0]-right[0]*fwd[2], right[0]*fwd[1]-right[1]*fwd[0]];
 view=new Float32Array([right[0],up[0],-fwd[0],0, right[1],up[1],-fwd[1],0, right[2],up[2],-fwd[2],0,
  -(right[0]*CAM[0]+right[1]*CAM[1]+right[2]*CAM[2]), -(up[0]*CAM[0]+up[1]*CAM[1]+up[2]*CAM[2]), (fwd[0]*CAM[0]+fwd[1]*CAM[1]+fwd[2]*CAM[2]),1]);
 VP=m4mul(m4persp(0.92,W/H,0.1,60),view);
 var cc=hexRGB(STAGE_COLORS[clamp(pl.stage,0,11)]||'#57d9c5');
 CORE_COL=online?cc:[0.35,0.1,0.1]; CORE_I=online?clamp(rate/70,0.15,1.3):0.05;
 AMB=online?(0.34+dayF*0.22):0.2;
 FOG=online?(dayF>0.4?[0.05,0.13,0.17]:[0.02,0.06,0.11]):[0.09,0.03,0.03];
 gl.clearColor(FOG[0],FOG[1],FOG[2],1); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(t-lastSkyDraw>1400){ drawSky(t,dayF,online); glTexUpdate(texSky,skyCanvas); lastSkyDraw=t; }
 if(t-lastMonDraw>700){ drawMonitor(t,online,pl.loss||9.8,pl.stage<12?T.STAGES[pl.stage].id:'publish'); glTexUpdate(texMon,monCanvas); lastMonDraw=t; }
 var wallC=online?[0.07,0.16,0.2]:[0.1,0.05,0.05], floorC=online?[0.05,0.12,0.15]:[0.08,0.04,0.04], trim=[0.16,0.42,0.48];
 /* floor + walls */
 boxAt(0,-0.06,-0.6,14,0.12,9.5,floorC);
 boxAt(0,2.2,-4.4,14,4.6,0.18,wallC);
 boxAt(-6.6,2.2,-0.6,0.18,4.6,9.5,wallC);
 boxAt(6.6,2.2,-0.6,0.18,4.6,9.5,wallC);
 boxAt(0,4.55,-0.6,14,0.14,9.5,[0.04,0.09,0.11]);
 /* floor grid lines */
 var grid=[]; for(var gx=-6;gx<=6;gx+=1.5){ grid.push(gx,0.012,-4.2,0,1,0, gx,0.012,3.4,0,1,0); }
 for(var gz=-4;gz<=3.4;gz+=1.4){ grid.push(-6.4,0.012,gz,0,1,0, 6.4,0.012,gz,0,1,0); }
 gl.bindBuffer(gl.ARRAY_BUFFER,BUF.dyn); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(grid),gl.DYNAMIC_DRAW);
 drawSolid(BUF.dyn,grid.length/6,m4trans(0,0,0),[0.1,0.3,0.32],gl.LINES);
 /* rug */
 drawSolid(BUF.disc,BUF.discN,m4mul(m4trans(0.2,0.02,0.9),m4mul(m4rotX(-Math.PI/2),m4scale(2.6,1.5,1))),[0.08,0.2,0.22]);
 /* window: sky plane + frame */
 drawTex(texSky,m4mul(m4trans(-1.9,2.35,-4.28),m4scale(4.6,2.5,1)));
 boxAt(-1.9,3.66,-4.26,4.85,0.12,0.08,trim); boxAt(-1.9,1.04,-4.26,4.85,0.12,0.08,trim);
 boxAt(-4.28,2.35,-4.26,0.12,2.7,0.08,trim); boxAt(0.48,2.35,-4.26,0.12,2.7,0.08,trim);
 boxAt(-1.9,2.35,-4.26,0.07,2.5,0.06,trim);
 /* poster */
 if(texPoster) drawTex(texPoster,m4mul(m4trans(2.1,2.7,-4.28),m4scale(1.5,1.95,1)));
 boxAt(2.1,3.72,-4.27,1.62,0.08,0.05,trim); boxAt(2.1,1.68,-4.27,1.62,0.08,0.05,trim);
 /* solar panel (outside, seen through window left) */
 boxAt(-5.4,0.85,-3.2,1.9,0.07,1.2, solarKw>0.1?[0.16,0.44,0.56]:[0.09,0.22,0.29], m4rotX(0.5));
 boxAt(-5.4,0.35,-3.2,0.09,0.7,0.09,[0.1,0.2,0.24]);
 /* battery bank */
 boxAt(-4.9,0.55,-2.2,1.5,1.1,0.9,[0.11,0.29,0.36]);
 boxAt(-4.9,1.6,-2.2,1.5,0.95,0.9,[0.11,0.29,0.36]);
 var chg=clamp(s.battery/s.capacity,0,1);
 boxAt(-4.9-0.65+chg*0.65,1.35,-1.72,Math.max(0.04,chg*1.3),0.12,0.04, chg>0.3?[0.5,0.82,0.41]:[1,0.62,0.48]);
 /* desk + monitor + chair */
 boxAt(-0.6,0.78,-1.2,2.4,0.08,0.95,[0.16,0.35,0.41]);
 boxAt(-1.7,0.38,-1.2,0.09,0.76,0.8,[0.06,0.17,0.21]); boxAt(0.5,0.38,-1.2,0.09,0.76,0.8,[0.06,0.17,0.21]);
 boxAt(-0.7,1.18,-1.32,1.15,0.7,0.06,[0.05,0.13,0.16]);
 drawTex(texMon,m4mul(m4trans(-0.7,1.18,-1.28),m4scale(1.05,0.62,1)));
 boxAt(-0.7,0.86,-1.32,0.3,0.05,0.2,[0.05,0.13,0.16]);
 boxAt(-0.7,0.45,-0.45,0.55,0.07,0.5,[0.1,0.24,0.28]); boxAt(-0.7,0.75,-0.22,0.55,0.55,0.07,[0.1,0.24,0.28]);
 /* rack + devices */
 boxAt(3.6,1.55,-2.4,1.8,3.1,1.0,[0.11,0.29,0.36]);
 boxAt(3.6,3.16,-2.4,1.9,0.1,1.1,trim);
 var uy=0.32;
 s.devices.forEach(function(d,di){ var uh=d.type==='v100'?0.55:(d.type==='npu'?0.3:0.42);
  boxAt(3.6,uy+uh/2,-1.86,1.55,uh,0.08, d.enabled?[0.12,0.3,0.33]:[0.1,0.14,0.16]);
  var ledOn=d.enabled&&online&&(((t/320+di)%2)<1);
  boxAt(4.28,uy+uh/2,-1.8,0.07,0.07,0.03, ledOn?[0.5,0.95,0.45]:(d.enabled&&online?[0.34,0.85,0.77]:[0.4,0.16,0.16]));
  if(d.type==='v100'&&d.enabled&&online){ var fm=m4mul(m4trans(3.35,uy+uh/2,-1.8),m4scale(0.16,0.16,1));
   drawSolid(BUF.disc,BUF.discN,fm,[0.06,0.16,0.19]);
   for(var bl=0;bl<3;bl++){ var bm=m4mul(m4trans(3.35,uy+uh/2,-1.79),m4mul(m4rotZ(t/70+bl*2.09),m4scale(0.13,0.035,0.02)));
    drawSolid(BUF.box,BUF.boxN,bm,[0.62,0.94,0.86]); } }
  uy+=uh+0.15; });
 /* contract crates */
 for(var ci=0;ci<Math.min(s.queue.length,4);ci++) boxAt(2.35,0.22+ci*0.44,-0.85,0.58,0.42,0.58,[0.29,0.23,0.1]);
 /* energy flow: moving dashes solar->battery->rack */
 if(online&&solarKw>0.05){ var path=[[-5.4,1,-3.1],[-4.9,1.2,-2.2],[-1,2.6,-2.6],[3.6,2.4,-2.2]];
  for(var seg=0;seg<path.length-1;seg++){ var A=path[seg],B=path[seg+1];
   for(var di2=0;di2<5;di2++){ var ph=((t/900)+di2/5+seg*0.33)%1;
    var px=A[0]+(B[0]-A[0])*ph, py=A[1]+(B[1]-A[1])*ph+Math.sin(ph*3.14)*0.25, pz=A[2]+(B[2]-A[2])*ph;
    drawSolid(BUF.sphere,BUF.sphereN,m4mul(m4trans(px,py,pz),m4scale(0.045,0.045,0.045)),[1,0.83,0.47]); } } }
 /* training core hologram */
 var burst=window.__plBurst&&(t-window.__plBurst<2600);
 var pulse=1+Math.sin(t/480)*0.07, coreScale=(burst?1.5:1)*pulse;
 var cm=m4mul(m4trans(CORE_POS[0],CORE_POS[1]+Math.sin(t/900)*0.06,CORE_POS[2]),m4mul(m4rotY(t/1100),m4mul(m4rotX(t/1700),m4scale(0.42*coreScale,0.42*coreScale,0.42*coreScale))));
 drawSolid(BUF.ico,BUF.icoN,cm,CORE_COL,gl.LINES);
 drawSolid(BUF.sphere,BUF.sphereN,m4mul(m4trans(CORE_POS[0],CORE_POS[1]+Math.sin(t/900)*0.06,CORE_POS[2]),m4scale(0.09+CORE_I*0.05,0.09+CORE_I*0.05,0.09+CORE_I*0.05)),CORE_COL);
 var r1=m4mul(m4trans(CORE_POS[0],CORE_POS[1]+Math.sin(t/900)*0.06,CORE_POS[2]),m4mul(m4rotX(1.2+t/900),m4scale(0.62*coreScale,0.62*coreScale,1)));
 drawSolid(BUF.ring,BUF.ringN,r1,CORE_COL,gl.LINES);
 var r2=m4mul(m4trans(CORE_POS[0],CORE_POS[1]+Math.sin(t/900)*0.06,CORE_POS[2]),m4mul(m4rotY(t/700),m4mul(m4rotX(0.5),m4scale(0.78*coreScale,0.78*coreScale,1))));
 drawSolid(BUF.ring,BUF.ringN,r2,CORE_COL,gl.LINES);
 /* token particles rising into the core */
 var pts=[]; particles.forEach(function(p){ p.y+=p.v*0.004*(0.4+CORE_I); if(p.y>1)p.y=0;
  var a=p.a+t/1300, rr=p.r*(burst?1.6:1);
  pts.push(CORE_POS[0]+Math.cos(a)*rr, 0.9+p.y*1.5, CORE_POS[2]+Math.sin(a)*rr*0.6, 0,1,0); });
 gl.bindBuffer(gl.ARRAY_BUFFER,BUF.dyn); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.DYNAMIC_DRAW);
 gl.useProgram(P1); if(U1) gl.uniform1f(U1.amb,1.2);
 drawSolid(BUF.dyn,pts.length/6,m4trans(0,0,0),CORE_COL,gl.POINTS);
 /* Mya billboard */
 var myaX=-2.3,myaY=0,myaZ=-0.4, bob=Math.sin(t/820)*0.03;
 drawSolid(BUF.disc,BUF.discN,m4mul(m4trans(myaX,0.015,myaZ),m4mul(m4rotX(-Math.PI/2),m4scale(0.55,0.3,1))),[0.02,0.05,0.06]);
 if(texMya){ var bm2=m4mul(m4trans(myaX,1.02+bob,myaZ),m4mul(m4rotY(camYaw),m4scale(1.15,1.7,1)));
  drawTex(texMya,bm2, online?[1,1,1,1]:[0.45,0.4,0.4,1]); }
 /* cat */
 var breathe=1+Math.sin(t/1100)*0.05;
 drawSolid(BUF.sphere,BUF.sphereN,m4mul(m4trans(1.9,0.1,0.75),m4scale(0.34*breathe,0.13,0.2)),[0.06,0.16,0.2]);
 drawSolid(BUF.sphere,BUF.sphereN,m4mul(m4trans(2.18,0.16,0.75),m4scale(0.11,0.1,0.1)),[0.06,0.16,0.2]);
 boxAt(2.13,0.27,0.72,0.05,0.07,0.02,[0.06,0.16,0.2]); boxAt(2.23,0.27,0.72,0.05,0.07,0.02,[0.06,0.16,0.2]);
 /* labels */
 placeLabel('rack',3.6,3.45,-2.2,'RACK · '+s.devices.length+' DEVICES');
 placeLabel('battery',-4.9,2.35,-2,'BATTERY '+Math.round(chg*100)+'%');
 placeLabel('solar',-5.4,1.75,-3,'SOLAR '+solarKw.toFixed(1)+' kW','#ffd479');
 placeLabel('core',CORE_POS[0],3.35,CORE_POS[2], pl.stage<12?('CORE · '+T.STAGES[pl.stage].name.toUpperCase()):'CORE · PUBLISH','#ffd479');
 placeLabel('mya',myaX,2.25,myaZ, online?'MYA · ONLINE':'MYA · OFFLINE', online?'#57d9c5':'#ff8a8a');
 placeLabel('cat',2.05,0.5,0.75,'z z','#4ea99c');
 glOff.style.display=online?'none':'';
}
var glFrame=0;
window.__pl3d=function(t){
 if(document.hidden) return;
 glFrame++;
 var aiSt=window.__PL_AI__?__PL_AI__.status():'off';
 var aiBusy=window.__PL_AI__&&__PL_AI__.busy&&__PL_AI__.busy();
 if(aiSt==='loading'&&glFrame%6) return; /* free CPU for the model load */
 if(aiBusy&&glFrame%3) return; /* keep generation snappy on WASM devices */
 if(gl){ try{ glInit(); if(glReady){ if(glWrap.getClientRects().length) renderGL(t); return; } }catch(e){ gl=null; glCanvas.style.display='none'; canvas2d.style.display=''; } }
 if(window.__pl3d2d) __pl3d2d(t); };

/* ---------- 3D lab scene: 2D fallback ---------- */
var canvas=$('world'); if(!canvas) return;
var g=canvas.getContext('2d'); var W=canvas.width,H=canvas.height;
var yaw=0.12,yawTarget=0.12,dragging=false,dragX=0;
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
