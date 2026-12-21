# CETI: PowerLab — design notes

*Same concept as plantlab, for AI research: Mya runs the lab, you set
the direction, the ledger seals what actually happened.*

## The loop

1. **Power is survival.** Solar, a UPS bank, Toronto winter weather and
   a grid tariff feed the rack. Mya's 42 W node is Priority 0: research
   only runs on energy above her protected reserve.
2. **Contracts pay rent.** Verified research contracts (SEAR
   decomposition or direct inference, always ending in an independent
   verification stage) earn fictional credits for surplus hardware:
   mini PCs, edge NPUs, a V100-class GPU, more solar, more battery.
3. **Skills train on a long queue.** 16 skills in 6 branches, levels I–V,
   exponential training times (2h → 5d), a 10-deep queue, attribute
   multipliers (INT/MEM/PER/WIL/CHA), and offline training — close the
   tab, Mya keeps the queue warm (capped at 4 game-days per absence).
4. **Specialize on Day 8.** Data Alchemist, Training Engineer or
   Alignment Warden: +35% training speed in that branch, an attribute
   remap, and different strengths at publish.
5. **Train the 8B.** Twelve sequential pipeline stages, each with a
   work requirement *and* a calendar gate. The gates sum to **33
   days**, so no amount of hardware or speed can publish before Day
   31. Deadline: Day 45.
6. **Mya narrates and assists.** Visual-novel chapters open on Days
   1/4/8/12/15/19/22/26/27 and at publish — the broker, the party,
   the buyout — plus Mya's warnings when HEAT or SCANDAL climb. Her autopilot queues contracts when
   credits run low (Autonomous Scheduling), sheds research load before
   her reserve is threatened (always available; smarter with
   Custodian Bond), and can plan your whole skill queue in one tap.

## The pipeline

| # | Stage | Gate | Key skill |
|---|-------|------|-----------|
| 1 | Corpus Assembly | 3d | Data Curation |
| 2 | Tokenizer Training | 2d | Data Curation |
| 3 | Architecture & Scaling | 2d | Pretraining |
| 4 | Pretrain I — Warmup | 5d | Pretraining |
| 5 | Pretrain II — Main Run | 7d | Pretraining |
| 6 | Anneal & Long Context | 3d | Pretraining |
| 7 | Instruction Tuning | 3d | SFT Craft |
| 8 | Preference Tuning | 2d | Preference Tuning |
| 9 | Eval Gauntlet | 2d | Benchmarking |
| 10 | Red Team & Safety Card | 2d | Red Teaming |
| 11 | Quantize & Package | 1d | Quantization |
| 12 | Publish Window | 1d | Open Release Ops |

Stage quality comes from the relevant skill, your RIGOR meter, data
quality and incidents handled. The Eval Gauntlet score is computed
from stage qualities + rigor + benchmarking/red-team skill — the same
"deterministic verifier, no LLM judge" rule CETI uses in real life.

## Meters, the Night Market, and the bills

Choices move RIGOR, OPENNESS, HYPE, MYA AUTONOMY, CUSTODIAN BOND,
CONTROL, HEAT and SCANDAL. Three pressures can end the run before the
model does:

- **The Night Market (via Bathinda).** On Day 12 a broker offers grey
  data shards, leaked eval sets, unlicensed compute bursts and
  paperwork-light GPUs. Every deal is rewarding and every deal raises
  HEAT. At HEAT 50+, customs raids roll dice: fines, scandal, and
  Mya's disapproval on the record. Fictional in-game market; HEAT
  cools 2/day if you stop feeding it.
- **The bills.** Rent, hydro, internet and food settle daily against
  your credits. Go negative and Mya sells the rack piece by piece to
  keep the lab alive. Sell the last device and still owe: the run is
  over.
- **The nightlife.** Launch parties, streamers and 3 a.m. messages
  raise SCANDAL. Mya warns at 40. At 80 the story stops being about
  a model.

## The four endings

1. **THE MILLIONAIRE INVENTOR** — publish with an eval score at or
   above the frontier baseline (85/100) and clean books. The 8B
   outperforms the frontier on the sealed gauntlet; licensing makes
   you a millionaire and the lab stays yours.
2. **THE BILLIONAIRE** — on Day 26 the frontier lab offers nine
   figures for the model to *fade away*. Sign, and you are a
   billionaire whose best work never ships.
3. **THE CLINIC** — SCANDAL reaches 80. Court-ordered admission to a
   behavioral clinic; the lab is shuttered and Mya waits in
   low-power mode.
4. **SOLD FOR PARTS** — the credits stop covering the bills (or Day
   45 arrives, or the model ships below the frontier bar and cannot
   pay its keep). Mya sells every piece of equipment, sealed and
   honest, and you end with nothing but the ledger.

## Honesty box

This is a simulation. No real model is trained, no real benchmark
runs, and all watts, credits, work rates and loss curves are game
parameters. What *is* real: your secp256k1 node identity
(`identity.dat`, the CETI data cassette) and the signed regula_core
ledger that seals every stage, choice and ending — exportable and
verifiable across CETI chambers. Game credits are fictional; the
Support link is the real CETI donation page.

## Art

Chapter and ending artwork comes from *The Long Terminal*, the
darknet.ca gallery (pixel-art Mya, hexagon circuit light, one very
patient cat). Artwork produced with a custom model via MGPU.

## v1.1 — game feel and local AI

- **Screens, not scroll.** Six tabs (LAB / SKILLS / PIPELINE / MARKET /
  STORY / LEDGER) re-home every panel; phones get a bottom tab bar.
  Mya's objective bar always names the next move with a one-tap
  action; tab badges flag an empty skill queue, an affordable GPU,
  and waiting story scenes.
- **The 3D lab** is a software renderer (painter's algorithm, no
  libraries): orbitable camera, Toronto window with snow, CN Tower
  and day/night sky, rack units with blinking LEDs and spinning V100
  fans, battery charge, solar flow lines, contract crates, a
  training-core hologram whose glow tracks pipeline rate, Mya as a
  billboard, and the cat. Outages dim the room to emergency red.
- **Ren'Py story player:** full-screen chapter art, Mya sprite,
  namebox dialogue, centered choice menus, backlog, Auto, Skip, and
  chapter replay with recorded choices highlighted.
- **Local AI custodian.** Qwen3.5-0.8B in a Web Worker (transformers.js,
  WebGPU q4 with WASM q8 fallback — the plantlab pattern). The model
  writes daily briefs, answers chat from a live state snapshot, and
  proposes one autopilot action at a time from a fixed token list;
  deterministic guardrails validate credits/reserve/queue state
  before anything applies, and every AI action seals into the ledger
  as `ai_decision`. No model: the rule custodian answers from the
  same state with real numbers. A custodian LoRA (3,000 grounded
  distillation rows, Unsloth QLoRA on Kaggle) is training to replace
  the base model's voice; integration swaps the worker to wllama with
  the LoRA beside the base GGUF, keeping the same guardrails.
- **Casual-first:** Casual difficulty default (frontier bar 80,
  deadline Day 50, bills ×0.7, +60 starting credits), toasts and
  synth SFX, stage celebrations, a while-you-were-away summary, and
  an ending gallery collecting all four endings across runs.


## v1.3 — the video-game pass

Player feedback drove this release: the lab needed to be a real 3D
scene, the skills needed to read as a tree, and the game needed to
be kinder.

- **WebGL lab** (`src/ui.js`, raw WebGL1, no libraries): lambert-lit
  room with a core point light, fog, and canvas-texture window and
  monitor. The window sky redraws with the game clock (stars, moon,
  snow, CN Tower beacon); the monitor scrolls a training log with a
  live loss curve. Mya is a camera-facing billboard; the training
  core is a wireframe icosahedron with orbiting rings and rising
  token particles, colored per pipeline stage. Labels are HTML
  projected from 3D positions. If WebGL is unavailable the v1.1 2D
  renderer takes over unchanged.
- **Skill tree**: six branch chains (POWER ops→power→thermal, DATA
  data→synth, TRAINING pretrain→ckpt→distill, ALIGNMENT
  sft→dpo→redteam, RELEASE bench→quant→release, CUSTODIAN
  bond→sched). Levels show as pips; Lv 3+ requires the branch root
  at Lv 1. Mya's queue planner prepends predecessor chains.
- **Easier**: Casual bar 75 / deadline 60 / bills ×0.5 / +150
  credits / work ×0.9 / raid at HEAT 60 (35%); Normal 82 / 50 /
  ×0.85 / +40 / HEAT 55; Hardcore unchanged. Debt grace: one day of
  emergency contract work before any forced sale (not Hardcore).
  Offline cap 6 days at 65% stage work.
- **Auto-load AI**: the custodian model starts loading in the
  background at run start (WebGPU preferred); opting out persists.
- **Story**: chapters First Contract (d6), The Quiet Hours (d10),
  Loss Spike (d17), Eval Eve (d24); epilogue scenes for all four
  endings, replayable from the ending card.
- **Feel**: day banners, floating rewards, tab transitions, core
  particle bursts on stage completion, optional ambient pad.
