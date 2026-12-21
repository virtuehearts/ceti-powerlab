#!/usr/bin/env python3
"""Build CETI: PowerLab v1.0 by grafting the campaign layer onto the
PowerLab v0.2 homelab-survival substrate (uploaded prototype).
Preserves: power sim, hardware market, contracts, regula_core ledger,
identity.dat cassette, PlantLab/EMU8000 sound engine, Mya portrait.
Adds: long-queue skill training + specialization, 33-day-minimum frontier
8B pipeline, VN chapters, Mya autopilot, 6 endings, gallery art theme.
"""
import base64, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent
SRC = pathlib.Path.home() / "workspace/user/files/CETI-PowerLab__1__0_nar8.html"
OUT = ROOT / "index.html"

html = SRC.read_text(errors="ignore")
orig_len = len(html)

def sub(old, new, count=1, required=True):
    global html
    if old not in html:
        if required:
            sys.exit(f"ANCHOR NOT FOUND: {old[:120]!r}")
        print(f"warn: optional anchor missing: {old[:80]!r}")
        return
    html = html.replace(old, new, count)

# --- art (darknet.ca gallery tech frames, compressed) ---
art = {}
for f in sorted((ROOT / "assets/art").glob("*.webp")):
    art[f.stem] = "data:image/webp;base64," + base64.b64encode(f.read_bytes()).decode()
art_js = "<script>window.__PL_ART={" + ",".join(f'"{k}":"{v}"' for k, v in art.items()) + "};</script>"

# --- title / header ---
sub("<title>CETI PowerLab · Homelab Survival</title>",
    "<title>CETI: PowerLab · Frontier 8B from a Home Lab</title><link rel=\"icon\" href=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E2%9A%A1%3C/text%3E%3C/svg%3E\">")
sub('<meta name="theme-color" content="#071217">',
    '<meta name="theme-color" content="#071217"><meta name="description" content="CETI: PowerLab — a 30-day training-queue visual novel. Mya runs your Toronto home lab while you train and publish a frontier 8-billion-parameter model. Darknet.ca Labs.">')
sub("<h1>CETI <b>PowerLab</b></h1><div>DARKNET.CA LABS / HOMELAB SURVIVAL</div>",
    "<h1>CETI: <b>PowerLab</b></h1><div>DARKNET.CA LABS / FRONTIER 8B · 30-DAY CAMPAIGN</div>")

# --- CSS ---
css = (ROOT / "src/campaign.css").read_text() + "\n" + (ROOT / "src/ui.css").read_text()
sub("</style></head>", css + "\n</style></head>")

# --- campaign panels before the main grid ---
panels = (ROOT / "src/panels.html").read_text()
sub('<section class="grid">', panels + '\n<section class="grid">')

# --- sleep button in time controls ---
sub('<button id="stepBtn" title="Advance one simulation hour">+1h</button>',
    '<button id="stepBtn" title="Advance one simulation hour">+1h</button><button id="sleepBtn" title="Sleep 8 hours — Mya runs the lab">Sleep 8h</button>')

# --- boot screen: character creation, default Jero, gallery art ---
sub('<div class="boot-inner">', '<div class="boot-inner"><img class="bootart" src="' + art["boot"] + '" alt="Mya at the JERO NODE rack — artwork from the darknet.ca gallery">')
sub('<div class="tag">DARKNET.CA LABS · CETI HOMELAB SURVIVAL</div><h2>PowerLab<span style="color:#abc4cb">.</span></h2><p>Toronto winter. A used mini PC, an edge NPU and a 3 kWh battery. Complete local research, earn upgrades, and keep Mya alive through the winter.</p>',
    '<div class="tag">DARKNET.CA LABS · A CETI FAMILY CHAMBER</div><h2>CETI: PowerLab<span style="color:#abc4cb">.</span></h2><p>Toronto winter. One home lab, one custodian AI, and thirty days to train and publish a frontier 8-billion-parameter model — no cloud, no rented cluster. Mya runs the lab with you: she guards her own power reserve, queues the contracts, and seals every decision into the ledger. Train skills on a long queue, specialize, survive the long run, and choose how the model leaves.</p>')
sub("[READY] Protected Mya NPU + research scheduler",
    "[READY] Protected Mya NPU + research scheduler\n[READY] Frontier 8B pipeline · 12 stages · 33-day minimum\n[READY] Skill queue · trains while you are away")
sub('<label for="callsign">Your operator callsign</label><input id="callsign" type="text" value="JERO" maxlength="12" autocomplete="off">',
    '<label for="callsign">Your character name</label><input id="callsign" type="text" value="Jero" maxlength="12" autocomplete="off">')
sub('<button class="prime" id="bootBtn">ENTER SURVIVAL MODE</button>',
    '<button class="prime" id="bootBtn">BEGIN THE 30-DAY RUN</button>')
sub('<button class="prime" id="bootBtn">BEGIN THE 30-DAY RUN</button>',
    '<div class="diff-row" role="group" aria-label="Difficulty"><button type="button" data-diff="casual">Casual</button><button type="button" data-diff="normal">Normal</button><button type="button" data-diff="hardcore">Hardcore</button></div><button class="prime" id="bootBtn">BEGIN THE 30-DAY RUN</button>')
sub("s.name=($('callsign').value.trim().replace(/[^a-zA-Z0-9_-]/g,'').slice(0,12)||'SYSOP').toUpperCase();",
    "s.name=($('callsign').value.trim().replace(/[^a-zA-Z0-9_-]/g,'').slice(0,12));if(s.name.length<2)s.name='Jero';")
sub("setText('bootBtn','RESUME SURVIVAL MODE');$('bootLog').textContent+='\\n[RESTORE] Previous survival campaign found.'",
    "setText('bootBtn','RESUME THE RUN');$('bootLog').textContent+='\\n[RESTORE] Previous campaign found. Mya kept the queue warm.'")
sub("event('boot','Survival lab online · '+s.name+' · Mya reserve enforced.');",
    "event('boot','PowerLab online · '+s.name+' · 30-day frontier run · Mya reserve enforced.');")

# --- campaign chapter missions (replace 7-day survival missions) ---
old_missions = re.search(r"const missionDefs=\[.*?\];", html, re.S)
if not old_missions:
    sys.exit("missionDefs not found")
new_missions = """const missionDefs=[
 ['First Light','Complete Corpus Assembly — the model\\u2019s childhood, sealed.',v=>!!(v.pl&&v.pl.stage>=1)],
 ['The Long Run','Complete Pretrain I. Loss falling, winter holding.',v=>!!(v.pl&&v.pl.stage>=4)],
 ['Halfway to Frontier','Complete Pretrain II — the main run survives its storms.',v=>!!(v.pl&&v.pl.stage>=5)],
 ['Manners & Morals','Complete Preference Tuning. The model learns to answer kindly.',v=>!!(v.pl&&v.pl.stage>=8)],
 ['Proof, Not Parameters','Pass the Eval Gauntlet at 70+ with honest numbers.',v=>!!(v.pl&&v.pl.evalScore!=null&&v.pl.evalScore>=70)],
 ['Publish Day','Publish your 8B and reach an ending. The ledger remembers how.',v=>!!(v.pl&&v.pl.ending)]
];"""
html = html[:old_missions.start()] + new_missions + html[old_missions.end():]
sub("<h2>Survival campaign</h2>", "<h2>Campaign chapters</h2>")

# --- render hook: Mya's campaign-aware advice ---
sub("setText('myaLine',advice());setText('nextStep',inspectTexts[selected]());",
    "setText('myaLine',(window.__plAdvice&&__plAdvice())||advice());setText('nextStep',(window.__plNext&&__plNext())||inspectTexts[selected]());")

# --- frame loop hook: campaign tick ---
sub("if(t-drawAt>45){drawAt=t;worldFrame(t)}",
    "if(t-drawAt>16){drawAt=t;if(window.__pl3d)__pl3d(t);else worldFrame(t)}")
sub("while(acc>=625&&count++<8){acc-=625;tick()}",
    "while(acc>=625&&count++<8){acc-=625;tick();if(window.__campaignTick)__campaignTick();}")

# --- expose helpers to the campaign layer ---
sub("setRunning:v=>{running=v},addJob,upgrade,startOutage};",
    "setRunning:v=>{running=v},addJob,upgrade,startOutage,event,tty:ttyLine,setMode,save:()=>save(false),day:()=>day()};")

# --- footer: CETI family bar + honest simulation note ---
old_footer = re.search(r'<div class="footer">.*?</div>', html, re.S)
if not old_footer:
    sys.exit("footer not found")
new_footer = """<div class="familybar"><span class="tag">CETI FAMILY</span><a href="https://labs.darknet.ca/">Labs</a><a href="https://ceti.darknet.ca/plantlab/">plantlab</a><a href="https://ceti.darknet.ca/jero-terminal/">Jero Terminal</a><a href="https://ceti.darknet.ca/storyblocks/">StoryBlocks</a><a href="https://ceti.darknet.ca/ceti-node/">ceti-node</a><a href="https://ceti.darknet.ca/">CETI home</a><a href="https://github.com/virtuehearts/HiveMind">HiveMind</a><a href="https://ceti.darknet.ca/mya04/">Mya04</a><a href="https://github.com/virtuehearts/ceti-powerlab">GitHub</a><a href="https://ceti.darknet.ca/donate">Support CETI</a></div>
<div class="footer">Darknet.ca Labs · CETI: PowerLab v1.4.0 · A simulated frontier-training campaign: no real model is trained, no real benchmark runs, and all credits, watts and work rates are game parameters. Chapter artwork from the darknet.ca gallery (The Long Terminal). Your identity.dat and signed ledger are real regula_core artifacts and verify across CETI chambers. Game credits are fictional; the Support link is the real CETI donation page. Identity backups contain a private key; keep them offline.</div>"""
html = html[:old_footer.start()] + new_footer + html[old_footer.end():]

# --- campaign script ---
campaign = (ROOT / "src/campaign.js").read_text()
ui_js = (ROOT / "src/ui.js").read_text()
ai_js = (ROOT / "src/ai.js").read_text()
sub("</body></html>", art_js + "\n<script>\n" + campaign + "\n</script>\n<script>\n" + ui_js + "\n</script>\n<script>\n" + ai_js + "\n</script>\n</body></html>")

OUT.write_text(html)
print(f"built {OUT} : {orig_len} -> {len(html)} bytes")
print(f"art frames embedded: {len(art)}")
# sanity: balanced script tags
print("script open/close:", html.count("<script"), html.count("</script>"))
assert html.count("<script") == html.count("</script>"), "script tag imbalance"
for needle in ["__campaignTick", "MIN_CAMPAIGN_DAYS", "MILLIONAIRE INVENTOR", "THE CLINIC", "SOLD FOR PARTS", "Night Market", "Skill training queue", "BEGIN THE 30-DAY RUN", "value=\"Jero\"", "__pl3d", "tabbar", "ceti-powerlab-custodian-lora", "loraUrls", "grounding gate", "data-diff", "worldGL", "skill-tree", "treeLocked", "epi_inventor", "auto-loading"]:
    assert needle in html, needle
print("sanity OK")
