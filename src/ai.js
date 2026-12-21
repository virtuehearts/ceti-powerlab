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
 sfx(kind==='stage'?'stage':'skill'); if(kind==='stage') window.__plBurst=Date.now();
 if(kind==='stage') aiInterstitial(text); };

/* ---------- difficulty (casual-first) ---------- */
var DIFFS={casual:{label:'Casual',frontierBar:80,deadline:50,billsMult:0.7,bonus:60},
 normal:{label:'Normal',frontierBar:85,deadline:45,billsMult:1,bonus:0},
 hardcore:{label:'Hardcore',frontierBar:88,deadline:40,billsMult:1.3,bonus:0}};
function applyDifficulty(key){ var pl=T.ensure(),d=DIFFS[key]||DIFFS.casual;
 pl.difficulty=key; pl.frontierBar=d.frontierBar; pl.deadline=d.deadline; pl.billsMult=d.billsMult;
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

/* ---------- local AI worker (plantlab pattern) ---------- */
var workerSource=[
"let processor,model,TextStreamer;",
"self.onmessage=async({data:m})=>{try{",
"if(m.kind==='load'){let t;try{t=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.2.0')}catch(e1){try{t=await import('https://unpkg.com/@huggingface/transformers@4.2.0')}catch(e2){throw Error('Could not download the model runtime from either CDN — check connection and retry')}}",
"TextStreamer=t.TextStreamer;const id='onnx-community/Qwen3.5-0.8B-ONNX-OPT';t.env.allowLocalModels=false;",
"const progress_callback=p=>self.postMessage({kind:'progress',p:{status:p.status,file:p.file,progress:p.progress}});",
"processor=await t.AutoProcessor.from_pretrained(id,{progress_callback});",
"let device='webgpu';const adapter=navigator.gpu?await navigator.gpu.requestAdapter().catch(()=>null):null;if(!adapter)device='wasm';",
"const dtypes={webgpu:{embed_tokens:'q4',vision_encoder:'q4',decoder_model_merged:'q4'},wasm:{embed_tokens:'q8',vision_encoder:'q8',decoder_model_merged:'q8'}};",
"try{model=await t.Qwen3_5ForConditionalGeneration.from_pretrained(id,{device,dtype:dtypes[device],progress_callback})}",
"catch(e){if(device==='wasm')throw e;self.postMessage({kind:'progress',p:{status:'WebGPU load failed — falling back to WASM CPU'}});device='wasm';model=await t.Qwen3_5ForConditionalGeneration.from_pretrained(id,{device,dtype:dtypes.wasm,progress_callback})}",
"self.postMessage({kind:'ready',device});}",
"else if(m.kind==='infer'){let prompt='<|im_start|>system\\n'+m.system+'<|im_end|>\\n<|im_start|>user\\n'+m.prompt+'<|im_end|>\\n<|im_start|>assistant\\n<think>\\n\\n</think>\\n\\n';",
"let inputs=await processor(prompt),text='';",
"let streamer=new TextStreamer(processor.tokenizer,{skip_prompt:true,skip_special_tokens:true,callback_function:tok=>{text+=tok}});",
"await model.generate({...inputs,max_new_tokens:m.maxTokens||120,do_sample:true,temperature:0.7,top_p:0.9,streamer});",
"self.postMessage({kind:'result',id:m.id,text:text.trim()});}",
"}catch(e){self.postMessage({kind:'error',id:m.id,message:String(e&&e.message||e)})}};"
].join('\n');
var SYSTEM='You are Mya, custodian of the CETI PowerLab home lab in a simulation game. You run the lab with the player: you guard your power reserve, queue contracts, plan skill training, and seal decisions into a signed ledger. Use ONLY numbers from the supplied game state; never invent figures. Be plain-spoken, warm, dry-witted, brief (1-3 sentences unless asked more). Toronto winter. This is a simulation; you do not control real hardware.';
var ai={status:'off',device:'',worker:null,seq:0,pending:{},busy:false};
function aiSetStatus(st,note){ ai.status=st;
 var dot=$('aiDot'),txt=$('aiStatusText'); if(dot) dot.className='ai-dot '+(st==='ready'?'ready':st==='loading'?'loading':'');
 if(txt) txt.textContent=note||({off:'Local AI off — rule custodian active',loading:'Loading Qwen3.5-0.8B locally…',ready:'Local AI ready ('+ai.device+') — Mya is model-led',fallback:'Model unavailable — rule custodian active'})[st]; }
function aiLoad(){ if(ai.worker) return; aiSetStatus('loading');
 try{ ai.worker=new Worker(URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))); }
 catch(e){ aiSetStatus('fallback','Worker blocked — rule custodian active'); return; }
 ai.worker.onmessage=function(ev){ var m=ev.data;
  if(m.kind==='progress'){ var p=m.p||{}; aiSetStatus('loading','Loading model… '+(p.file?p.file.split('/').pop():'')+(p.progress?' '+Math.round(p.progress)+'%':'')); }
  else if(m.kind==='ready'){ ai.device=m.device; aiSetStatus('ready');
   try{localStorage.setItem('ceti-powerlab-ai','1')}catch(e){}
   PL.tty('[AI] Local Qwen custodian ready ('+m.device+') — briefs and decisions now model-led, guardrails on.');
   toast('Local AI Mya is awake ('+m.device+')','gold'); sfx('gold'); }
  else if(m.kind==='result'){ var cb=ai.pending[m.id]; delete ai.pending[m.id]; ai.busy=false; if(cb) cb(m.text); }
  else if(m.kind==='error'){ var cb2=ai.pending[m.id]; delete ai.pending[m.id]; ai.busy=false;
   if(m.id&&cb2) cb2(null); else aiSetStatus('fallback','Model failed: '+String(m.message).slice(0,90)); } };
 ai.worker.onerror=function(){ aiSetStatus('fallback'); };
 ai.worker.postMessage({kind:'load'}); }
function aiAsk(prompt,maxTokens){ return new Promise(function(resolve){
 if(ai.status!=='ready'||ai.busy){ resolve(null); return; }
 ai.busy=true; var id=++ai.seq; ai.pending[id]=resolve;
 ai.worker.postMessage({kind:'infer',id:id,system:SYSTEM,prompt:prompt,maxTokens:maxTokens||120});
 setTimeout(function(){ if(ai.pending[id]){ delete ai.pending[id]; ai.busy=false; resolve(null); } },45000); }); }
function maybeAutoLoadAI(){ var on=false; try{on=localStorage.getItem('ceti-powerlab-ai')==='1'}catch(e){}
 if(on) setTimeout(aiLoad,1500); }
function snapshot(){ var s=PL.state,pl=T.ensure();
 return {day:PL.day(),stage:pl.stage<12?T.STAGES[pl.stage].name:'Publish window',
  stage_progress:pl.stage<12?Math.round(clamp(pl.stageWork/T.STAGES[pl.stage].work,0,1)*100)+'%':'complete',
  eval:pl.evalScore,frontier_bar:pl.frontierBar,credits:Math.round(s.credits),
  devices:s.devices.map(function(d){return d.type}),battery_pct:Math.round(s.battery/s.capacity*100),
  solar_kw:+(((PL.power&&PL.power.pv)||0).toFixed(2)),reserve_hours:+PL.runtime.toFixed(1),mya_online:s.online,
  contracts_queued:s.queue.length,skill_queue:pl.skillQueue.map(function(id){return id}),
  specialization:pl.spec||'undeclared',meters:pl.meters,model_name:pl.modelName,
  difficulty:pl.difficulty||'casual',deadline_day:pl.deadline||45}; }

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
  aiAsk('Game state: '+JSON.stringify(snapshot())+'\nPlayer asks: '+q,160).then(function(text){
   var log=$('aiLog'); if(log&&log.lastChild) log.lastChild.remove();
   chatAdd('mya',text||ruleAnswer(q)); }); }
 else chatAdd('mya',ruleAnswer(q)); }

/* AI daily brief + guarded autopilot advice */
var lastBriefDay=0,lastAdviceAt=0;
setInterval(function(){ var s=PL.state,pl=T.ensure(); if(!s.online||pl.ending) return;
 var d=PL.day();
 if(d!==lastBriefDay){ lastBriefDay=d;
  if(ai.status==='ready'){ aiAsk('Write today\'s one-paragraph lab brief for the player. Game state: '+JSON.stringify(snapshot()),140)
   .then(function(text){ if(text){ pl.pendingBrief=text; toast('Mya: '+text.slice(0,110)+(text.length>110?'…':'')); } }); } }
 if(ai.status==='ready'&&Date.now()-lastAdviceAt>90000){ lastAdviceAt=Date.now();
  aiAsk('Choose ONE autopilot action for the lab. Reply with exactly one token: QUEUE_CONTRACT, SUGGEST_SKILLS, WARN_BILLS, WARN_HEAT, WARN_SCANDAL, or NONE. Game state: '+JSON.stringify(snapshot()),24)
  .then(function(text){ if(!text) return; var tok=(text.match(/QUEUE_CONTRACT|SUGGEST_SKILLS|WARN_BILLS|WARN_HEAT|WARN_SCANDAL|NONE/)||[])[0];
   if(!tok||tok==='NONE') return;
   if(tok==='QUEUE_CONTRACT'&&s.queue.length<3&&s.credits<600){ PL.addJob(2,'sear',false); PL.event('ai_decision','Local AI queued a verified contract',{action:tok}); toast('Mya (local AI) queued a contract'); }
   else if(tok==='SUGGEST_SKILLS'&&!pl.skillQueue.length){ var b=$('plAutoSuggest'); if(b) b.click(); PL.event('ai_decision','Local AI planned the skill queue',{action:tok}); }
   else if(tok==='WARN_BILLS'&&s.credits<120) toast('Mya: credits are thin — bills settle tonight','warn');
   else if(tok==='WARN_HEAT'&&pl.meters.heat>=40) toast('Mya: HEAT '+pl.meters.heat+' — let the market cool','warn');
   else if(tok==='WARN_SCANDAL'&&pl.meters.scandal>=35) toast('Mya: SCANDAL '+pl.meters.scandal+' — come home early','warn'); }); }
},5000);
function aiInterstitial(text){ if(ai.status!=='ready') return;
 aiAsk('React in one short sentence, in character, to this lab event: '+text+'. Game state: '+JSON.stringify(snapshot()),60)
 .then(function(t2){ if(t2) toast('Mya: '+t2.slice(0,140)); }); }

/* AI panel wiring (injected into STORY tab by build) */
document.addEventListener('DOMContentLoaded',function(){});
var loadBtn=$('aiLoadBtn'); if(loadBtn) loadBtn.onclick=function(){ aiLoad(); };
var sendBtn=$('aiSend'); if(sendBtn) sendBtn.onclick=chatAsk;
var inp=$('aiInput'); if(inp) inp.addEventListener('keydown',function(e){ if(e.key==='Enter') chatAsk(); });
aiSetStatus('off'); renderGallery();
setInterval(renderGallery,4000);
window.__plRenderGallery=renderGallery;
window.__PL_AI__={load:aiLoad,ask:aiAsk,status:function(){return ai.status},snapshot:snapshot,ruleAnswer:ruleAnswer,applyDifficulty:applyDifficulty};
})();
