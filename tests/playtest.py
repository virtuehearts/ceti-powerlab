#!/usr/bin/env python3
"""CETI: PowerLab playtest — drives the real page in Chromium.
Proves: boot/VN flow, skill queue, 33-day calendar floor, full campaign
to an ending, ending matrix, ledger verify, offline training, phone UI.
"""
import json, pathlib, subprocess, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHOTS = ROOT / "docs" / "screenshots"
SHOTS.mkdir(parents=True, exist_ok=True)
PORT = 8907
CHROME = str(pathlib.Path.home() / ".cache/ms-playwright/chromium-1248/chrome-linux64/chrome")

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
    page.click("#bootBtn")
    page.wait_for_timeout(1500)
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
                page.click("#vnChoices button")
            elif choices:
                labels = [c.inner_text() for c in choices]
                pick = 0
                for want in ["Refuse", "Home early", "build clean", "Open weights", "Open notebook", "Curate by hand", "Data Alchemist", "Your reserve", "Roll back", "All of it"]:
                    hit = [i for i, l in enumerate(labels) if want.lower() in l.lower()]
                    if hit:
                        pick = hit[0]; break
                choices[pick].click()
            else:
                page.click("#vnOverlay")
            page.wait_for_timeout(70)
        return False

    check("VN chapter 1 resolves", vn_resolve(0))
    meters = page.evaluate("()=>window.__PL_TEST__.ensure().meters")
    check("choice moved meters (open notebook)", meters["open"] >= 60, meters)

    # skill queue via UI button
    page.click('[data-train="data"]')
    page.wait_for_timeout(300)
    q = page.evaluate("()=>window.__PL_TEST__.ensure().skillQueue")
    check("skill queue accepts training", q == ["data"], q)
    # Mya's queue button
    page.click("#plAutoSuggest")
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
      return {before, after:s.devices.length, credits:Math.round(s.credits), ending:pl.ending};}""")
    check("debt forces equipment sale", debt["after"] < debt["before"] or debt["credits"] >= 0, debt)

    # night market: risky but rewarding
    mkt = page.evaluate("""()=>{
      const T=window.__PL_TEST__, s=window.__POWERLAB.state, pl=T.ensure();
      pl.market=true; s.credits=1000; const dq=pl.dataQ, heat=pl.meters.heat;
      T.marketBuy('shard');
      return {dqUp: pl.dataQ>dq, heatUp: pl.meters.heat>heat, credits:s.credits};}""")
    check("night market shard: data up, heat up, credits down", mkt["dqUp"] and mkt["heatUp"] and mkt["credits"] == 880, mkt)

    # offline training: age the departure stamp, run the return logic
    off = page.evaluate("""()=>{
      const T=window.__PL_TEST__, pl=T.ensure();
      pl.ending=null; pl.sandbox=false; pl.pendingBrief=null;
      pl.skillQueue=['quant']; pl.skillProgress=0; pl.skills.quant=0;
      localStorage.setItem('ceti-powerlab-lastreal', String(Date.now()-3*3600*1000));
      T.applyOffline();
      return {quant:pl.skills.quant||0, brief:pl.pendingBrief};}""")
    check("offline training advanced while away", off["quant"] >= 1 and off["brief"], off)
    page.reload(wait_until="networkidle")
    page.wait_for_timeout(600)
    page.click("#bootBtn")
    page.wait_for_timeout(800)

    # phone viewport
    phone = browser.new_page(viewport={"width": 390, "height": 844})
    phone.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle")
    phone.wait_for_timeout(600)
    phone.screenshot(path=str(SHOTS / "phone-boot.png"))
    phone.click("#bootBtn")
    phone.wait_for_timeout(1200)
    phone.screenshot(path=str(SHOTS / "phone-vn.png"))
    vn_resolve_phone = phone.eval_on_selector("#vnOverlay", "e=>!e.classList.contains('hide')")
    check("VN visible at phone width", vn_resolve_phone)
    for _ in range(30):
        if not phone.eval_on_selector("#vnOverlay", "e=>!e.classList.contains('hide')"):
            break
        ch = phone.query_selector_all("#vnChoices button")
        if ch: ch[0].click()
        else: phone.click("#vnOverlay")
        phone.wait_for_timeout(140)
    phone.evaluate("window.scrollTo(0,0)")
    phone.wait_for_timeout(400)
    phone.screenshot(path=str(SHOTS / "phone-game.png"))
    overflow = phone.evaluate("()=>document.documentElement.scrollWidth<=window.innerWidth+1")
    check("no horizontal overflow on phone", overflow)
    check("no page errors overall", not errors, errors[:5])
    browser.close()

server.terminate()
fails = [k for k, v in results.items() if not v["ok"]]
print(json.dumps({"passed": len(results) - len(fails), "failed": fails}, indent=1))
sys.exit(1 if fails else 0)
