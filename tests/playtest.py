#!/usr/bin/env python3
"""CETI: PowerLab playtest — drives the real page in Chromium.
Proves: boot/VN flow, skill queue, 33-day calendar floor, full campaign
to an ending, ending matrix, ledger verify, offline training, phone UI.
"""
import json, os, pathlib, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
PORT = 8907
DEFAULT_CHROME = pathlib.Path.home() / ".cache/ms-playwright/chromium-1248/chrome-linux64/chrome"
CHROME = os.environ.get("POWERLAB_CHROME") or (str(DEFAULT_CHROME) if DEFAULT_CHROME.exists() else None)

server = subprocess.Popen(
    [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.2)

from playwright.sync_api import sync_playwright

results = {}
def check(name, ok, detail=""):
    results[name] = {"ok": bool(ok), "detail": str(detail)}
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.set_default_timeout(180000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    page.wait_for_timeout(800)
    page.screenshot(path=str(SHOTS / "boot.png"))
    check("boot shows CETI: PowerLab", "CETI: PowerLab" in page.content())
    check("default character name is Jero", page.eval_on_selector("#callsign", "e=>e.value") == "Jero")
    check("no page errors on load", not errors, errors[:3])

    # enter game
    page.eval_on_selector("#bootBtn", "e=>e.click()")
    try:
        page.wait_for_function("()=>window.__plVn && window.__plVn.isOpen()", timeout=15000)
        vn_open = True
    except Exception:
        vn_open = page.eval_on_selector("#vnOverlay", "e=>!e.classList.contains('hide')")
    check("Chapter 1 VN opens on start", vn_open)
    page.screenshot(path=str(SHOTS / "vn-ch1.png"))

    def vn_resolve(prefer=0):
        """Advance VN lines and click choices (prefer index) until closed."""
        for _ in range(40):
            if page.eval_on_selector("#endOverlay", "e=>!e.classList.contains('hide')"):
                return True
            open_ = page.eval_on_selector("#vnOverlay", "e=>!e.classList.contains('hide')")
            if not open_:
                return True
            choices = page.query_selector_all("#vnChoices button")
            inputs = page.query_selector_all("#vnChoices input")
            if inputs:
                page.eval_on_selector("#vnChoices button", "e=>e.click()")
            elif choices:
                labels = [c.inner_text() for c in choices]
                pick = 0
                for want in ["Refuse", "Home early", "build clean", "Open weights", "Open notebook", "Curate by hand", "Data Alchemist", "Your reserve", "Roll back", "All of it"]:
                    hit = [i for i, l in enumerate(labels) if want.lower() in l.lower()]
                    if hit:
                        pick = hit[0]; break
                choices[pick].evaluate("e=>e.click()")
            else:
                page.eval_on_selector("#vnOverlay", "e=>e.click()")
            page.wait_for_timeout(70)
        return False

    check("VN chapter 1 resolves", vn_resolve(0))
    meters = page.evaluate("()=>window.__PL_TEST__.ensure().meters")
    check("choice moved meters (open notebook)", meters["open"] >= 60, meters)

    # v1.1 tabs: six screens, panels re-homed
    tabs = page.evaluate("""()=>{const out={}; document.querySelectorAll('.tabbar button').forEach(b=>out[b.dataset.tab]=b.textContent.trim());
      return {tabs:Object.keys(out), labPanels:document.querySelectorAll('#tab-lab .panel').length,
      skillsPanels:document.querySelectorAll('#tab-skills .panel').length,
      storyPanels:document.querySelectorAll('#tab-story .panel').length,
      objective:!!document.getElementById('objectiveBar'),
      frontierBar:window.__PL_TEST__.ensure().frontierBar};}""")
    check("six tab screens with re-homed panels", len(tabs["tabs"]) == 6 and tabs["labPanels"] >= 3 and tabs["skillsPanels"] == 2 and tabs["storyPanels"] >= 2, tabs)
    check("objective bar present; casual difficulty applied (bar 75)", tabs["objective"] and tabs["frontierBar"] == 75, tabs)
    px = page.evaluate("""async()=>{const c=document.getElementById('worldGL');
      const grabGL=()=>{ const gl=c.getContext('webgl')||c.getContext('experimental-webgl'); if(!gl) return null;
        const w=c.width,h=c.height,buf=new Uint8Array(w*h*4); gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf); return buf; };
      const A=grabGL(); await new Promise(r=>setTimeout(r,2200)); const B=grabGL();
      let sum=0,n=0,changed=0;
      if(A&&B){ for(let i=0;i<A.length;i+=97){ sum+=A[i]+A[i+1]+A[i+2]; n++;
        if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])>24) changed++; } }
      const labels=[...document.querySelectorAll('.gl-label')].filter(e=>e.style.display!=='none').length;
      return {a:n?sum/n:null, changedFrac:n?changed/n:0, labels};}""")
    check("WebGL 3D lab renders, animates, labels projected", px["a"] is not None and px["a"] > 5 and px["changedFrac"] > 0.01 and px["labels"] >= 4, px)
    ai_auto = page.evaluate("()=>({status:window.__PL_AI__.status(), text:document.getElementById('aiStatusText').textContent})")
    check("local AI auto-loads without a click", ai_auto["status"] in ("loading","ready","fallback"), ai_auto)
    page.screenshot(path=str(SHOTS / "lab-3d.png"))
    # v1.4: the viewport is directly inspectable, and its HUD uses live game state.
    # Run with the local AI disabled here to isolate rendering from model downloads.
    page.eval_on_selector('[data-tab="story"]', "e=>e.click()")
    if page.evaluate("()=>['ready','loading'].includes(window.__PL_AI__.status())"):
        page.eval_on_selector('#aiLoadBtn', "e=>e.click()")
    page.eval_on_selector('[data-tab="lab"]', "e=>e.click()")
    camera = page.evaluate("""()=>{const V=window.__plLabView;
      const s=window.__POWERLAB.state, v=V.camera();
      document.querySelector('[data-camera="rack"]').click();
      return {before:v, after:V.camera(), live:V.live(), meshes:V.meshCount(),
        selected:document.querySelector('[data-camera="rack"]').getAttribute('aria-pressed'),
        devices:s.devices.length, workers:document.querySelector('#glWorkers').textContent};}""")
    check("Winter Workshop: live camera controls and rack HUD",
          camera["live"] and camera["after"] == "rack" and camera["selected"] == "true"
          and camera["meshes"] >= 5 and camera["workers"].endswith("/ " + str(camera["devices"])), camera)
    page.wait_for_timeout(1600)
    page.screenshot(path=str(SHOTS / "lab-rack-closeup.png"))
    page.eval_on_selector('[data-camera="power"]', "e=>e.click()")
    page.wait_for_timeout(1200)
    page.screenshot(path=str(SHOTS / "lab-power-closeup.png"))
    page.select_option('#glQuality', 'eco')
    check("graphics quality preference persisted",
          page.evaluate("()=>window.__plLabView.quality()==='eco'&&localStorage.getItem('ceti-powerlab-render')==='eco'"))
    page.select_option('#glQuality', 'auto')
    page.eval_on_selector('[data-camera="overview"]', "e=>e.click()")
    page.wait_for_timeout(1100)
    # skill queue via UI button (SKILLS tab)
    page.eval_on_selector('[data-tab="skills"]', "e=>e.click()")
    page.wait_for_timeout(400)
    page.screenshot(path=str(SHOTS / "skills-tab.png"))
    page.eval_on_selector('[data-train="data"]', "e=>e.click()")
    page.wait_for_timeout(300)
    q = page.evaluate("()=>window.__PL_TEST__.ensure().skillQueue")
    check("skill queue accepts training", q == ["data"], q)
    tree = page.evaluate("""()=>{ const T=window.__PL_TEST__, pl=T.ensure();
      const nodes=document.querySelectorAll('.tree-node').length;
      const pips=document.querySelectorAll('.pip').length;
      pl.skills.thermal=2; const locked=T.treeLocked('thermal');
      const q0=pl.skillQueue.length; T.queueSkill('thermal');
      const blocked=pl.skillQueue.length===q0; pl.skills.thermal=0;
      T.queueSkill('power'); T.queueSkill('thermal'); const afterRoot=pl.skillQueue.includes('thermal');
      pl.skillQueue=pl.skillQueue.filter(id=>id!=='thermal'&&id!=='power');
      return {nodes,pips,locked,blocked,afterRoot}; }""")
    check("skill tree: 16 nodes, pips, Lv3 needs branch root", tree["nodes"] == 16 and tree["pips"] == 80 and tree["locked"] and tree["blocked"] and tree["afterRoot"], tree)
    # Mya's queue button (PIPELINE tab)
    page.eval_on_selector('[data-tab="pipeline"]', "e=>e.click()")
    page.wait_for_timeout(300)
    page.eval_on_selector("#plAutoSuggest", "e=>e.click()")
    page.wait_for_timeout(300)
    q = page.evaluate("()=>window.__PL_TEST__.ensure().skillQueue.length")
    check("Mya plans a long queue", q >= 5, q)

    # calendar floor proof: max work early still cannot beat the gate
    floor = page.evaluate("""()=>{
      const T=window.__PL_TEST__, pl=T.ensure();
      const before={stage:pl.stage, day:window.__POWERLAB.day()};
      pl.stageWork=1e9; /* infinite work done instantly */
      T.advanceMinutes(2880); /* one full day */
      return {before, afterStage:pl.stage, minDays:T.MIN_CAMPAIGN_DAYS};
    }""")
    check("calendar gate holds with infinite work (stage 0 needs 3d)",
          floor["afterStage"] == 0, floor)
    check("minimum campaign is 33 days", floor["minDays"] == 33, floor["minDays"])

    # full competent campaign: turbo, buy hardware, resolve VN with good choices
    page.evaluate("""()=>{
      const PL=window.__POWERLAB; PL.setMode('turbo');
      const T=window.__PL_TEST__;
      ['data','pretrain','ckpt','sft','dpo','bench','redteam','quant','release','bond','sched','power','thermal','ops'].forEach(id=>{T.queueSkill(id);T.queueSkill(id);});
    }""")
    timeline = []
    ending = None
    for daystep in range(30):
        state = page.evaluate("""()=>{
          const PL=window.__POWERLAB, T=window.__PL_TEST__, s=PL.state, pl=T.ensure();
          if(s.credits>=240 && !s.devices.some(d=>d.type==='v100')) PL.upgrade('v100');
          if(s.credits>=110) PL.upgrade('battery');
          if(s.credits>=85) PL.upgrade('solar');
          if(s.queue.length<3) PL.addJob(2,'sear',false);
          T.advanceMinutes(2880);
          return {day:PL.day(), stage:pl.stage, eval:pl.evalScore, ending:pl.ending,
                  credits:Math.round(s.credits), online:s.online, offline:s.offlineMinutes,
                  vn:!document.getElementById('vnOverlay').classList.contains('hide')};
        }""")
        timeline.append(state)
        if state["vn"]:
            vn_resolve(0)
        end_open = page.eval_on_selector("#endOverlay", "e=>!e.classList.contains('hide')")
        if end_open:
            ending = page.eval_on_selector("#endTitle", "e=>e.textContent")
            break
        if state["day"] > 46:
            break
    page.screenshot(path=str(SHOTS / "ending.png"))
    final = page.evaluate("""()=>{const T=window.__PL_TEST__,pl=T.ensure(),s=window.__POWERLAB.state;
      return {day:window.__POWERLAB.day(),stage:pl.stage,eval:pl.evalScore,ending:pl.ending,
      meters:pl.meters,qualities:pl.qualities,model:pl.modelName,offline:s.offlineMinutes,
      verify:window.__POWERLAB.verify().ok};}""")
    check("campaign reaches an ending", ending is not None, f"{ending} {final}")
    check("publish did not happen before day 31", final["day"] >= 31, final["day"])
    check("good path reaches MILLIONAIRE INVENTOR", final["ending"] == "inventor", final["ending"])
    check("ledger verifies after full campaign", final["verify"])
    print("TIMELINE:", json.dumps(timeline[::5]))
    print("FINAL:", json.dumps(final))

    # ending matrix: exactly the 4 directed endings
    matrix = page.evaluate("""()=>{
      const T=window.__PL_TEST__, s=window.__POWERLAB.state, pl=T.ensure();
      const save={m:{...pl.meters},e:pl.evalScore,b:pl.buyout,pub:pl.published,cr:s.credits};
      const run=(m,ev,buyout,pub,cr)=>{pl.meters={rigor:40,open:50,hype:20,auto:50,bond:30,control:10,heat:0,scandal:0,...m};
        pl.evalScore=ev; pl.buyout=!!buyout; pl.published=!!pub; s.credits=cr==null?500:cr;
        return T.evaluateEnding(s,'open');};
      const out={
        inventor: run({rigor:80,open:80},92,false,true),
        billionaire: run({rigor:60},80,true,false),
        clinic: run({scandal:85},95,false,true),
        nothing_below_bar: run({rigor:40},60,false,true),
        nothing_in_debt: run({rigor:80},95,false,true,-50),
      };
      pl.meters=save.m; pl.evalScore=save.e; pl.buyout=save.b; pl.published=save.pub; s.credits=save.cr;
      return out;}""")
    expect = {"inventor": "inventor", "billionaire": "billionaire", "clinic": "clinic",
              "nothing_below_bar": "nothing", "nothing_in_debt": "nothing"}
    check("4 endings: inventor/billionaire/clinic/nothing", matrix == expect, matrix)

    # bills & forced-sale spiral
    debt = page.evaluate("""()=>{
      const T=window.__PL_TEST__, s=window.__POWERLAB.state, pl=T.ensure();
      pl.ending=null; pl.sandbox=false; s.credits=-30;
      const before=s.devices.length; T.checkDebt(s);
      const graceKept=s.devices.length===before;
      T.checkDebt(s); /* grace spent for this debt episode: sale follows */
      return {before, graceKept, after:s.devices.length, credits:Math.round(s.credits), ending:pl.ending};}""")
    check("debt grace first, then equipment sale", debt["graceKept"] and (debt["after"] < debt["before"] or debt["credits"] >= 0), debt)

    # night market: risky but rewarding
    mkt = page.evaluate("""()=>{
      const T=window.__PL_TEST__, s=window.__POWERLAB.state, pl=T.ensure();
      pl.market=true; s.credits=1000; const dq=pl.dataQ, heat=pl.meters.heat;
      T.marketBuy('shard');
      return {dqUp: pl.dataQ>dq, heatUp: pl.meters.heat>heat, credits:s.credits};}""")
    check("night market shard: data up, heat up, credits down", mkt["dqUp"] and mkt["heatUp"] and mkt["credits"] == 880, mkt)

    epi = page.evaluate("""()=>{ const ok1=window.__plReplay('quiet'); const open1=window.__plVn.isOpen(); window.__plVn.close();
      const ok2=window.__plReplay('epi_inventor'); const open2=window.__plVn.isOpen(); window.__plVn.close();
      return {ok1,open1,ok2,open2}; }""")
    check("new scenes + epilogues replayable", epi["ok1"] and epi["open1"] and epi["ok2"] and epi["open2"], epi)

    # RenPy features: backlog, replay, gallery, AI fallback chat
    story = page.evaluate("""()=>{
      window.__PL_UI__.showTab('story');
      const pl=window.__PL_TEST__.ensure();
      const chapters=document.querySelectorAll('.story-ch').length;
      const backlogLines=document.querySelectorAll('#storyBacklog .bl-line').length;
      const replayBtn=document.querySelector('[data-replay="ch1"]');
      let replayOk=false, chosen=false;
      if(replayBtn){ replayBtn.click();
        replayOk=!document.getElementById('vnOverlay').classList.contains('hide');
        window.__plVn.skip();
        chosen=!!document.querySelector('#vnChoices button.chosen');
        window.__plVn.close(); }
      const gallery=document.querySelectorAll('.ending-card').length;
      const unlocked=document.querySelectorAll('.ending-card:not(.locked)').length;
      return {chapters, backlogLines, replayOk, chosen, gallery, unlocked};}""")
    check("story tab: chapters, backlog, replay with recorded choice", story["chapters"] == 14 and story["backlogLines"] > 2 and story["replayOk"] and story["chosen"], story)
    check("ending gallery tracks collection", story["gallery"] == 4 and story["unlocked"] >= 1, story)
    page.screenshot(path=str(SHOTS / "story-tab.png"))
    chat = page.evaluate("""()=>{
      document.getElementById('aiInput').value='how are our credits and bills?';
      document.getElementById('aiSend').click();
      const msgs=[...document.querySelectorAll('#aiLog .ai-msg')].map(e=>e.textContent);
      return {last:msgs[msgs.length-1]||'', status:window.__PL_AI__.status()};}""")
    check("Mya chat answers from real state (rule fallback)", "Credits:" in chat["last"], chat)

    # offline training: age the departure stamp, run the return logic
    off = page.evaluate("""()=>{
      const T=window.__PL_TEST__, pl=T.ensure();
      pl.ending=null; pl.sandbox=false; pl.pendingBrief=null;
      pl.skillQueue=['quant']; pl.skillProgress=0; pl.skills.quant=0;
      localStorage.setItem('ceti-powerlab-lastreal', String(Date.now()-3*3600*1000));
      T.applyOffline();
      return {quant:pl.skills.quant||0, brief:pl.pendingBrief};}""")
    check("offline training advanced while away", off["quant"] >= 1 and off["brief"], off)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#bootBtn")
    page.wait_for_timeout(600)
    page.eval_on_selector("#bootBtn", "e=>e.click()")
    page.wait_for_timeout(800)

    # phone viewport
    phone = browser.new_page(viewport={"width": 390, "height": 844})
    phone.set_default_timeout(180000)
    phone.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    phone.wait_for_selector("#bootBtn")
    phone.wait_for_timeout(600)
    phone.screenshot(path=str(SHOTS / "phone-boot.png"))
    phone.eval_on_selector("#bootBtn", "e=>e.click()")
    phone.wait_for_timeout(1200)
    phone.screenshot(path=str(SHOTS / "phone-vn.png"))
    vn_resolve_phone = phone.eval_on_selector("#vnOverlay", "e=>!e.classList.contains('hide')")
    check("VN visible at phone width", vn_resolve_phone)
    for _ in range(30):
        if not phone.eval_on_selector("#vnOverlay", "e=>!e.classList.contains('hide')"):
            break
        ch = phone.query_selector_all("#vnChoices button")
        if ch: ch[0].evaluate("e=>e.click()")
        else: phone.eval_on_selector("#vnOverlay", "e=>e.click()")
        phone.wait_for_timeout(140)
    phone.evaluate("window.scrollTo(0,0)")
    phone.wait_for_timeout(400)
    phone.screenshot(path=str(SHOTS / "phone-game.png"))
    tabbar_fixed = phone.evaluate("()=>getComputedStyle(document.querySelector('.tabbar')).position==='fixed'")
    check("phone bottom tab bar", tabbar_fixed)
    overflow = phone.evaluate("()=>document.documentElement.scrollWidth<=window.innerWidth+1")
    check("no horizontal overflow on phone", overflow)
    check("no page errors overall", not errors, errors[:5])
    browser.close()

server.terminate()
fails = [k for k, v in results.items() if not v["ok"]]
print(json.dumps({"passed": len(results) - len(fails), "failed": fails}, indent=1))
sys.exit(1 if fails else 0)
