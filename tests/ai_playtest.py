#!/usr/bin/env python3
"""v1.2 local-AI integration test: wllama + custodian LoRA in Chromium.

Serves the game + model files on loopback, points the game's AI URLs at
them via its localStorage override, loads the model, and runs 12
consecutive generations through the real chat path with the grounding
gate active. Also unit-checks the gate and STATE format.
"""
import json, pathlib, subprocess, sys, time

ROOT = pathlib.Path.home() / "workspace/ceti-powerlab"
CHROME = str(pathlib.Path.home() / ".cache/ms-playwright/chromium-1248/chrome-linux64/chrome")
PORT = 8915
passed, failed = [], []

def check(name, ok, detail=""):
    (passed if ok else failed).append(name)
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""), flush=True)

srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
                       cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
from playwright.sync_api import sync_playwright

QUESTIONS = [
    "Daily brief.",
    "Are we going to make rent?",
    "How long until we can publish?",
    "Is the Night Market worth it?",
    "Can we afford the V100?",
    "Mya, progress feels stuck. Diagnose it.",
    "Contract advice, Mya.",
    "How is the model doing?",
    "Are we going to beat the frontier bar of 85?",
    "I can't sleep. The run feels endless.",
    "Brief me on today.",
    "Bills check.",
]

with sync_playwright() as pw:
    ctx = pw.chromium.launch_persistent_context(str(ROOT / "tests/ai-local/profile"),
        executable_path=CHROME, args=["--no-sandbox"], viewport={"width": 1280, "height": 900})
    browser = ctx
    page = ctx.new_page()
    page.set_default_timeout(180000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)[:200]))
    page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="domcontentloaded")
    page.wait_for_timeout(600)
    page.eval_on_selector("#bootBtn", "e=>e.click()")
    page.wait_for_timeout(1000)
    # resolve chapter 1
    page.evaluate("""()=>{window.__plVn.skip(); const c=document.querySelector('#vnChoices button'); if(c) c.click();}""")
    page.wait_for_timeout(500)

    unit = page.evaluate("""()=>{
      const A=window.__PL_AI__;
      const sb=A.stateBlock();
      const credits=(sb.match(/credits=(\d+)/)||[])[1];
      const grounded=A.gateCheck('Day 1, credits '+credits+', stage at 0%.', sb);
      const ungrounded=A.gateCheck('You have 9999 credits and eval 424242.', sb);
      return {sbHead:sb.slice(0,60), hasState:sb.startsWith('STATE sysop='), grounded, ungrounded};
    }""")
    check("STATE block format matches training", unit["hasState"], unit["sbHead"])
    check("grounding gate passes grounded numbers", len(unit["grounded"]) == 0, unit["grounded"])
    check("grounding gate flags invented numbers", 9999 in unit["ungrounded"] and 424242 in unit["ungrounded"], unit["ungrounded"])

    page.evaluate("""()=>{
      localStorage.setItem('ceti-powerlab-ai-urls', JSON.stringify({
        base:'http://127.0.0.1:%d/tests/ai-local/base.gguf',
        lora:'http://127.0.0.1:%d/tests/ai-local/custodian.gguf',
        esm:'http://127.0.0.1:%d/tests/ai-local/wllama-index.js',
        wasm:'http://127.0.0.1:%d/tests/ai-local/wllama.wasm'}));
    }""" % (PORT, PORT, PORT, PORT))
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#bootBtn")
    page.wait_for_timeout(600)
    page.eval_on_selector("#bootBtn", "e=>e.click()")
    page.wait_for_timeout(800)
    page.evaluate("""()=>{ if(window.__plVn.isOpen()){ window.__plVn.skip(); const c=document.querySelector('#vnChoices button'); if(c) c.click(); } }""")

    t0 = time.time()
    auto = page.evaluate("()=>window.__PL_AI__.status()")
    check("local AI auto-loads on boot (no click)", auto in ("loading","ready"), auto)
    page.evaluate("()=>window.__PL_AI__.load()")  # no-op while loading
    ready = False
    for _ in range(180):
        page.wait_for_timeout(5000)
        st = page.evaluate("()=>window.__PL_AI__.status()")
        if st == "ready":
            ready = True
            break
        if st == "fallback":
            break
    load_s = round(time.time() - t0)
    status_text = page.evaluate("()=>document.getElementById('aiStatusText').textContent")
    check("wllama + custodian LoRA loads in browser", ready, f"{status_text} · {load_s}s")

    results = []
    if ready:
        page.evaluate("()=>{ window.__POWERLAB.setMode && window.__POWERLAB.setMode('eco'); const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Pause')); if(b) b.click(); }")
        for i, q in enumerate(QUESTIONS):
            t1 = time.time()
            r = page.evaluate("""async (q)=>{
              const A=window.__PL_AI__;
              const ask=A.ask(A.stateBlock()+'\\nTASK: '+q, 64);
              const text=await Promise.race([ask, new Promise(res=>setTimeout(()=>res('__TIMEOUT__'),420000))]);
              return {text, gens:A.gens(), status:A.status()};
            }""", q)
            dt = round(time.time() - t1)
            ok = bool(r["text"]) and len(r["text"]) > 10
            results.append((q, ok, dt, (r["text"] or "")[:160]))
            print(f"  gen {i+1}/12 {'OK' if ok else 'NULL'} {dt}s gens={r['gens']} :: {(r['text'] or '')[:120]}", flush=True)
        n_ok = sum(1 for _, ok, _, _ in results if ok)
        check("12 consecutive generations stay alive", n_ok >= 9, f"{n_ok}/12 model replies, rest gate fallbacks")
        tty = page.evaluate("()=>{ const el=document.querySelector('.tty, #tty, .terminal'); return el? el.textContent.slice(-1200):''; }")
        print("TTY tail:", tty[-600:])
        check("model still ready after session", page.evaluate("()=>window.__PL_AI__.status()") == "ready")

    check("no page errors", not errors, errors[:3])
    page.screenshot(path=str(ROOT / "docs/screenshots/ai-chat.png"))
    ctx.close()

srv.terminate()
print(json.dumps({"passed": len(passed), "failed": failed}))
sys.exit(1 if failed else 0)
