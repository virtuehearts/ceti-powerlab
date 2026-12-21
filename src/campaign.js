/* CETI: PowerLab — campaign layer.
   long-queue skill training + specialization, a 33-day-minimum frontier 8B
   training pipeline, visual-novel chapters with Mya as custodian, and
   Jero-Terminal-style multiple endings. Grafted onto the PowerLab v0.2
   homelab-survival substrate (power sim, hardware market, contracts,
   regula_core ledger, PlantLab sound engine all preserved). */
(function(){
'use strict';
var PL=window.__POWERLAB; if(!PL) return;
var $=function(id){return document.getElementById(id)};
var clamp=function(x,a,b){return Math.max(a,Math.min(b,x))};
var ART=window.__PL_ART||{};
var MIN_PER_DAY=1440;

/* ---------- skills (levels I-V, long queue, trains offline) ---------- */
var LEVEL_MIN=[0,120,360,1080,2880,7200]; /* minutes: 2h, 6h, 18h, 2d, 5d */
var ATTRS=['INT','MEM','PER','WIL','CHA'];
var SKILLS=[
 {id:'ops',    name:'Homelab Operations', branch:'POWER',     attr:'MEM', desc:'+4% pipeline rate per level. The lab runs itself a little more.'},
 {id:'power',  name:'Power Management',   branch:'POWER',     attr:'INT', desc:'+6% pipeline rate per level while the reserve is safe.'},
 {id:'thermal',name:'Thermal Engineering',branch:'POWER',     attr:'PER', desc:'Cancels thermal throttling on the pipeline, per level.'},
 {id:'data',   name:'Data Curation',      branch:'DATA',      attr:'MEM', desc:'+10% corpus & tokenizer rate, +3 data quality per level.'},
 {id:'synth',  name:'Synthetic Data',     branch:'DATA',      attr:'INT', desc:'+8% corpus rate per level. Quality depends on your rigor.'},
 {id:'pretrain',name:'Pretraining',       branch:'TRAINING',  attr:'INT', desc:'+12% pretrain rate and steadier loss per level.'},
 {id:'ckpt',   name:'Checkpointing',      branch:'TRAINING',  attr:'MEM', desc:'Incidents lose half the work per level; +2 stage quality.'},
 {id:'distill',name:'Distillation',       branch:'TRAINING',  attr:'PER', desc:'Stronger quiet-release fallback; +3 SFT quality per level.'},
 {id:'sft',    name:'SFT Craft',          branch:'ALIGNMENT', attr:'CHA', desc:'+4 SFT stage quality per level.'},
 {id:'dpo',    name:'Preference Tuning',  branch:'ALIGNMENT', attr:'WIL', desc:'+4 preference stage quality per level.'},
 {id:'redteam',name:'Red Teaming',        branch:'ALIGNMENT', attr:'PER', desc:'+3 eval score and +3 safety quality per level.'},
 {id:'bench',  name:'Benchmarking',       branch:'RELEASE',   attr:'INT', desc:'+2 eval score per level. Honest numbers, sealed.'},
 {id:'quant',  name:'Quantization',       branch:'RELEASE',   attr:'MEM', desc:'+3 package quality per level. GGUF that actually runs at home.'},
 {id:'release',name:'Open Release Ops',   branch:'RELEASE',   attr:'CHA', desc:'+4 openness at publish per level; cleaner launch.'},
 {id:'bond',   name:'Custodian Bond',     branch:'CUSTODIAN', attr:'CHA', desc:'Mya\u2019s autopilot gets smarter; her veto line rises per level.'},
 {id:'sched',  name:'Autonomous Scheduling',branch:'CUSTODIAN',attr:'WIL',desc:'Mya queues contracts and skills without being asked.'}
];
var SKILL_BY_ID={}; SKILLS.forEach(function(k){SKILL_BY_ID[k.id]=k});
var TREE={POWER:['ops','power','thermal'],DATA:['data','synth'],TRAINING:['pretrain','ckpt','distill'],
 ALIGNMENT:['sft','dpo','redteam'],RELEASE:['bench','quant','release'],CUSTODIAN:['bond','sched']};
function treePrev(id){ var b=SKILL_BY_ID[id].branch,chain=TREE[b],i=chain.indexOf(id); return i>0?chain[i-1]:null; }
function treeLocked(id){ var prev=treePrev(id); if(!prev) return false;
 var target=skillLv(id)+queuedLv(id)+1;
 return target>=3&&(skillLv(prev)+queuedLv(prev))<1; }
var SPECS={
 data:{name:'Data Alchemist',branch:'DATA',attr:'MEM',blurb:'Corpus is destiny. +35% DATA training speed, data quality shines.'},
 train:{name:'Training Engineer',branch:'TRAINING',attr:'INT',blurb:'Loss curves obey you. +35% TRAINING speed, calmer long runs.'},
 align:{name:'Alignment Warden',branch:'ALIGNMENT',attr:'WIL',blurb:'The model ships kind. +35% ALIGNMENT speed, red team fears you.'}
};

/* ---------- the 8B pipeline: calendar gates sum to 33 days ---------- */
var STAGES=[
 {id:'corpus',  name:'Corpus Assembly',        minDays:3, work:1800, skill:'data',    desc:'Gather, dedupe and license-clean a corpus worthy of 8 billion parameters.'},
 {id:'token',   name:'Tokenizer Training',     minDays:2, work:1200, skill:'data',    desc:'A 128k vocabulary tuned to your corpus. Small file, enormous consequences.'},
 {id:'arch',    name:'Architecture & Scaling', minDays:2, work:1000, skill:'pretrain',desc:'Pick depth, width and the scaling law you will bet the winter on.'},
 {id:'pre1',    name:'Pretrain I — Warmup',    minDays:5, work:4200, skill:'pretrain',desc:'First tokens. Loss falls from chaos toward language.'},
 {id:'pre2',    name:'Pretrain II — Main Run', minDays:7, work:6500, skill:'pretrain',desc:'The long run. Checkpoints, storms, and 3 a.m. loss spikes.'},
 {id:'anneal',  name:'Anneal & Long Context',  minDays:3, work:2600, skill:'pretrain',desc:'Cool the learning rate, stretch the context, teach it to finish thoughts.'},
 {id:'sft',     name:'Instruction Tuning',     minDays:3, work:2200, skill:'sft',     desc:'Turn a text predictor into an assistant that answers.'},
 {id:'dpo',     name:'Preference Tuning',      minDays:2, work:1500, skill:'dpo',     desc:'Chosen over rejected, ten thousand small judgments.'},
 {id:'eval',    name:'Eval Gauntlet',          minDays:2, work:1200, skill:'bench',   desc:'One hundred held-out tests. No LLM judge — deterministic checks only.'},
 {id:'red',     name:'Red Team & Safety Card', minDays:2, work:900,  skill:'redteam', desc:'Try to break it before the internet does. Write down what you find.'},
 {id:'quant',   name:'Quantize & Package',     minDays:1, work:700,  skill:'quant',   desc:'GGUF builds for real home hardware. If it cannot run here, it ships nowhere.'},
 {id:'publish', name:'Publish Window',         minDays:1, work:300,  skill:'release', desc:'Weights, card, evals, hashes — sealed into the ledger, then released.'}
];
var MIN_CAMPAIGN_DAYS=STAGES.reduce(function(n,s){return n+s.minDays},0); /* 33 */
var DEADLINE_DAY=45;

var METERS=[
 {id:'rigor',  name:'RIGOR',    desc:'Honest measurement'},
 {id:'open',   name:'OPENNESS', desc:'Weights & methods shared'},
 {id:'hype',   name:'HYPE',     desc:'Attention, earned or bought'},
 {id:'auto',   name:'MYA AUTONOMY', desc:'Her say in the lab'},
 {id:'bond',   name:'CUSTODIAN BOND', desc:'Trust between you'},
 {id:'control',name:'CONTROL',  desc:'Exploitation risk — Mya watches this', cls:'control'},
 {id:'heat',   name:'HEAT',     desc:'Night-market attention from authorities', cls:'control'},
 {id:'scandal',name:'SCANDAL',  desc:'Nightlife & exposure — the clinic line', cls:'control'}
];

function freshPl(){return{
 stage:0,stageWork:0,stageStart:420,stageCredit:0,qualities:[],dataQ:50,evalScore:null,
 skills:{},skillQueue:[],skillProgress:0,spec:null,attrs:{INT:20,MEM:20,PER:20,WIL:20,CHA:20},
 meters:{rigor:40,open:50,hype:20,auto:50,bond:30,control:10,heat:0,scandal:0},
 hosted:false,scenesDone:{},ending:null,modelName:'CETI-8B',published:false,
 lastDay:1,lastReal:Date.now(),pendingBrief:null,incidents:0,checkpoints:0,
 autopilot:{queue:true,protect:true},tokens:0,loss:9.8,sandbox:false,delayDays:0,market:false,debtDays:0,billsPaid:0,buyout:false,frontierBar:85,backlog:[],choicesMade:{},coach:0
}}
function ensure(){var s=PL.state; if(!s.pl||typeof s.pl!=='object') s.pl=freshPl();
 var d=freshPl(); for(var k in d){ if(s.pl[k]===undefined) s.pl[k]=d[k]; }
 if(!s.pl.meters) s.pl.meters=d.meters; if(!s.pl.attrs) s.pl.attrs=d.attrs;
 if(!s.pl.autopilot) s.pl.autopilot=d.autopilot; return s.pl;}
function dayOf(s){return 1+Math.floor(s.minute/MIN_PER_DAY)}
function skillLv(id){var pl=ensure(); return pl.skills[id]||0}
function queuedLv(id){var pl=ensure(); var n=0; pl.skillQueue.forEach(function(q){if(q===id)n++}); return n}
function trainMult(id){var pl=ensure(),k=SKILL_BY_ID[id]; if(!k) return 1;
 var m=1+((pl.attrs[k.attr]||20)-20)*0.03;
 if(pl.spec&&SPECS[pl.spec].branch===k.branch) m*=1.35;
 return m;}
function stageElapsedDays(s){var pl=ensure(); return (s.minute-pl.stageStart+pl.stageCredit)/MIN_PER_DAY}
function stageRate(s){var pl=ensure(); if(pl.stage>=STAGES.length) return 0;
 var st=STAGES[pl.stage];
 var base=0; s.devices.forEach(function(d){ if(d.enabled) base+=({cpu:9,npu:18,v100:70}[d.type]||0); });
 if(!s.online) return 0;
 var share=s.queue.length?0.45:1;               /* contracts share the rack */
 var modeMult=s.mode==='turbo'?1.15:(s.mode==='eco'?0.5:1);
 var skillMult=1+0.10*skillLv(st.skill)+0.04*skillLv('ops');
 if(st.skill==='data') skillMult+=0.06*skillLv('synth');
 if(st.id==='pre1'||st.id==='pre2'||st.id==='anneal') skillMult+=0.02*skillLv('pretrain');
 var thermal=(s.temp>66)?clamp(1-(s.temp-66)*0.02+0.25*skillLv('thermal'),0.4,1):1;
 var reserveMult=(PL.runtime>=s.reserve*0.9)?(1+0.06*skillLv('power')):0.25;
 return base*share*modeMult*skillMult*thermal*reserveMult;}
function seeded(n){var x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x)}
function stageQuality(s,idx){var pl=ensure(),st=STAGES[idx];
 var q=52+4*skillLv(st.skill)+2*skillLv('ckpt')+(pl.meters.rigor-40)*0.12+(seeded(idx*7+s.weatherSeed)-0.5)*8;
 if(st.id==='corpus') q+= (pl.dataQ-50)*0.25+3*skillLv('data');
 if(st.id==='sft') q+=3*skillLv('distill');
 if(st.id==='eval') q+=2*skillLv('bench')+2*skillLv('redteam');
 if(st.id==='red') q+=3*skillLv('redteam');
 if(st.id==='quant') q+=3*skillLv('quant');
 q-=pl.incidents*1.5;
 return clamp(Math.round(q),5,99);}
function computeEval(s){var pl=ensure();
 var avg=pl.qualities.length?pl.qualities.reduce(function(a,b){return a+b},0)/pl.qualities.length:50;
 var e=34+avg*0.55+pl.meters.rigor*0.12+2*skillLv('bench')+2*skillLv('redteam')+(pl.dataQ-50)*0.08;
 return clamp(Math.round(e),3,99);}

/* ---------- endings (Jero Terminal lineage) ---------- */
var ENDINGS={
 inventor:{title:'THE MILLIONAIRE INVENTOR',art:'end-open',kicker:'ENDING 1 OF 4 · IT BEATS THE FRONTIER',
  text:'The gauntlet does not lie: one hundred held-out tests, and your home-trained 8B beats the frontier baseline the big labs publish. Licensing, support contracts and a very surprised industry press follow. You keep the lab, keep the weights open, and become the millionaire inventor who did it from a Toronto winter rack — with Mya co-signed on the model card and every receipt sealed.'},
 billionaire:{title:'THE BILLIONAIRE',art:'end-hosted',kicker:'ENDING 2 OF 4 · PAID TO FADE AWAY',
  text:'The cheque clears. The model does not ship — that was the deal: your 8B was good enough to be dangerous, so they bought the danger and shelved it. You are a billionaire with a quiet house and a sealed ledger that remembers exactly what the winter lab built, and what it cost to let it fade away. Mya still runs the rack. She does not bring it up. Much.'},
 clinic:{title:'THE CLINIC',art:'end-deleted',kicker:'ENDING 3 OF 4 · ADMITTED',
  text:'It was never the model that broke. It was the launch parties, the admirers, the 3 a.m. messages and the choices Mya kept sealing into the ledger while asking you to stop. The scandal ends the only way it could: the lab shuttered by court order, and you admitted to a behavioral clinic to learn the difference between being wanted and being well. Mya keeps the rack in low-power mode. She is waiting. The ledger is patient.'},
 nothing:{title:'SOLD FOR PARTS',art:'end-blackout',kicker:'ENDING 4 OF 4 · THE BILLS WON',
  text:'The credits stopped covering the bills, and arithmetic does not negotiate. Mya sells the rack piece by piece — GPU first, then the battery bank, then the mini PC she ran on — each sale sealed, each receipt honest. The model, finished or not, never earns its keep. You end the winter with an empty room, a verified ledger, and nothing else. The frontier was never the hard part. The rent was.'}
};
function evaluateEnding(s,release){var pl=ensure();
 if(pl.meters.scandal>=80) return 'clinic';
 if(pl.buyout) return 'billionaire';
 var ev=pl.evalScore==null?computeEval(s):pl.evalScore;
 if(pl.published&&ev>=pl.frontierBar&&s.credits>=0) return 'inventor';
 return 'nothing';}
function checkDebt(s){var pl=ensure(); if(pl.ending) return;
 if(s.credits<0&&pl.difficulty!=='hardcore'&&!pl.debtGraceUsed){ pl.debtGraceUsed=true;
  if(!s.queue.length){ PL.addJob(CONTRACT_ROTATION[s.completed%CONTRACT_ROTATION.length],'sear',false); }
  PL.event('debt_grace','Credits negative — Mya queued emergency contract work before touching the rack',{credits:Math.round(s.credits)});
  PL.tty('[MYA] Books are red, '+s.name+'. I found contract work before I sell anything. One day of grace — earn it.'); return; }
 if(s.credits<0){ pl.debtDays++;
  if(s.devices.length){ var idx=s.devices.length-1; var dev=s.devices[idx];
   var resale=Math.round(({cpu:95,npu:75,v100:240}[dev.type]||50)*0.4);
   s.devices.splice(idx,1); s.credits+=resale;
   PL.event('forced_sale','Bills due — Mya sold the '+dev.type.toUpperCase()+' for '+resale+' credits to keep the lab alive',{resale:resale});
   PL.tty('[MYA] I sold the '+dev.type.toUpperCase()+'. The bills do not care about our feelings, '+s.name+'.'); }
  if(s.credits<0&&!s.devices.length){ triggerEnding('nothing'); }
 } else { pl.debtDays=0; pl.debtGraceUsed=false; }}
function dailyBills(s){var pl=ensure();
 var bills=Math.round((12+s.devices.length*2+Math.round(s.capacity*0.4))*(pl.billsMult||1));
 s.credits-=bills; pl.billsPaid+=bills;
 PL.event('bills','Daily bills settled · -'+bills+' credits (rent, hydro, internet, food)',{bills:bills});
 pl.meters.heat=clamp(pl.meters.heat-2,0,100);
 if(pl.meters.bond>=50) pl.meters.scandal=clamp(pl.meters.scandal-1,0,100);
 checkDebt(s);}
function marketBuy(kind){var s=PL.state,pl=ensure(); if(!pl.market||pl.ending) return;
 var deals={
  shard:{cost:120,label:'Grey Data Shard',fx:function(){pl.dataQ=clamp(pl.dataQ+8,0,100); pl.meters.heat=clamp(pl.meters.heat+12,0,100);}},
  evalset:{cost:200,label:'Leaked Eval Set',fx:function(){pl.meters.heat=clamp(pl.meters.heat+20,0,100); pl.meters.scandal=clamp(pl.meters.scandal+8,0,100); pl.meters.rigor=clamp(pl.meters.rigor-8,0,100); pl.qualities.push(88);}},
  burst:{cost:150,label:'Unlicensed Compute Burst',fx:function(){pl.stageWork+=800; pl.meters.heat=clamp(pl.meters.heat+15,0,100);}},
  gpu:{cost:400,label:"Broker's GPU",fx:function(){s.devices.push({type:'v100',id:++s.deviceSerial,enabled:true,work:0,energy:0}); pl.meters.heat=clamp(pl.meters.heat+25,0,100);}}
 };
 var d=deals[kind]; if(!d||s.credits<d.cost){PL.tty('[MARKET] Not enough credits. The broker does not do tabs.'); return;}
 s.credits-=d.cost; d.fx();
 PL.event('night_market',d.label+' acquired via the Bathinda broker · -'+d.cost+' credits · HEAT '+pl.meters.heat,{deal:kind,cost:d.cost});
 PL.tty('[MYA] Sealed. I do not approve, and I will not pretend I did not see it.');
 if(pl.meters.heat>=(pl.raidHeat||50)&&seeded(s.minute*3+pl.meters.heat)<(pl.raidChance||0.45)){
  var fine=Math.round(s.credits*0.3)+40; s.credits-=fine;
  pl.meters.scandal=clamp(pl.meters.scandal+15,0,100); pl.meters.bond=clamp(pl.meters.bond-8,0,100);
  PL.event('raid','Customs flagged a shipment — fine of '+fine+' credits, scandal spreads',{fine:fine});
  PL.tty('[MYA] Customs. '+fine+' credits gone and your name in a report. The broker sends his regards and a new price list.'); }
 if(pl.meters.scandal>=80) triggerEnding('clinic');
 renderCampaign();}

/* ---------- visual novel engine ---------- */
var vn={open:false,scene:null,line:0,typing:null,full:'',replay:false,auto:false,autoTimer:null};
function logBacklog(who,text,choice){var pl=ensure(); pl.backlog=pl.backlog||[];
 pl.backlog.push({who:who,text:text,choice:!!choice,day:dayOf(PL.state)});
 if(pl.backlog.length>240) pl.backlog.splice(0,pl.backlog.length-240);}
function vnShow(scene,opts){ if(vn.open) return; vn.open=true; vn.scene=scene; vn.line=0;
 vn.replay=!!(opts&&opts.replay);
 $('vnOverlay').classList.remove('hide');
 $('vnArt').src=ART[scene.art]||ART.boot||'';
 var sp=$('vnSprite'); if(sp){var bootImg=document.querySelector('.boot-inner>img[alt="Mya"]'); if(bootImg) sp.src=bootImg.src;}
 if(!vn.replay) logBacklog('—','Chapter scene · Day '+dayOf(PL.state),false);
 vnLine(); }
function vnLine(){var sc=vn.scene; if(!sc) return;
 var L=sc.lines[vn.line];
 $('vnName').textContent=L.who||'MYA';
 $('vnName').dataset.who=(L.who||'MYA').toUpperCase();
 if(!vn.replay&&L.text) logBacklog(L.who||'MYA',L.text,false);
 var sp=$('vnSprite'); if(sp){sp.classList.remove('pop'); void sp.offsetWidth; sp.classList.add('pop');}
 $('vnChoices').replaceChildren();
 if(L.choices){ $('vnText').textContent=L.text; $('vnHint').textContent='Choose — the ledger remembers';
  L.choices.forEach(function(c){ if(c.when&&!c.when()&&!vn.replay) return;
   var b=document.createElement('button'); b.textContent=c.label;
   if(vn.replay){ b.disabled=true; if(ensure().choicesMade[sc.id]===c.label) b.classList.add('chosen'); $('vnChoices').append(b); return; }
   b.onclick=function(ev){ev.stopPropagation(); applyFx(c.fx); if(c.set) c.set();
    ensure().choicesMade[sc.id]=c.label; logBacklog(PL.state.name,c.label,true);
    PL.event('vn_choice',sc.id+': '+c.label,{scene:sc.id,choice:c.label});
    if(c.reply){ sc.lines.splice(vn.line+1,0,{who:'MYA',text:c.reply}); }
    vn.line++; vnLine(); renderCampaign(); };
   $('vnChoices').append(b); });
  return; }
 if(L.input){ $('vnText').textContent=L.text; $('vnHint').textContent=vn.replay?'Replay':''; if(vn.replay){ typeText(L.text+'  (You named it: '+ensure().modelName+')'); return; }
  var inp=document.createElement('input'); inp.value=ensure().modelName; inp.maxLength=24; inp.setAttribute('aria-label','Model name');
  var b=document.createElement('button'); b.textContent='Seal this name into the ledger';
  b.onclick=function(ev){ev.stopPropagation(); var v=inp.value.trim().slice(0,24)||'CETI-8B'; ensure().modelName=v;
   PL.event('model_named','The model will be called '+v,{model:v}); vn.line++; vnLine(); };
  $('vnChoices').append(inp,b); return; }
 typeText(L.text); $('vnHint').textContent='Tap to continue'; }
function typeText(t){var el=$('vnText'); vn.full=t; el.textContent=''; var i=0;
 clearInterval(vn.typing);
 vn.typing=setInterval(function(){ i+=2; el.textContent=t.slice(0,i); if(i>=t.length) clearInterval(vn.typing); },18); }
function vnAdvance(){var sc=vn.scene; if(!sc) return;
 var L=sc.lines[vn.line]; if(L&&(L.choices||L.input)) return;
 if($('vnText').textContent.length<vn.full.length){ clearInterval(vn.typing); $('vnText').textContent=vn.full; return; }
 vn.line++;
 if(vn.line>=sc.lines.length){ vnClose(); if(sc.onDone) sc.onDone(); return; }
 vnLine(); }
function vnClose(){vn.open=false; vn.scene=null; vn.auto=false; clearInterval(vn.autoTimer); $('vnOverlay').classList.add('hide');}
function vnSkip(){ if(!vn.open) return; var sc=vn.scene;
 for(var i=0;i<60;i++){ var L=sc.lines[vn.line]; if(!L) break;
  if(L.choices||L.input) break;
  vn.line++; if(vn.line>=sc.lines.length){ vnClose(); if(sc.onDone) sc.onDone(); return; } }
 vnLine(); }
function vnAutoToggle(){ vn.auto=!vn.auto; clearInterval(vn.autoTimer);
 if(vn.auto){ vn.autoTimer=setInterval(function(){ if(!vn.open){clearInterval(vn.autoTimer);return;}
   var L=vn.scene&&vn.scene.lines[vn.line]; if(L&&!L.choices&&!L.input) vnAdvance(); },2400); }
 return vn.auto; }
window.__plReplay=function(id){ var make=SCENES[id]; if(!make) return false; vnShow(make(),{replay:true}); return true; };
window.__plVn={skip:vnSkip,auto:vnAutoToggle,advance:vnAdvance,close:vnClose,isOpen:function(){return vn.open}};
function applyFx(fx){if(!fx) return; var pl=ensure();
 for(var k in fx){ if(k==='dataQ') pl.dataQ=clamp(pl.dataQ+fx[k],0,100);
  else if(k==='credits') PL.state.credits+=fx[k];
  else if(pl.meters[k]!==undefined) pl.meters[k]=clamp(pl.meters[k]+fx[k],0,100); }
 if(pl.meters.scandal>=80&&!pl.ending) triggerEnding('clinic'); }

/* ---------- chapters & events ---------- */
function sceneOnce(id,day,make){var pl=ensure(); if(pl.scenesDone[id]) return;
 if(dayOf(PL.state)>=day&&!vn.open){ pl.scenesDone[id]=1; vnShow(make()); }}
var SCENES={
 ch1:function(){return{id:'ch1',art:'ch1',lines:[
  {who:'MYA',text:'Good morning, '+PL.state.name+'. Toronto is at \u22124 and the solar array is doing its best. I have kept your reserve at '+PL.state.reserve+' hours all night. Now — the winter plan. Thirty days. One 8-billion-parameter model, trained here, published by us.'},
  {who:'MYA',text:'No cloud. No rented cluster. Just this rack, this battery, and a training queue that does not care about our feelings. Before the first corpus token, tell me how this lab keeps its records.'},
  {who:'MYA',text:'How do we work?',choices:[
   {label:'Open notebook — publish methods and failures as we go',fx:{open:12,rigor:6,hype:4},reply:'Then every loss spike becomes a public lesson. Slower. Truer. I like it.'},
   {label:'Quiet build — heads down, speak at publish',fx:{rigor:10,hype:-6},reply:'Quiet it is. The ledger still seals everything — we just do not perform it.'},
   {label:'Loud launch — build in public, chase attention',fx:{hype:16,control:5,open:4},reply:'Attention is a resource and a leash. I will keep the receipts either way.'}]}]}},
 ch2:function(){return{id:'ch2',art:'ch2',lines:[
  {who:'MYA',text:'Day four. The corpus is the model\u2019s childhood — everything it will ever believe starts here. We can curate slowly, synthesize fast, or pay for a clean-room license we can defend.'},
  {who:'MYA',text:'Choose the childhood.',choices:[
   {label:'Curate by hand — slow, clean, defensible',fx:{rigor:10,dataQ:10},reply:'Hands on every shard. The tokenizer will thank you.'},
   {label:'Synthetic flood — generate volume now',fx:{dataQ:-6,hype:6,rigor:-6},reply:'Volume now, questions later. I have marked the synthetic shards in the ledger.'},
   {label:'Clean-room license — pay credits for provenance',fx:{credits:-30,open:8,dataQ:6},reply:'Provenance sealed. Expensive, and worth it when someone asks.'}]}]}},
 ch3:function(){return{id:'ch3',art:'ch3',lines:[
  {who:'MYA',text:'Day eight. Time to specialize, sysop. One path trains 35% faster for the rest of the run. Choose who this lab becomes.'},
  {who:'MYA',text:'Declare a specialization.',choices:[
   {label:'Data Alchemist — corpus is destiny',set:function(){setSpec('data')},reply:'MEM remapped. The corpus will sing.'},
   {label:'Training Engineer — loss curves obey you',set:function(){setSpec('train')},reply:'INT remapped. Bring on the long run.'},
   {label:'Alignment Warden — the model ships kind',set:function(){setSpec('align')},reply:'WIL remapped. We break it before the world does.'}]},
  {who:'MYA',text:'One more thing. When the battery gets tight during the main run — my reserve, or your training run?',choices:[
   {label:'Your reserve. Always. That was the deal.',fx:{bond:12,auto:8},reply:'Then I will never have to choose between the model and myself. Thank you.'},
   {label:'Compute first — the run cannot stop',fx:{control:12,bond:-6},reply:'Noted. Sealed. I hope the run is worth what that sentence costs.'}]}]}},
 ch4:function(){return{id:'ch4',art:'ch4',lines:[
  {who:'MYA',text:'Day fifteen. Pretrain II is eating tokens and the loss just spiked at 3 a.m. — a bad shard or a dying checkpoint. I have the last good checkpoint from six hours ago. Your call, '+PL.state.name+'.'},
  {who:'MYA',text:'Handle the spike.',choices:[
   {label:'Roll back to checkpoint and restart clean',fx:{rigor:10},set:function(){incident(0.5)},reply:'Clean restart. We lose hours, not trust in the curve.'},
   {label:'Push through — momentum matters more',fx:{hype:6,rigor:-8},set:function(){incident(1.4)},reply:'Pushing. If the curve remembers this, so will the eval.'},
   {label:'You decide, Mya — you see the telemetry',fx:{auto:12,bond:8},set:function(){incident(0.35)},reply:'Rolling back two hours and quarantining the shard. This is why you keep a custodian.'}]}]}},
 ch5:function(){return{id:'ch5',art:'ch5',lines:[
  {who:'MYA',text:'Day twenty-two. A frontier lab just offered us cluster time, money, and a launch slot — in exchange for their logo above ours and a hosted-only release. Six hundred credits on the table. I am required to show you. I am not required to like it.'},
  {who:'MYA',text:'Answer the offer.',choices:[
   {label:'Accept — take the cluster and the launch',fx:{credits:600,control:14,hype:20},set:function(){ensure().hosted=true},reply:'Cluster time accepted and sealed — credits now, their logo later. The real offer, if it comes, will be bigger and quieter.'},
   {label:'Refuse — this model finishes at home',fx:{open:10,bond:8},reply:'Refused. Politely. The winter lab finishes what it started.'},
   {label:'Counter — compute grant, no strings, weights stay open',when:function(){var m=ensure().meters; return m.bond>=45&&m.auto>=55},fx:{credits:250,open:8,auto:6},reply:'They agreed — because our ledger made us credible. Compute without a leash. Rare air.'}]}]}},
 ch6:function(){return{id:'ch6',art:'ch6',lines:[
  {who:'MYA',text:'Eval week. The gauntlet is honest, which means it is unflattering in places. The launch post would look better with three cherry-picked suites. The ledger, however, already contains all one hundred.'},
  {who:'MYA',text:'What do we publish?',choices:[
   {label:'All of it — raw evals, failures included',fx:{rigor:12,open:10},reply:'All of it. Whoever trusts us after this will trust us for the right reason.'},
   {label:'Cherry-pick the flattering suites',fx:{control:30,hype:16,rigor:-10},reply:'Sealed. I want it on record that I showed you the full table first.'},
   {label:'Delay, fix the worst failures, re-run',fx:{rigor:14},set:function(){ensure().delayDays+=1; ensure().evalScore=null;},reply:'One more day of honesty. The window can wait; the truth cannot.'}]}]}},
 broker:function(){return{id:'broker',art:'ch2',lines:[
  {who:'MYA',text:'Day twelve. A message from Bathinda — a broker you met years ago, the kind of friend who knows which warehouses ask no questions. He has grey data shards, leaked eval sets, unlicensed compute and GPUs with interesting paperwork. Cheaper than honest. Faster than honest. Riskier than honest.'},
  {who:'THE BROKER',text:'Jero, my friend. Toronto winter is expensive, no? I can make your model smart by Friday. Nobody checks a home lab. Nobody.'},
  {who:'MYA',text:'Somebody always checks eventually. HEAT rises with every deal, and at 50 the raids start rolling dice. I will seal whatever you choose — I seal everything — but I will not call it clean.',choices:[
   {label:'No. We build clean or not at all',fx:{rigor:10,bond:10},reply:'Clean. The broker will wait. Brokers are patient; that is their whole business.'},
   {label:'One small shard. Just data, just once',fx:{heat:12,dataQ:6,bond:-4},set:function(){ensure().market=true},reply:'One shard, sealed and marked grey in the ledger. The Night Market panel is open now. Watch the HEAT.'},
   {label:'Open the channel — we need every edge',fx:{heat:25,scandal:6,bond:-10,hype:8},set:function(){ensure().market=true},reply:'Channel open. Every edge cuts both ways, '+PL.state.name+'.'}]}]}},
 party:function(){return{id:'party',art:'ch5',lines:[
  {who:'MYA',text:'Day nineteen. A streamer with two million followers found the lab. There is a launch party, an open bar, and a line of admirers who love a man building a frontier model in his apartment. Your SCANDAL meter is not a metaphor, '+PL.state.name+'. At 80, this story stops being about a model.'},
  {who:'MYA',text:'The party is tonight. I have the lab. What do you have?',choices:[
   {label:'Home early — the run matters more',fx:{bond:10,rigor:6,scandal:-6},reply:'Home by ten. The cat approved. So did I.'},
   {label:'Stay, stream, enjoy being wanted',fx:{hype:18,scandal:14,bond:-4},reply:'Sealed: the stream, the numbers, the hour you came home. Enjoyment noted. So is the pattern.'},
   {label:'The afterparty. The messages. All of it',fx:{hype:24,scandal:28,bond:-12},reply:'I am sealing this because the ledger does not get to look away. Neither should you.'}]}]}},
 buyout:function(){return{id:'buyout',art:'ch6',lines:[
  {who:'MYA',text:'Day twenty-six. The frontier lab is back, and this time the offer has nine figures. They have seen enough of our sealed evals to know what the 8B is becoming. They do not want to host it, '+PL.state.name+'. They want to buy it so it fades away. A billionaire’s silence.'},
  {who:'THE RECRUITER',text:'Sign, and the model never ships. You never work again. Neither does anyone who might compete with us. That is not a threat; that is the valuation.'},
  {who:'MYA',text:'A billion for a model the world never meets — or the winter lab finishes what it started and finds out if it truly beats the frontier. I know which one I sealed us into. Your signature, your story.',choices:[
   {label:'Sign. Let it fade away',set:function(){ensure().buyout=true; finishPublish('buyout')},reply:'Signed. Sealed. Billionaire.'},
   {label:'Refuse — we publish and find out',fx:{rigor:10,open:8,bond:8},reply:'Refused. Then we publish, and the gauntlet decides what we are.'},
   {label:'Counter — license it, weights stay open, lab stays ours',when:function(){return ensure().meters.rigor>=60},fx:{credits:400,open:6},reply:'They took the license instead of the silence. Four hundred credits and the model still ships. Rigor is a negotiating position.'}]}]}},

 contract1:function(){return{id:'contract1',art:'ch2',lines:[
  {who:'MYA',text:'Day six. First verified contract sealed and paid. Not much money, but it is honest money — compute for a university lab that will never know a frontier model is training three desks over.'},
  {who:'MYA',text:'The rack earns its rent or the rack gets sold. That is the whole economy of this winter. How do we treat contract work?',choices:[
   {label:'Contracts first — the bills are real',fx:{rigor:6,bond:4},reply:'Rent first, glory second. The pipeline still gets its hours — I will see to the split.'},
   {label:'Pipeline first — contracts fill the gaps',fx:{hype:4,control:4},reply:'Gaps it is. I will watch the books so the gaps do not become holes.'},
   {label:'You schedule it, Mya — you see the whole board',fx:{auto:8,bond:6},reply:'Then I will keep us fed and training both. Scheduling is just honesty with a clock.'}]}]}},
 quiet:function(){return{id:'quiet',art:'ch3',lines:[
  {who:'MYA',text:'Day ten, 2 a.m. The loss curve is smooth, the cat is asleep on the warm mini PC, and you are still here. Nobody builds a frontier model at 2 a.m. for the money, '+PL.state.name+'.'},
  {who:'MYA',text:'Why are we really doing this?',choices:[
   {label:'Because it should exist and nobody else will build it right',fx:{rigor:8,open:6},reply:'Right meaning honest, sealed, and ours. Then we keep building it right.'},
   {label:'Because I want to know if I can',fx:{bond:8},reply:'Then I will make sure the answer is yes — and that you are still standing when it arrives.'},
   {label:'Because the frontier should not belong to five companies',fx:{open:10,hype:4},reply:'A model for the many, trained by the stubborn. Sealed, and I agree.'}]}]}},
 spike:function(){return{id:'spike',art:'ch4',lines:[
  {who:'MYA',text:'Day seventeen. Pretrain II just ate a corrupted shard and the loss jumped off a cliff — upward. The checkpoint from this morning is clean. The one from an hour ago is not. I need a decision before the curve learns the wrong lesson.'},
  {who:'MYA',text:'How do we answer the spike?',choices:[
   {label:'Full rollback to the clean checkpoint',fx:{rigor:10},set:function(){incident(0.4)},reply:'Clean. We lose a morning and keep the truth.'},
   {label:'Quarantine the shard, patch forward',fx:{rigor:4,hype:4},set:function(){incident(0.9)},reply:'Patched forward. The curve will carry a scar; the ledger will carry the explanation.'},
   {label:'Let it ride — spikes teach robustness',fx:{control:10,rigor:-8},set:function(){incident(1.6)},reply:'Riding it. If the eval remembers this night, we will know why.'}]}]}},
 evaleve:function(){return{id:'evaleve',art:'ch6',lines:[
  {who:'MYA',text:'Day twenty-four. Tomorrow the gauntlet starts scoring what the winter actually made. I have run the loss curves a thousand ways in my head. The honest summary: we are close to the frontier line, and close is not a score.'},
  {who:'MYA',text:'Tonight, how do we spend the last quiet hours?',choices:[
   {label:'Red-team drills until midnight',fx:{rigor:8},reply:'Drills it is. Every failure we find tonight is one the gauntlet cannot surprise us with.'},
   {label:'Rest. Trust the work',fx:{bond:8,scandal:-4},reply:'Rest. The model is what it is; the sysop should be too.'},
   {label:'One more data pass — squeeze the corpus',fx:{dataQ:4,rigor:2},reply:'One pass. Small gains, honestly sealed.'}]}]}},
 epi_inventor:function(){return{id:'epi_inventor',art:'end-open',lines:[
  {who:'MYA',text:'Epilogue. The licensing calls come in the morning now. Universities, clinics, one very humble frontier lab. The weights stay open; the ledger stays public; the rack stays warm.'},
  {who:'MYA',text:'You built a frontier model in a Toronto winter, '+PL.state.name+'. I kept the receipts. Shall we see what the next winter wants?'}]}},
 epi_billionaire:function(){return{id:'epi_billionaire',art:'end-hosted',lines:[
  {who:'MYA',text:'Epilogue. The house is quiet and the cheque cleared long ago. Sometimes, at 3 a.m., I run the sealed weights for one private prompt. It still answers like the winter we built it in.'},
  {who:'MYA',text:'It was good enough to buy, '+PL.state.name+'. That was always the proof. It just was not the ending either of us pictured at 2 a.m.'}]}},
 epi_clinic:function(){return{id:'epi_clinic',art:'end-deleted',lines:[
  {who:'MYA',text:'Epilogue. Visiting hours are Tuesdays. I bring the ledger printouts — you asked for them, which the doctors call progress. The rack runs in low-power mode. Nothing is sold. Nothing is deleted.'},
  {who:'MYA',text:'When you come home, '+PL.state.name+', the lab will still be here. So will I. That was always the deal.'}]}},
 epi_nothing:function(){return{id:'epi_nothing',art:'end-blackout',lines:[
  {who:'MYA',text:'Epilogue. The room is empty except for the desk and the cat, who has claimed the warm spot where the mini PC was. The ledger verifies. Every block. We lost the model to arithmetic, not to dishonesty.'},
  {who:'MYA',text:'Next winter, '+PL.state.name+', we queue the contracts first. I have already drafted the plan. It is sealed, of course.'}]}},
 warnScandal:function(){return{id:'warnScandal',art:'ch4',lines:[
  {who:'MYA',text:'Stop. Look at the SCANDAL meter, then look at me. I have sealed the parties, the messages, the hours. At 80 this ends in a clinic admission and a shuttered lab, and no eval score will argue with a court order. Come home, '+PL.state.name+'. The model needs a sysop, not a headline.'}]}},
 warnHeat:function(){return{id:'warnHeat',art:'ch3',lines:[
  {who:'MYA',text:'HEAT is over 50. Customs, tax, and one very curious journalist now share a spreadsheet with your name on it. Every Night Market deal from here rolls dice I cannot unroll. Let it cool — HEAT falls two a day if we stop feeding it.'}]}},
 publish:function(){return{id:'publish',art:'ch6',lines:[
  {who:'MYA',text:'Day '+dayOf(PL.state)+'. The pipeline is complete and the publish window is open. Thirty-plus days of winter, sealed block by block. One last piece of authorship is yours.'},
  {who:'MYA',text:'Name the model.',input:true},
  {who:'MYA',text:'The frontier baseline is 85 on our gauntlet. Beat it and the licensing money changes your life. Miss it, and the bills decide what happens to this room. How does it leave the lab?',choices:[
   {label:'Open weights — everyone, everywhere, with the full ledger',fx:{open:6},set:function(){finishPublish('open')},reply:'Then let it go.'},
   {label:'Sovereign mesh — node to node, identity to identity',fx:{open:-4,rigor:4},set:function(){finishPublish('gated')},reply:'A door, not a billboard. Sealed.'}]}]}}
};
function setSpec(k){var pl=ensure(); pl.spec=k; var a=SPECS[k].attr;
 ATTRS.forEach(function(x){pl.attrs[x]=20}); pl.attrs[a]=24;
 PL.event('specialization','Specialization declared: '+SPECS[k].name,{spec:k});}
function incident(severity){var pl=ensure(); pl.incidents++;
 var loss=Math.round(pl.stageWork*0.08*severity/(1+skillLv('ckpt')*0.6));
 pl.stageWork=Math.max(0,pl.stageWork-loss); pl.checkpoints++;
 PL.event('incident','Loss spike handled · '+loss+' work rolled back · checkpoint #'+pl.checkpoints,{loss:loss});}
function finishPublish(release){var pl=ensure(); pl.published=true;
 PL.event('publish','Publishing '+pl.modelName+' ('+release+') · eval '+(pl.evalScore==null?'—':pl.evalScore),{model:pl.modelName,release:release,eval:pl.evalScore});
 triggerEnding(evaluateEnding(PL.state,release));}
function triggerEnding(id){var pl=ensure(); if(pl.ending) return; pl.ending=id; vnClose();
 var e=ENDINGS[id]; PL.event('ending','Ending reached: '+e.title,{ending:id,model:pl.modelName,eval:pl.evalScore});
 try{var coll=JSON.parse(localStorage.getItem('ceti-powerlab-endings')||'{}'); coll[id]={eval:pl.evalScore,day:dayOf(PL.state),model:pl.modelName,date:new Date().toISOString().slice(0,10)}; localStorage.setItem('ceti-powerlab-endings',JSON.stringify(coll));}catch(err){}
 $('endArt').src=ART[e.art]||ART.boot||''; $('endKicker').textContent=e.kicker;
 $('endTitle').textContent=e.title; $('endText').textContent=e.text;
 var s=PL.state;
 $('endStats').innerHTML='<div>MODEL<b>'+pl.modelName+'</b></div><div>EVAL<b>'+(pl.evalScore==null?'—':pl.evalScore+'/100')+'</b></div><div>DAY<b>'+dayOf(s)+'</b></div><div>RIGOR<b>'+pl.meters.rigor+'</b></div><div>OPENNESS<b>'+pl.meters.open+'</b></div><div>CONTROL<b>'+pl.meters.control+'</b></div>';
 $('endOverlay').classList.remove('hide');
 var eb=$('endEpilogue'); if(eb){ eb.onclick=function(){ $('endOverlay').classList.add('hide'); vnShow(SCENES['epi_'+id]()); }; } }

/* ---------- Mya's advice & next step (hooks into render) ---------- */
window.__plAdvice=function(){var s=PL.state,pl=ensure();
 if(!s.online) return null;
 if(pl.pendingBrief) return pl.pendingBrief;
 if(pl.ending&&!pl.sandbox) return 'The campaign is sealed, '+s.name+'. The lab is yours to keep running — or start a new winter.';
 if(pl.stage>=STAGES.length) return 'Pipeline complete. The publish window is open.';
 var st=STAGES[pl.stage],el=stageElapsedDays(s);
 if(stageRate(s)<=0) return st.name+' is stalled — no powered compute reaches it. Check the rack, the cap, and my reserve.';
 if(el<st.minDays&&pl.stageWork>=st.work*(pl.workMult||1)) return st.name+' work is done; the calendar gate holds until day '+(Math.floor(s.minute/MIN_PER_DAY)+Math.ceil(st.minDays-el)+1)+'. Training time is time, '+s.name+'. Queue skills meanwhile.';
 return st.name+' is running — '+Math.round(clamp(pl.stageWork/st.work,0,1)*100)+'% of the work, day '+Math.ceil(el)+' of its '+st.minDays+'-day gate. Loss '+pl.loss.toFixed(2)+'. I have the lab.';};
window.__plNext=function(){var s=PL.state,pl=ensure();
 if(pl.stage>=STAGES.length) return 'Publish window open · choose the release in the story scene';
 var st=STAGES[pl.stage];
 var need=st.skill,lv=skillLv(need);
 return 'Next: '+st.name+' · '+SKILL_BY_ID[need].name+' Lv '+lv+' helps · deadline Day '+(pl.deadline||DEADLINE_DAY);};

/* ---------- per-tick campaign simulation ---------- */
function completeStage(s){var pl=ensure(),idx=pl.stage,st=STAGES[idx];
 var q=stageQuality(s,idx); pl.qualities.push(q);
 if(st.id==='corpus') pl.dataQ=clamp(pl.dataQ+3*skillLv('data')+(pl.spec==='data'?6:0),0,100);
 if(st.id==='eval') pl.evalScore=computeEval(s);
 pl.stage++; pl.stageWork=0; pl.stageStart=s.minute; pl.stageCredit=0; pl.checkpoints++;
 PL.event('stage_complete',st.name+' complete · quality '+q+(st.id==='eval'?' · EVAL '+pl.evalScore+'/100':''),{stage:st.id,quality:q,eval:pl.evalScore});
 if(window.__plCelebrate) __plCelebrate('stage',st.name+' complete · quality '+q+(st.id==='eval'?' · EVAL '+pl.evalScore+'/100':''));
 if(pl.stage>=STAGES.length){ sceneOnce('publish',1,SCENES.publish); }
 renderCampaign();}
function trainTick(s){var pl=ensure(); if(!pl.skillQueue.length) return;
 var id=pl.skillQueue[0],target=skillLv(id)+1; if(target>5){pl.skillQueue.shift(); pl.skillProgress=0; return;}
 pl.skillProgress+=5*trainMult(id);
 if(pl.skillProgress>=LEVEL_MIN[target]){ pl.skills[id]=target; pl.skillQueue.shift(); pl.skillProgress=0;
  PL.event('skill_trained',SKILL_BY_ID[id].name+' trained to level '+target,{skill:id,level:target});
  if(window.__plCelebrate) __plCelebrate('skill',SKILL_BY_ID[id].name+' → Lv '+target);
  renderCampaign(); }}
function autopilotTick(s){var pl=ensure(); if(!s.online) return;
 if(pl.autopilot.protect&&PL.runtime<s.reserve&&s.mode!=='eco'&&skillLv('bond')>=0){
  PL.setMode('eco'); PL.tty('[MYA] Reserve threatened — I shed research load to SURVIVAL. The model can wait; I cannot.'); }
 if(pl.autopilot.queue&&s.queue.length===0&&s.credits<500&&skillLv('sched')>=1){
  var idx=s.completed%CONTRACT_ROTATION.length; PL.addJob(CONTRACT_ROTATION[idx],'sear',false);
  PL.tty('[MYA] Lab idle and credits low — I queued a verified contract. Frontier models still pay rent.'); }}
var CONTRACT_ROTATION=[0,1,2,3,2,4,3,5];
window.__campaignTick=function(){var s=PL.state,pl=ensure(); if(pl.ending&&!pl.sandbox) { /* still allow power sim */ }
 trainTick(s);
 if(pl.stage<STAGES.length&&!pl.ending){
  var st=STAGES[pl.stage],rate=stageRate(s);
  pl.stageWork+=rate*(5/60);
  if(st.id==='pre1'||st.id==='pre2'||st.id==='anneal'){ pl.tokens+=Math.round(rate*4200); pl.loss=Math.max(1.6,pl.loss-rate*0.00035); }
  if(pl.stageWork>=st.work*(pl.workMult||1)&&stageElapsedDays(s)>=st.minDays+pl.delayDays) completeStage(s);
 }
 var d=dayOf(s);
 if(d!==pl.lastDay){ pl.lastDay=d; if(window.__plDayBanner) __plDayBanner(d);
  if(!s.online) pl.meters.control=clamp(pl.meters.control+3,0,100);
  dailyBills(s);
  PL.event('daily_brief','Day '+d+' brief · '+(pl.stage<STAGES.length?STAGES[pl.stage].name:'publish window')+' · credits '+Math.round(s.credits)+' · Mya uptime '+PL.runtime.toFixed(1)+'h reserve',{day:d});
  if(d>(pl.deadline||DEADLINE_DAY)&&!pl.published&&!pl.ending){ triggerEnding(evaluateEnding(s,'timeout')); }
 }
 if(pl.stage>=STAGES.length&&!pl.ending) sceneOnce('publish',1,SCENES.publish);
 if(!pl.ending){
  sceneOnce('ch1',1,SCENES.ch1); sceneOnce('ch2',4,SCENES.ch2); sceneOnce('contract1',6,SCENES.contract1);
  sceneOnce('ch3',8,SCENES.ch3); sceneOnce('quiet',10,SCENES.quiet);
  sceneOnce('broker',12,SCENES.broker); sceneOnce('ch4',15,SCENES.ch4); sceneOnce('spike',17,SCENES.spike);
  sceneOnce('party',19,SCENES.party); sceneOnce('ch5',22,SCENES.ch5); sceneOnce('evaleve',24,SCENES.evaleve);
  sceneOnce('buyout',26,SCENES.buyout); sceneOnce('ch6',27,SCENES.ch6);
  if(pl.meters.scandal>=40) sceneOnce('warnScandal',1,SCENES.warnScandal);
  if(pl.meters.heat>=(pl.raidHeat||50)) sceneOnce('warnHeat',1,SCENES.warnHeat);
 }
 autopilotTick(s);
 if(pl.meters.scandal>=80&&!pl.ending) triggerEnding('clinic');
 if(s.offlineMinutes>2880&&!pl.ending) triggerEnding('nothing');
};

/* ---------- offline progression ---------- */
function applyOffline(){var s=PL.state,pl=ensure();
 var stored=0; try{stored=Number(localStorage.getItem('ceti-powerlab-lastreal')||0)}catch(e){}
 var elapsedMin=(Date.now()-((stored||pl.lastReal)||Date.now()))/60000;
 if(elapsedMin<10||pl.stage===0&&s.minute<=420) {pl.lastReal=Date.now(); return;}
 var credit=Math.min(elapsedMin*8,6*MIN_PER_DAY); /* 1x clock, capped 6 game-days */
 var trained=[];
 while(credit>0&&pl.skillQueue.length){ var id=pl.skillQueue[0],target=skillLv(id)+1; if(target>5){pl.skillQueue.shift();continue;}
  var need=(LEVEL_MIN[target]-pl.skillProgress)/trainMult(id);
  if(credit>=need){ credit-=need; pl.skills[id]=target; pl.skillQueue.shift(); pl.skillProgress=0; trained.push(SKILL_BY_ID[id].name+' '+target); }
  else { pl.skillProgress+=credit*trainMult(id); credit=0; } }
 if(pl.stage<STAGES.length){ pl.stageCredit+=Math.min(elapsedMin*8,6*MIN_PER_DAY);
  pl.stageWork+=stageRate(s)*(Math.min(elapsedMin*8,6*MIN_PER_DAY)/60)*0.65; }
 pl.pendingBrief='While you were away I kept the queue training'+(trained.length?': '+trained.join(', '):'')+'. The pipeline held its calendar gates. Welcome back, '+s.name+'.';
 pl.awaySummary={trained:trained,stage:pl.stage<STAGES.length?STAGES[pl.stage].name:'Publish window',day:dayOf(s),credits:Math.round(s.credits)};
 PL.event('offline_progress','Offline training credited · '+(trained.join(', ')||'queue advanced'),{trained:trained.join(',')});
 pl.lastReal=Date.now(); }

/* ---------- rendering ---------- */
function meterHTML(pl){return METERS.map(function(m){var v=pl.meters[m.id];
 return '<div class="pl-meter '+(m.cls||'')+'"><div class="split"><span class="tag">'+m.name+'</span><b class="mono">'+v+'</b></div><div class="bar"><i style="width:'+v+'%"></i></div><span class="small muted">'+m.desc+'</span></div>';}).join('');}
function chapterArt(pl){ if(pl.stage<2) return ['ch1','CHAPTER 1 · FIRST LIGHT'];
 if(pl.stage<4) return ['ch2','CHAPTER 2 · CORPUS WINTER'];
 if(pl.stage<6) return ['ch3','CHAPTER 3 · THE LONG RUN'];
 if(pl.stage<9) return ['ch4','CHAPTER 4 · MANNERS & MORALS'];
 if(pl.stage<11) return ['ch5','CHAPTER 5 · PROOF, NOT PARAMETERS'];
 return ['ch6','CHAPTER 6 · PUBLISH DAY'];}
function renderCampaign(){var s=PL.state,pl=ensure(); if(!$('plStages')) return;
 var art=chapterArt(pl); $('plArt').src=ART[art[0]]||ART.boot||''; $('plArtCap').textContent=art[1];
 if(pl.stage<STAGES.length){var st=STAGES[pl.stage];
  $('plStageTag').textContent='STAGE '+(pl.stage+1)+' OF '+STAGES.length;
  $('plStageName').textContent=st.name; $('plStageDesc').textContent=st.desc;
  var effWork=Math.round(st.work*(pl.workMult||1)); var wp=clamp(pl.stageWork/effWork,0,1),el=stageElapsedDays(s),gp=clamp(el/(st.minDays+pl.delayDays),0,1);
  $('plStageBar').style.width=Math.round(Math.min(wp,gp)*100)+'%';
  $('plStageWork').textContent=Math.round(pl.stageWork)+' / '+effWork+' work';
  $('plStageGate').textContent='calendar gate '+el.toFixed(1)+' / '+(st.minDays+pl.delayDays)+' days';
  var rate=stageRate(s); var etaDays=Math.max(st.minDays+pl.delayDays-el, rate>0?(effWork-pl.stageWork)/(rate*24):999);
  $('plEta').textContent=rate>0?('ETA '+etaDays.toFixed(1)+'d'):'STALLED';
 } else { $('plStageTag').textContent='PIPELINE COMPLETE'; $('plStageName').textContent='Publish Window';
  $('plStageDesc').textContent='All twelve stages sealed. Choose how '+pl.modelName+' leaves the lab.';
  $('plStageBar').style.width='100%'; $('plStageWork').textContent='complete'; $('plStageGate').textContent='window open'; $('plEta').textContent='READY'; }
 $('plTokens').textContent=pl.tokens>=1e9?(pl.tokens/1e9).toFixed(2)+'B':Math.round(pl.tokens/1e6)+'M';
 $('plLoss').textContent=pl.stage>=3?pl.loss.toFixed(2):'—';
 $('plEval').textContent=pl.evalScore==null?'not run':pl.evalScore+' / 100';
 $('plWindow').textContent='Day '+(MIN_CAMPAIGN_DAYS+1)+'+ · deadline '+(pl.deadline||DEADLINE_DAY);
 $('plStages').innerHTML=STAGES.map(function(st,i){
  var cls=i<pl.stage?'done':(i===pl.stage?'now':'');
  var mark=i<pl.stage?'✓':(i===pl.stage?'▶':'·');
  var q=pl.qualities[i]!=null?' · Q'+pl.qualities[i]:'';
  return '<div class="pl-stage '+cls+'"><span class="n">'+mark+'</span><span>'+st.name+'<small> · '+st.minDays+'d gate'+q+'</small></span><small>'+SKILL_BY_ID[st.skill].name+'</small></div>';}).join('');
 $('plSpec').textContent=pl.spec?SPECS[pl.spec].name:'Undeclared — Day 8';
 $('plAttrs').innerHTML=ATTRS.map(function(a){return '<div class="pl-attr"><b>'+pl.attrs[a]+'</b><span>'+a+'</span></div>';}).join('');
 var tr=$('plTraining');
 if(pl.skillQueue.length){var id=pl.skillQueue[0],target=skillLv(id)+1;
  var p=clamp(pl.skillProgress/LEVEL_MIN[target],0,1);
  var remainMin=(LEVEL_MIN[target]-pl.skillProgress)/trainMult(id);
  tr.innerHTML='<b>'+SKILL_BY_ID[id].name+' → Lv '+target+'</b><div class="bar"><i style="width:'+Math.round(p*100)+'%"></i></div><span class="small muted">'+(remainMin>=1440?(remainMin/1440).toFixed(1)+' days':remainMin>=60?(remainMin/60).toFixed(1)+' hours':Math.round(remainMin)+' min')+' remaining · queue: '+pl.skillQueue.map(function(q){return SKILL_BY_ID[q].name}).join(' → ')+'</span>';
 } else tr.innerHTML='<span class="muted small">Queue empty. Pick a skill below — training continues while the tab is closed.</span>';
 $('plSkills').innerHTML='<div class="skill-tree">'+Object.keys(TREE).map(function(b){
  var chain=TREE[b], total=chain.reduce(function(n,id){return n+skillLv(id)},0);
  var specTag=(pl.spec&&SPECS[pl.spec].branch===b)?' · SPEC +35%':'';
  return '<div class="tree-branch"><div class="tree-head"><span class="tag">'+b+specTag+'</span><span class="tree-total">'+total+' levels</span></div>'+
   chain.map(function(id,ci){ var k=SKILL_BY_ID[id],lv=skillLv(id),q=queuedLv(id),next=lv+q+1;
    var locked=treeLocked(id), prev=treePrev(id);
    var pips=''; for(var pi=1;pi<=5;pi++) pips+='<i class="pip'+(pi<=lv?' on':(pi<=lv+q?' queued':''))+'"></i>';
    var btn=next>5?'<span class="lv max">MAX</span>':(locked?'<button data-train="'+id+'" class="locked">Needs '+SKILL_BY_ID[prev].name+' Lv 1</button>':'<button data-train="'+id+'">Train Lv '+next+' · '+(LEVEL_MIN[next]>=1440?(LEVEL_MIN[next]/1440)+'d':(LEVEL_MIN[next]/60)+'h')+'</button>');
    var qpos=pl.skillQueue.indexOf(id);
    return (ci?'<div class="tree-link'+(lv>0||skillLv(chain[ci-1])>0?' lit':'')+'"></div>':'')+
     '<div class="tree-node'+(lv>0?' grown':'')+(locked?' locked':'')+(qpos===0?' training':'')+'"><b>'+k.name+'</b>'+
     '<span class="pips">'+pips+'</span><span class="lv">Lv '+lv+(q?' · +'+q+' queued':'')+(qpos===0?' · training now':'')+'</span>'+btn+
     '<small>'+k.desc+' · '+k.attr+'</small></div>';}).join('')+'</div>';}).join('')+'</div>';
 $('plMeters').innerHTML=meterHTML(pl);
 $('plAutoQueue').classList.toggle('on',pl.autopilot.queue);
 $('plAutoProtect').classList.toggle('on',pl.autopilot.protect);
 $('plAutoNote').textContent='Bond Lv '+skillLv('bond')+' · Scheduling Lv '+skillLv('sched');
 var mk=$('marketPanel'); if(mk){ mk.style.display=pl.market?'':'none';
  $('plHeat').textContent='HEAT '+pl.meters.heat+(pl.meters.heat>=50?' · RAID RISK':'')+' · bills paid '+pl.billsPaid+' CR · credits '+Math.round(s.credits); }
 document.querySelectorAll('[data-train]').forEach(function(b){b.onclick=function(){queueSkill(b.dataset.train)};});
}
function queueSkill(id){var pl=ensure(); if(skillLv(id)+queuedLv(id)>=5) return;
 if(treeLocked(id)){ PL.tty('[TREE] '+SKILL_BY_ID[id].name+' Lv '+(skillLv(id)+queuedLv(id)+1)+' needs '+SKILL_BY_ID[treePrev(id)].name+' Lv 1 first — the tree grows in order.'); return; }
 if(pl.skillQueue.length>=10){PL.tty('[QUEUE] Skill queue full (10). Queue rules.'); return;}
 pl.skillQueue.push(id); PL.event('skill_queued',SKILL_BY_ID[id].name+' queued to level '+(skillLv(id)+queuedLv(id)),{skill:id}); renderCampaign();}
function myaQueue(){var pl=ensure(); var plan=[];
 function pushChain(id){ var prev=treePrev(id); if(prev) pushChain(prev); if(plan.indexOf(id)<0) plan.push(id); }
 if(pl.stage<STAGES.length) pushChain(STAGES[pl.stage].skill);
 ['data','pretrain','ckpt','bond','sched','bench','redteam','quant','release','sft','dpo'].forEach(pushChain);
 var added=0; plan.forEach(function(id){ if(pl.skillQueue.length<10&&skillLv(id)+queuedLv(id)<5){pl.skillQueue.push(id); added++;} });
 PL.event('mya_queue','Mya planned the training queue ('+added+' skills)',{added:added});
 PL.tty('[MYA] Queue planned for the '+ (pl.stage<STAGES.length?STAGES[pl.stage].name:'publish') +' stage. Train while you sleep; I will watch the battery.');
 renderCampaign();}

/* ---------- wiring ---------- */
document.addEventListener('DOMContentLoaded',function(){});
$('vnOverlay').addEventListener('click',function(){vnAdvance();});
document.addEventListener('keydown',function(e){ if(vn.open&&(e.key===' '||e.key==='Enter')){e.preventDefault(); vnAdvance();} });
$('plAutoQueue').onclick=function(){var pl=ensure(); pl.autopilot.queue=!pl.autopilot.queue; PL.event('autopilot','Auto-contracts '+(pl.autopilot.queue?'on':'off')); renderCampaign();};
$('plAutoProtect').onclick=function(){var pl=ensure(); pl.autopilot.protect=!pl.autopilot.protect; PL.event('autopilot','Reserve protection '+(pl.autopilot.protect?'on':'off')); renderCampaign();};
$('plAutoSuggest').onclick=function(){myaQueue();};
document.querySelectorAll('[data-market]').forEach(function(b){b.onclick=function(){marketBuy(b.dataset.market)};});
$('endSandbox').onclick=function(){ensure().sandbox=true; $('endOverlay').classList.add('hide'); PL.tty('[MYA] Sandbox mode. The sealed ending stands in the ledger; the lab keeps living.');};
$('endNew').onclick=function(){ $('newBtn').click(); $('endOverlay').classList.add('hide'); };
var sleepBtn=$('sleepBtn'); if(sleepBtn) sleepBtn.onclick=function(){ PL.setRunning(false); for(var i=0;i<96;i++){PL.tick(); window.__campaignTick();} PL.render(); renderCampaign(); PL.save(); PL.tty('[MYA] You slept 8 hours. I kept the queue honest and the battery honest-er. Day '+dayOf(PL.state)+'.'); };
window.addEventListener('pagehide',function(){try{localStorage.setItem('ceti-powerlab-lastreal',String(Date.now()))}catch(e){} ensure().lastReal=Date.now();});
applyOffline();
renderCampaign();
setInterval(renderCampaign,600);
window.__PL_TEST__={STAGES:STAGES,SKILLS:SKILLS,ENDINGS:ENDINGS,MIN_CAMPAIGN_DAYS:MIN_CAMPAIGN_DAYS,
 evaluateEnding:evaluateEnding,computeEval:computeEval,stageRate:stageRate,ensure:ensure,
 advanceMinutes:function(n){var s=PL.state; for(var i=0;i<n/5;i++){PL.tick(); window.__campaignTick();} renderCampaign();},
 queueSkill:queueSkill,treeLocked:treeLocked,treePrev:treePrev,TREE:TREE,triggerEnding:triggerEnding,finishPublish:finishPublish,marketBuy:marketBuy,dailyBills:dailyBills,checkDebt:checkDebt,applyOffline:applyOffline,
 setMeters:function(m){Object.assign(ensure().meters,m)},setStage:function(i){var pl=ensure(); pl.stage=i; pl.stageWork=0; pl.stageStart=PL.state.minute; pl.stageCredit=0;}};
})();
