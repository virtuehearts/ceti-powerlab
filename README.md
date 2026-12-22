<p align="center">
  <img src="docs/artwork/banner.webp" alt="Mya at the JERO NODE rack — artwork from the darknet.ca gallery" width="720">
</p>

# CETI: PowerLab

**Darknet.ca Labs · A 30-day frontier-training visual novel · She keeps the lights on**

Toronto, winter. One home lab, one custodian AI, and thirty days to
train an 8-billion-parameter model that beats the frontier — from a
rack in your apartment, on solar and a battery bank, with the rent due
every single day.

**v1.4.0 "Winter Workshop"** — the lab becomes a cinematic
workshop: a ten-bay rack that mirrors your real workers, camera
presets for lab / rack / power / Mya, a live HUD, and Auto / Eco /
High graphics that adapt to your device. Same campaign, same Mya,
same signed ledger. Details in
[docs/winter-workshop.md](docs/winter-workshop.md).


You are Jero. Mya runs the lab with you: she guards her own power
reserve before she lets your training run eat, queues the contracts
that pay the bills, plans your skill queue, and seals every decision
into a signed ledger nobody can quietly edit. Train skills on a long queue
while you sleep. Specialize. Survive the long pretrain. And when the
broker from Bathinda offers you grey data at grey prices, when the
launch party gets loud, when the frontier lab offers nine figures for
your model to simply fade away — the ledger remembers what you chose.

Six chapters. Four endings. A millionaire inventor, a billionaire
silence, a clinic admission, or an empty room and a verified ledger.

**v1.3.0 — Video Game:** a real WebGL lab, a proper skill tree, friendlier difficulty, background auto-loading local AI, and four new story chapters with epilogues for every ending. **v1.2.0 — Custodian:** Mya runs on a LoRA distilled for this game,
behind a grounding gate that stops her inventing numbers. v1.1.0
brought tabbed game screens, a guided objective bar, a real 3D lab,
a Ren'Py-style story player, difficulty select and an ending gallery.

- Play it live: https://ceti.darknet.ca/powerlab/
- Part of the CETI project: https://ceti.darknet.ca/ · https://labs.darknet.ca/
- Sibling chambers: [plantlab](https://github.com/virtuehearts/ceti-homelab)
  (Mya runs a greenhouse — this is the same concept, for AI research),
  [Jero Terminal](https://github.com/virtuehearts/jero-terminal) and
  [StoryBlocks](https://github.com/virtuehearts/StoryBlocks) — the same
  regula_core node identity and signed ledger. An identity.dat or chain
  exported here verifies there.

![The lab at work — pipeline, skill queue and Mya's daily brief](docs/screenshots/phone-game.png)

## Run it locally (30 seconds)

```bash
git clone https://github.com/virtuehearts/ceti-powerlab.git
cd ceti-powerlab
python3 run_local.py
```

That serves the game on `http://127.0.0.1:8766`. Or just open
`index.html` — the whole game is one self-contained file (1.1 MB, zero
external requests). Python 3.8+, standard library only.

## How it plays

Six screens, one tap apart: **LAB** (the 3D room: rack, battery,
solar, the training core glowing with your pipeline rate), **SKILLS**
(the character sheet: attributes, specialization, training queue),
**PIPELINE**, **MARKET**, **STORY** (chapters, replay, backlog, the
ending gallery — and Talk to Mya), **LEDGER**. Mya's objective bar
always names your next move with a one-tap action. New players get a
three-step coach; Casual difficulty is the default.

- **Power is survival.** Solar, a UPS bank, winter weather and a grid
  tariff feed the rack. Mya's 42 W node is Priority 0 — research runs
  only on energy above her protected reserve. Lose her for 48
  cumulative hours and the winter wins.
- **Contracts pay rent.** Verified research contracts earn fictional
  credits; daily bills (rent, hydro, internet, food) take them back.
  Go negative and Mya sells your equipment piece by piece. Sell the
  last device and still owe — the run ends with nothing.
- **Long-queue skills.** 16 skills, levels I–V, exponential training
  times, a 10-deep queue, attribute multipliers — and training
  continues while the tab is closed. On Day 8 you specialize: Data
  Alchemist, Training Engineer or Alignment Warden.
- **The 8B pipeline.** Twelve stages from Corpus Assembly to the
  Publish Window, each with a work requirement *and* a calendar gate.
  The gates sum to 33 days: no hardware and no speed setting can
  publish before Day 31. Deadline Day 45.
- **Mya assists — and judges.** Her autopilot queues contracts,
  protects her reserve and plans your training. Her visual-novel
  chapters open on Days 1/4/8/12/15/19/22/26/27: the Bathinda broker,
  the loss spike, the launch party, the fade-away buyout.
- **Mya is run by a local AI — a custodian LoRA distilled for this
  game.** Enable Local AI in the STORY tab and Qwen3.5-0.8B plus the
  PowerLab custodian LoRA ([Hugging Face](https://huggingface.co/virtuehearts/ceti-powerlab-custodian-lora),
  3,000 grounded distillation rows, eval_loss 0.090) load in your
  browser via wllama (WebGPU, WASM CPU fallback; ~0.6 GB one-time
  download). She writes daily briefs, answers chat from live game
  state, and proposes autopilot actions. Two safety layers ride
  along: deterministic guardrails validate every action, and a
  grounding gate rejects any reply citing numbers that are not in
  the game state. A rule custodian keeps the game fully playable
  with no model at all.
- **The Night Market.** Grey data, leaked eval sets, unlicensed
  compute: risky, rewarding, and sealed into the ledger. HEAT rises
  with every deal; at 50+ the raids roll dice.

## The four endings

1. **THE MILLIONAIRE INVENTOR** — publish at or above the frontier
   baseline (85/100 on the sealed gauntlet) with clean books.
2. **THE BILLIONAIRE** — sign the Day 26 buyout. The model fades
   away; you never work again.
3. **THE CLINIC** — SCANDAL reaches 80. The parties and the 3 a.m.
   messages end in a court-ordered admission and a shuttered lab.
4. **SOLD FOR PARTS** — the bills win. Every piece of equipment sold,
   nothing left but the ledger.

## Proof of work

Verified by `tests/playtest.py` (28/28) driving the real page in
Chromium (desktop + phone widths):

- Full campaign playthrough to an ending, publish no earlier than
  Day 31, ledger verifies at the end
- v1.1: six tab screens re-home all 13 panels; 3D scene renders and
  animates; Ren'Py backlog/replay/gallery verified; Mya chat answers
  from real state via the rule fallback; phone bottom tab bar
- Calendar-floor proof: with infinite stage work, Stage 1 still
  cannot complete before its 3-day gate; gates sum to 33 days
- All four endings reachable through the game's own evaluator,
  including below-bar and in-debt paths to SOLD FOR PARTS
- Debt spiral forces equipment sales; Night Market deals move data
  quality, HEAT and credits as designed
- Offline training: close the tab for 3 hours, return to a trained
  skill and Mya's brief
- No page errors, no horizontal overflow at 390 px phone width

Design notes, the full pipeline table and the honesty box live in
[docs/design.md](docs/design.md).

## Honesty box

This is a simulation. No real model is trained, no real benchmark
runs, and all watts, credits, work rates and loss curves are game
parameters. The Night Market is fictional. What *is* real: your
secp256k1 node identity (`identity.dat`, the CETI data cassette) and
the signed regula_core ledger sealing every stage, choice and ending.
Game credits are fictional; the support link below is real.

Chapter artwork comes from *The Long Terminal*, the darknet.ca
gallery. Artwork produced with a custom model via MGPU.

## Support

CETI is built in the open from a Toronto home lab. Support the real
project: https://ceti.darknet.ca/donate

## Licence

MIT — see [LICENSE](LICENSE).
