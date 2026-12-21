/* CETI: PowerLab v1.1 — Local AI Mya + casual polish.
   Mya is run by a local model: Qwen3.5-0.8B in a Web Worker
   (transformers.js, WebGPU with WASM fallback — the plantlab pattern).
   The model writes her briefs, answers chat, and proposes autopilot
   actions; deterministic guardrails validate every action before it
   touches the sim, and a rule custodian covers devices where the
   model cannot load. The game is fully playable without the model. */
(function(){
'use strict';
var PL=window.__POWERLAB,T=window.__PL_TEST__; if(!PL||!T) return;
var $=function(id){return document.getElementById(id)};
var clamp=function(x,a,b){return Math.max(a,Math.min(b,x))};

/* ---------- toasts + tiny synth SFX ---------- */
var toastHost=document.createElement('div'); toastHost.className='toasts'; document.body.append(toastHost);
var actx=null;
function sfx(kind){ try{ actx=actx||new (window.AudioContext||window.webkitAudioContext)();
 var t=actx.currentTime, notes={stage:[523,659,784],skill:[880,1175],warn:[220,196],gold:[784,988,1175,1568],click:[660]}[kind]||[660];
 notes.forEach(function(f,i){ var o=actx.createOscillator(),gn=actx.createGain();
  o.type='triangle'; o.frequency.value=f; gn.gain.setValueAtTime(0.06,t+i*0.07);
  gn.gain.exponentialRampToValueAtTime(0.001,t+i*0.07+0.25);
  o.connect(gn); gn.connect(actx.destination); o.start(t+i*0.07); o.stop(t+i*0.07+0.3); }); }catch(e){} }
function toast(text,cls){ var d=document.createElement('div'); d.className='toast '+(cls||'');
 d.textContent=text; toastHost.append(d); setTimeout(function(){d.remove()},5200); }
window.__plCelebrate=function(kind,text){ toast((kind==='stage'?'⬢ ':'✦ ')+text, kind==='stage'?'gold':'');
 floatText((kind==='stage'?'⬢ ':'✦ ')+text, kind==='stage'?'gold':'');
 sfx(kind==='stage'?'stage':'skill'); if(kind==='stage') window.__plBurst=Date.now();
 if(kind==='stage') aiInterstitial(text); };

/* ---------- game feel: floating rewards, day banner, ambient pad ---------- */
function floatText(text,cls){ var host=$('glLabels')||document.body;
 var d=document.createElement('div'); d.className='float-text '+(cls||''); d.textContent=text;
 d.style.left=(38+Math.random()*24)+'%'; d.style.top=(30+Math.random()*18)+'%';
 host.append(d); setTimeout(function(){d.remove()},2400); }
window.__plFloat=floatText;
var dayBannerEl=null;
window.__plDayBanner=function(day){ if(!dayBannerEl){ dayBannerEl=document.createElement('div'); dayBannerEl.className='day-banner'; document.body.append(dayBannerEl); }
 var wt=['CLEAR −4°','OVERCAST −2°','SNOWSTORM −12°','BROKEN CLOUD −8°','CLEAR −6°','HEAVY SNOW −11°','CLEAR −5°'];
 var s=PL.state; dayBannerEl.textContent='DAY '+day+' · TORONTO · '+(wt[s.weatherIndex%7]||'');
 dayBannerEl.classList.remove('show'); void dayBannerEl.offsetWidth; dayBannerEl.classList.add('show');
 setTimeout(function(){dayBannerEl.classList.remove('show')},2600); };
var musicOn=false,musicNodes=[];
function musicToggle(){ try{ actx=actx||new (window.AudioContext||window.webkitAudioContext)();
 if(musicOn){ musicNodes.forEach(function(n){try{n.stop()}catch(e){}}); musicNodes=[]; musicOn=false; return false; }
 var master=actx.createGain(); master.gain.value=0.035; master.connect(actx.destination); musicNodes.push(master);
 [110,164.8,220,261.6].forEach(function(f,i){ var o=actx.createOscillator(); o.type='sine'; o.frequency.value=f;
  var gn=actx.createGain(); gn.gain.value=0.5/(i+1);
  var lfo=actx.createOscillator(); lfo.frequency.value=0.05+i*0.03; var lg=actx.createGain(); lg.gain.value=0.18;
  lfo.connect(lg); lg.connect(gn.gain); o.connect(gn); gn.connect(master); o.start(); lfo.start(); musicNodes.push(o,lfo); });
 musicOn=true; return true; }catch(e){ return false; } }
window.__plMusicToggle=musicToggle;

/* ---------- difficulty (casual-first) ---------- */
var DIFFS={casual:{label:'Casual',frontierBar:75,deadline:60,billsMult:0.5,bonus:150,workMult:0.9,raidHeat:60,raidChance:0.35},
 normal:{label:'Normal',frontierBar:82,deadline:50,billsMult:0.85,bonus:40,workMult:1,raidHeat:55,raidChance:0.4},
 hardcore:{label:'Hardcore',frontierBar:88,deadline:40,billsMult:1.3,bonus:0,workMult:1,raidHeat:50,raidChance:0.45}};
function applyDifficulty(key){ var pl=T.ensure(),d=DIFFS[key]||DIFFS.casual;
 pl.difficulty=key; pl.frontierBar=d.frontierBar; pl.deadline=d.deadline; pl.billsMult=d.billsMult; pl.workMult=d.workMult; pl.raidHeat=d.raidHeat; pl.raidChance=d.raidChance;
 try{localStorage.setItem('ceti-powerlab-difficulty',key)}catch(e){} }
var bootBtn=$('bootBtn');
if(bootBtn) bootBtn.addEventListener('click',function(){ var s=PL.state,pl=T.ensure();
 var key='casual'; try{key=localStorage.getItem('ceti-powerlab-difficulty')||'casual'}catch(e){}
 var fresh=(pl.stage===0&&s.minute<=430&&!pl.scenesDone.ch1);
 applyDifficulty(key);
 if(fresh&&DIFFS[key].bonus) s.credits+=DIFFS[key].bonus;
 setTimeout(maybeAwayModal,600); maybeAutoLoadAI(); });

/* ---------- while-you-were-away modal ---------- */
function maybeAwayModal(){ var pl=T.ensure(); if(!pl.awaySummary) return;
 var a=pl.awaySummary; pl.awaySummary=null;
 var m=document.createElement('div'); m.className='away-modal';
 m.innerHTML='<div class="away-card"><h3>While you were away</h3><p>Mya kept the lab running.</p>'+
  '<p>Skills trained: <b>'+(a.trained.length?a.trained.join(', '):'queue advanced')+'</b><br>Pipeline: <b>'+a.stage+'</b><br>Day <b>'+a.day+'</b> · Credits <b>'+a.credits+'</b></p>'+
  '<button type="button">Back to the lab</button></div>';
 m.querySelector('button').onclick=function(){m.remove()};
 document.body.append(m); }

/* ---------- ending gallery (meta collection) ---------- */
function renderGallery(){ var host=$('endingGallery'); if(!host) return;
 var coll={}; try{coll=JSON.parse(localStorage.getItem('ceti-powerlab-endings')||'{}')}catch(e){}
 var ART=window.__PL_ART||{};
 host.innerHTML=Object.keys(T.ENDINGS).map(function(id){ var e=T.ENDINGS[id],got=coll[id];
  return '<div class="ending-card '+(got?'':'locked')+'"><img src="'+(ART[e.art]||'')+'" alt="">'+
   '<div class="ec-body"><b>'+(got?e.title:'???')+'</b><span>'+(got?('Eval '+(got.eval==null?'—':got.eval)+' · Day '+got.day+' · '+got.model):'Not reached yet')+'</span></div></div>';}).join(''); }

/* ---------- local AI: wllama + custodian LoRA (Mya04 pattern) ---------- */
var AI_URLS={base:'https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/6ab461498e2023f6e3c1baea90a8f0fe38ab64d0/Qwen3.5-0.8B-Q4_K_M.gguf',
 lora:'https://huggingface.co/virtuehearts/ceti-powerlab-custodian-lora/resolve/main/custodian.gguf',
 esm:'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.0.0/esm/index.js',
 wasm:'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.0.0/esm/wasm/wllama.wasm'};
try{var ov=JSON.parse(localStorage.getItem('ceti-powerlab-ai-urls')||'null'); if(ov) Object.assign(AI_URLS,ov);}catch(e){}
var workerSource=[
"let wllama=null,device='WASM CPU';",
"const post=(kind,obj)=>self.postMessage(Object.assign({kind},obj||{}));",
"async function load(m){",
" const {Wllama}=await import(m.esm);",
" let useGPU=false; try{ if(navigator.gpu){ const ad=await navigator.gpu.requestAdapter(); useGPU=!!ad; } }catch(e){ useGPU=false; }",
" let lastPct=-1;",
" const opts={n_ctx:1024,n_threads:2,n_gpu_layers:useGPU?99999:0,progressCallback({loaded,total}){ if(!total) return; const pct=Math.round(loaded/total*100); if(pct!==lastPct){ lastPct=pct; post('progress',{pct}); } }};",
" const make=()=>{ const w=new Wllama({default:m.wasm},{allowOffline:true,suppressNativeLog:true}); w.setCompat('default'); return w; };",
" const loadUrl=async(gpu)=>{ wllama=make(); await wllama.loadModelFromUrl({url:m.base,loraUrls:[m.lora]},Object.assign({},opts,{n_gpu_layers:gpu?99999:0})); };",
" const loadBlobs=async(gpu)=>{ post('progress',{note:'Storage full — loading without cache'});",
"  const fetchBlob=async(u)=>{ const r=await fetch(u); if(!r.ok) throw new Error('download failed '+r.status); return await r.blob(); };",
"  const baseBlob=await fetchBlob(m.base); post('progress',{pct:80}); const loraBlob=await fetchBlob(m.lora); post('progress',{pct:92});",
"  wllama=make(); await wllama.loadModel([baseBlob],Object.assign({},opts,{n_gpu_layers:gpu?99999:0,lora_adapters:[{blob:loraBlob,scale:1}]})); };",
" try{ await loadUrl(useGPU); }",
" catch(err){ const msg=String(err&&err.message||err);",
"  if(/storage|quota|write past/i.test(msg)){ await loadBlobs(useGPU); }",
"  else if(useGPU){ post('progress',{note:'WebGPU load failed — retrying on WASM CPU'}); useGPU=false;",
"   try{ await loadUrl(false); }catch(err2){ if(/storage|quota|write past/i.test(String(err2&&err2.message||err2))) await loadBlobs(false); else throw err2; } }",
"  else throw err; }",
" device=useGPU?'WebGPU':'WASM CPU'; post('ready',{device}); }",
"async function gen(m){ if(!wllama) throw new Error('model not loaded');",
" const stream=await wllama.createChatCompletion({messages:[{role:'system',content:m.system},{role:'user',content:m.prompt}],stream:true,max_tokens:m.maxTokens||120,temperature:m.temperature==null?0.5:m.temperature,chat_template_kwargs:{enable_thinking:false}});",
" let text=''; for await (const chunk of stream){ const d=chunk.choices&&chunk.choices[0]&&chunk.choices[0].delta&&chunk.choices[0].delta.content; if(d){ text+=d; post('token',{id:m.id,text:d}); } }",
" post('result',{id:m.id,text:text.trim()}); }",
"self.onmessage=async({data:m})=>{ try{ if(m.kind==='load') await load(m); else if(m.kind==='infer') await gen(m); }",
" catch(e){ post('error',{id:m.id,phase:m.kind,message:String(e&&e.message||e)}); } };"
].join('\n');
var SYSTEM='You are Mya, the custodian AI of CETI: PowerLab, a Toronto home lab training a frontier 8-billion-parameter model over a 30-day winter campaign. You run the lab with the sysop: you guard your own power reserve, queue contracts, watch the training pipeline, and seal every decision into a signed ledger. Voice: plain-spoken, warm, dry wit, never breaks character, no hype-speak. Rules: reply in 1-3 short sentences unless asked a direct question (then up to 4). Use only numbers given in the STATE block — never invent figures, prices, or events not present. Name the single most important thing first. End with one concrete suggestion when advice is useful. You disapprove of Night Market deals on the record but report them honestly. Credits, watts and eval scores in this game are simulated; never present them as real-world facts.';
var ai={status:'off',device:'',worker:null,seq:0,pending:{},busy:false,gens:0,stalls:0,streamCb:null};
function aiSetStatus(st,note){ ai.status=st;
 var dot=$('aiDot'),txt=$('aiStatusText'); if(dot) dot.className='ai-dot '+(st==='ready'?'ready':st==='loading'?'loading':'');
 if(txt) txt.textContent=note||({off:'Local AI off — rule custodian active',loading:'Loading Qwen3.5-0.8B + custodian LoRA…',ready:'Local AI ready ('+ai.device+' · custodian LoRA) — Mya is model-led',fallback:'Model unavailable — rule custodian active'})[st];
 if(window.__plAiBtnLabel) __plAiBtnLabel(); }
function aiSpawnWorker(){ var w=new Worker(URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'})),{type:'module'});
 w.onmessage=function(ev){ var m=ev.data;
  if(m.kind==='progress'){ aiSetStatus('loading', m.note||('Downloading local model… '+(m.pct!=null?m.pct+'%':''))); }
  else if(m.kind==='ready'){ ai.device=m.device; aiSetStatus('ready');
   try{localStorage.setItem('ceti-powerlab-ai','1')}catch(e){}
   PL.tty('[AI] Custodian LoRA ready ('+m.device+') — briefs and decisions now model-led, grounding gate on.');
   toast('Local AI Mya is awake ('+m.device+', custodian LoRA)','gold'); sfx('gold'); }
  else if(m.kind==='token'){ if(ai.streamCb) ai.streamCb(m.text); }
  else if(m.kind==='result'){ var cb=ai.pending[m.id]; delete ai.pending[m.id]; ai.busy=false; ai.gens++; if(cb) cb(m.text);
   if(ai.gens>=25){ ai.gens=0; aiRecycle('proactive refresh'); } }
  else if(m.kind==='error'){ var cb2=ai.pending[m.id]; delete ai.pending[m.id]; ai.busy=false;
   if(m.id&&cb2) cb2(null); else aiSetStatus('fallback','Model failed: '+String(m.message).slice(0,90)); } };
 w.onerror=function(){ aiSetStatus('fallback'); };
 return w; }
function aiRecycle(why){ if(ai.worker){ try{ai.worker.terminate()}catch(e){} }
 ai.worker=aiSpawnWorker(); aiSetStatus('loading','Restarting local model ('+why+')…');
 ai.worker.postMessage({kind:'load',base:AI_URLS.base,lora:AI_URLS.lora,esm:AI_URLS.esm,wasm:AI_URLS.wasm});
 setTimeout(function(){ if(ai.status==='loading'){ aiSetStatus('fallback','Model restart stalled — rule custodian active'); } },360000); }
function aiLoad(){ if(ai.worker&&(ai.status==='loading'||ai.status==='ready')) return; if(!ai.worker) ai.worker=aiSpawnWorker();
 aiSetStatus('loading');
 ai.worker.postMessage({kind:'load',base:AI_URLS.base,lora:AI_URLS.lora,esm:AI_URLS.esm,wasm:AI_URLS.wasm});
 setTimeout(function(){ if(ai.status==='loading'){ ai.stalls++;
  if(ai.stalls<2) aiRecycle('load watchdog'); else aiSetStatus('fallback','Model load stalled — rule custodian active'); } },360000); }
function aiWaitReady(ms){ return new Promise(function(resolve){ var t0=Date.now();
 (function poll(){ if(ai.status==='ready'&&!ai.busy) return resolve(true);
  if(ai.status==='fallback'||ai.status==='off'||Date.now()-t0>ms) return resolve(false);
  setTimeout(poll,1000); })(); }); }
function aiAskRaw(prompt,maxTokens,temperature,onToken){ return aiWaitReady(180000).then(function(ok){
 if(!ok) return null;
 return new Promise(function(resolve){
 ai.busy=true; var id=++ai.seq; ai.pending[id]=resolve;
 var lastToken=Date.now(), started=Date.now();
 ai.streamCb=function(tok){ lastToken=Date.now(); if(onToken) onToken(tok); };
 ai.worker.postMessage({kind:'infer',id:id,system:SYSTEM,prompt:prompt,maxTokens:maxTokens||120,temperature:temperature});
 var wd=setInterval(function(){ if(!ai.pending[id]){ clearInterval(wd); return; }
  if(Date.now()-lastToken>180000||Date.now()-started>420000){ clearInterval(wd);
   delete ai.pending[id]; ai.busy=false; ai.streamCb=null;
   ai.stalls++; if(ai.stalls<2) aiRecycle('generation watchdog'); else aiSetStatus('fallback','Model stalled twice — rule custodian active');
   resolve(null); } },3000); }); }); }
/* grounding gate: cited numbers must come from STATE or game constants */
var GATE_CONSTANTS=[0,1,2,3,4,5,6,7,8,9,10,11,12,16,20,24,30,31,33,35,40,45,50,60,80,85,88,90,100,120,150,200,240,400,480,800,1000];
function gateNumbers(text){ return (String(text).match(/-?\d+(?:\.\d+)?/g)||[]).map(Number); }
function gateCheck(reply,stateText){ var base=gateNumbers(stateText);
 var allowed=base.concat(GATE_CONSTANTS);
 base.forEach(function(a){ base.forEach(function(b){ allowed.push(a+b); allowed.push(Math.abs(a-b)); }); });
 return gateNumbers(reply).filter(function(n){ return !allowed.some(function(a){ return Math.abs(n-a)<0.051; }); }); }
function fixVocative(text){ var name=(PL.state&&PL.state.playerName)||'Jero';
 return String(text).replace(/\b(undefined|NaN|null)\b/g,'').replace(/\s{2,}/g,' ').replace(/\s+([,.;])/g,'$1')
  .replace(/^(Morning|Evening|Day \d+|Hello|Hi),? [A-Z][a-z]+\./, function(m,p1){ return p1+', '+name+'.'; })
  .replace(/\b(Morning|Evening), [A-Z][a-z]+\b/, function(m,p1){ return p1+', '+name; }); }
function aiAsk(prompt,maxTokens,onToken){ var stateText=prompt;
 return aiAskRaw(prompt,maxTokens,0.5,onToken).then(function(text){
  if(!text) return null;
  var bad=gateCheck(text,stateText);
  if(!bad.length) return fixVocative(text);
  PL.tty('[AI] grounding gate rejected ungrounded figures ('+bad.join(', ')+') — regenerating once.');
  return aiAskRaw(prompt,maxTokens,0.25,null).then(function(t2){
   if(t2&&!gateCheck(t2,stateText).length) return fixVocative(t2);
   var figs=gateNumbers(stateText).filter(function(n,i,a){return a.indexOf(n)===i}).join(', ');
   return aiAskRaw(prompt+' Use only these figures: '+figs+'.',maxTokens,0.1,null).then(function(t3){
    if(t3&&!gateCheck(t3,stateText).length) return fixVocative(t3);
    PL.tty('[AI] grounding gate held — rule custodian answers instead.');
    return null; }); }); }); }
function maybeAutoLoadAI(){ var off=false; try{off=localStorage.getItem('ceti-powerlab-ai')==='0'}catch(e){}
 if(off){ aiSetStatus('off'); return; }
 setTimeout(function(){ aiLoad(); aiSetStatus('loading','Local AI auto-loading in the background — Mya answers from rules until ready…'); },1200); }
function stateBlock(){ var s=PL.state,pl=T.ensure();
 var st=pl.stage<12?T.STAGES[pl.stage]:null;
 var skills=Object.keys(pl.skills).filter(function(id){return pl.skills[id]>0}).map(function(id){return T.SKILLS? id:id;});
 var skillNames={power:'Power Systems',scheduling:'Scheduling',data:'Data Curation',synth:'Synthetic Data',pretrain:'Pretraining',checkpoint:'Checkpointing',sft:'SFT Craft',dpo:'Preference Tuning',eval:'Eval Craft',redteam:'Red Teaming',quant:'Quantization',homelab:'Homelab Operations',thermal:'Thermal Management',distill:'Distillation',release:'Release Engineering',bond:'Custodian Bond'};
 var skillStr=Object.keys(pl.skills).filter(function(id){return pl.skills[id]>0}).map(function(id){return (skillNames[id]||id)+pl.skills[id]}).join(',')||'none';
 var queueStr=pl.skillQueue.length?pl.skillQueue.map(function(id){return skillNames[id]||id}).join(','):'empty';
 var loss=st?(5.5-pl.stage*0.35-Math.max(0,((pl.qualities||[]).reduce(function(a,b){return a+b},0)/Math.max(1,(pl.qualities||[]).length)-50))*0.008).toFixed(2):'1.50';
 var contracts=s.queue.length?s.queue.map(function(j){return j.kind||'contract'}).join(','):'none';
 return 'STATE sysop='+((s.playerName)||'Jero')+' day='+PL.day()+' stage='+(st?st.name:'Publish Window')+' ('+(Math.min(pl.stage+1,12))+'/12) work='+(st?Math.round(clamp(pl.stageWork/st.work,0,1)*100):100)+'% gate='+(st?(((s.minute-pl.stageStart+pl.stageCredit)/1440).toFixed(1)+'/'+st.minDays+'d'):'1.0/1d')+' rate='+Math.round(T.stageRate(s))+'/h eval='+(pl.evalScore==null?'—':pl.evalScore)+' credits='+Math.round(s.credits)+' bills='+T.dailyBills(s)+'/day devices='+s.devices.map(function(d){return d.type}).join('+')+' battery='+(s.battery/1000).toFixed(1)+'/'+(s.capacity/1000).toFixed(1)+'kWh reserve='+Math.round(s.reserve)+'h runtime='+PL.runtime.toFixed(1)+'h solar='+(((PL.power&&PL.power.pv)||0).toFixed(1))+'kW temp='+Math.round(s.temp)+'C mode='+s.mode+' online='+(s.online?'yes':'no')+' skills:'+skillStr+' queue:['+queueStr+'] spec='+(pl.spec||'undeclared')+' dataQ='+Math.round(pl.dataQ)+' loss='+loss+' meters rigor='+pl.meters.rigor+' open='+pl.meters.open+' hype='+pl.meters.hype+' auto='+pl.meters.auto+' bond='+pl.meters.bond+' control='+pl.meters.control+' heat='+pl.meters.heat+' scandal='+pl.meters.scandal+' contracts=['+contracts+'] incidents='+pl.incidents+' market='+(pl.market?'open':'closed')+' weather='+(['clear and −4','overcast and −2','snowstorm and −12','broken cloud and −8','clear and −6','heavy snow and −11','clear and −5'][(s.weatherIndex||0)%7]); }
function snapshot(){ var s=PL.state,pl=T.ensure();
 return {day:PL.day(),stage:pl.stage<12?T.STAGES[pl.stage].name:'Publish window',eval:pl.evalScore,credits:Math.round(s.credits),battery_pct:Math.round(s.battery/s.capacity*100),solar_kw:+(((PL.power&&PL.power.pv)||0).toFixed(2)),reserve_hours:+PL.runtime.toFixed(1),meters:pl.meters}; }

/* rule-custodian fallback answers (real numbers, no model needed) */
function ruleAnswer(q){ var s=PL.state,pl=T.ensure(),st=snapshot(); q=q.toLowerCase();
 if(/stage|pipeline|progress|train/.test(q)) return 'We are on '+st.stage+' ('+st.stage_progress+'). '+(T.stageRate(s)>0?'The rack is feeding it.':'It is stalled — check power in the LAB tab.');
 if(/credit|money|bill|afford/.test(q)) return 'Credits: '+st.credits+'. Bills settle daily and scale with the rack. Contracts in MARKET keep us ahead of them.';
 if(/skill|queue|special/.test(q)) return pl.skillQueue.length?('Training queue: '+pl.skillQueue.join(' → ')+'. It runs while you sleep.'):'The skill queue is empty. Open SKILLS and queue training — or tap my suggested queue.';
 if(/market|broker|heat|black/.test(q)) return 'HEAT is '+pl.meters.heat+'. The Night Market pays well and bills you later. At 50 the raids start rolling dice. My disapproval is on the record.';
 if(/scandal|party|clinic/.test(q)) return 'SCANDAL is '+pl.meters.scandal+' of 80. At 80 this stops being a model story. Come home early, '+s.name+'.';
 if(/ending|win|publish|frontier/.test(q)) return 'Beat the frontier bar of '+pl.frontierBar+' on the eval gauntlet with clean books and we take Millionaire Inventor. The buyout, the clinic and the bills are the other doors.';
 if(/battery|power|solar|reserve/.test(q)) return 'Battery '+st.battery_pct+'%, solar '+st.solar_kw+' kW, my reserve holds '+st.reserve_hours+' hours. Research eats only what is above my reserve. That was the deal.';
 return 'Day '+st.day+', '+st.stage+' at '+st.stage_progress+', '+st.credits+' credits. Ask me about the pipeline, skills, bills, the market — or enable my local model above and I will answer properly.'; }

/* chat UI */
function chatAdd(who,text){ var log=$('aiLog'); if(!log) return;
 var d=document.createElement('div'); d.className='ai-msg'+(who==='you'?' you':'');
 d.innerHTML='<b>'+(who==='you'?PL.state.name:'MYA')+'</b> '; d.append(document.createTextNode(text));
 log.append(d); log.scrollTop=log.scrollHeight; }
function chatAsk(){ var inp=$('aiInput'); var q=inp.value.trim(); if(!q) return; inp.value='';
 chatAdd('you',q);
 if(ai.status==='ready'){ chatAdd('mya','…');
  aiAsk(stateBlock()+'\nTASK: '+q,160).then(function(text){
   var log=$('aiLog'); if(log&&log.lastChild) log.lastChild.remove();
   chatAdd('mya',text||ruleAnswer(q)); }); }
 else chatAdd('mya',ruleAnswer(q)); }

/* AI daily brief + guarded autopilot advice */
var lastBriefDay=0,lastAdviceAt=0;
setInterval(function(){ var s=PL.state,pl=T.ensure(); if(!s.online||pl.ending) return;
 var d=PL.day();
 if(d!==lastBriefDay){ lastBriefDay=d;
  if(ai.status==='ready'){ aiAsk(stateBlock()+'\nTASK: Daily brief.',140)
   .then(function(text){ if(text){ pl.pendingBrief=text; toast('Mya: '+text.slice(0,110)+(text.length>110?'…':'')); } }); } }
 if(ai.status==='ready'&&Date.now()-lastAdviceAt>90000){ lastAdviceAt=Date.now();
  aiAsk(stateBlock()+'\nTASK: Choose one autopilot action. Reply with exactly one token: QUEUE_CONTRACT, SUGGEST_SKILLS, WARN_BILLS, WARN_HEAT, WARN_SCANDAL, or NONE.',24)
  .then(function(text){ if(!text) return; var tok=(text.match(/QUEUE_CONTRACT|SUGGEST_SKILLS|WARN_BILLS|WARN_HEAT|WARN_SCANDAL|NONE/)||[])[0];
   if(!tok||tok==='NONE') return;
   if(tok==='QUEUE_CONTRACT'&&s.queue.length<3&&s.credits<600){ PL.addJob(2,'sear',false); PL.event('ai_decision','Local AI queued a verified contract',{action:tok}); toast('Mya (local AI) queued a contract'); }
   else if(tok==='SUGGEST_SKILLS'&&!pl.skillQueue.length){ var b=$('plAutoSuggest'); if(b) b.click(); PL.event('ai_decision','Local AI planned the skill queue',{action:tok}); }
   else if(tok==='WARN_BILLS'&&s.credits<120) toast('Mya: credits are thin — bills settle tonight','warn');
   else if(tok==='WARN_HEAT'&&pl.meters.heat>=40) toast('Mya: HEAT '+pl.meters.heat+' — let the market cool','warn');
   else if(tok==='WARN_SCANDAL'&&pl.meters.scandal>=35) toast('Mya: SCANDAL '+pl.meters.scandal+' — come home early','warn'); }); }
},5000);
function aiInterstitial(text){ if(ai.status!=='ready') return;
 aiAsk(stateBlock()+'\nTASK: '+text+'. React.',60)
 .then(function(t2){ if(t2) toast('Mya: '+t2.slice(0,140)); }); }

/* AI panel wiring (injected into STORY tab by build) */
document.addEventListener('DOMContentLoaded',function(){});
var loadBtn=$('aiLoadBtn');
function aiBtnLabel(){ if(!loadBtn) return; window.__plAiBtnLabel=aiBtnLabel;
 loadBtn.textContent=(ai.status==='ready'||ai.status==='loading')?'Turn Local AI off':'Enable Local AI Mya (~0.5 GB, one-time)'; }
if(loadBtn) loadBtn.onclick=function(){
 if(ai.status==='ready'||ai.status==='loading'){ if(ai.worker){ try{ai.worker.terminate()}catch(e){} ai.worker=null; }
  try{localStorage.setItem('ceti-powerlab-ai','0')}catch(e){}
  aiSetStatus('off'); aiBtnLabel(); PL.tty('[AI] Local model off — rule custodian active.'); }
 else { try{localStorage.setItem('ceti-powerlab-ai','1')}catch(e){} aiLoad(); aiBtnLabel(); } };
var sendBtn=$('aiSend'); if(sendBtn) sendBtn.onclick=chatAsk;
var inp=$('aiInput'); if(inp) inp.addEventListener('keydown',function(e){ if(e.key==='Enter') chatAsk(); });
aiSetStatus('off','Local AI auto-loads when the run starts — rule custodian answers meanwhile'); aiBtnLabel(); renderGallery();
setInterval(renderGallery,4000);
window.__plRenderGallery=renderGallery;
window.__PL_AI__={load:aiLoad,ask:aiAsk,status:function(){return ai.status},snapshot:snapshot,ruleAnswer:ruleAnswer,applyDifficulty:applyDifficulty,stateBlock:stateBlock,gateCheck:gateCheck,gens:function(){return ai.gens},busy:function(){return ai.busy}};
})();
