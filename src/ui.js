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
 {id:'ch3',n:3,title:'Specialization',day:8},{id:'broker',n:4,title:'The Bathinda Broker',day:12},
 {id:'ch4',n:5,title:'The Long Run',day:15},{id:'party',n:6,title:'The Launch Party',day:19},
 {id:'ch5',n:7,title:'The Offer',day:22},{id:'buyout',n:8,title:'The Fade-Away Offer',day:26},
 {id:'ch6',n:9,title:'Eval Week',day:27},{id:'publish',n:10,title:'Publish Day',day:31}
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
 return ['Coach: 1) Queue skills in SKILLS — they train offline. 2) Keep contracts running in MARKET to pay the daily bills. 3) Sleep 8h to advance the story.',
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

/* ---------- 3D lab scene ---------- */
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
window.__pl3d=function(t){ var s=PL.state,pl=T.ensure(); yaw+=(yawTarget-yaw)*0.08;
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
window.__PL_UI__={showTab:showTab,renderStory:renderStory,renderObjective:renderObjective};
})();
