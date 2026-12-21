# Changelog

## v1.2.0 — "Custodian" (2026-12-21)

- Mya now runs on a custodian LoRA distilled for this game:
  Qwen3.5-0.8B + `virtuehearts/ceti-powerlab-custodian-lora`
  (3,000 grounded distillation rows, Kaggle QLoRA, eval_loss 0.090),
  loaded in-browser via wllama (WebGPU with WASM CPU fallback,
  no-cache blob fallback on storage-full devices)
- Prompts match the distillation format exactly (STATE block + TASK),
  built from live sim state every call
- Grounding gate: any reply citing numbers absent from the STATE
  block is regenerated once at lower temperature, then replaced by
  the rule custodian — Mya cannot invent figures
- Engine watchdogs: load and generation raced against stall timers
  (token-inactivity, not total time), stalled engines recycle, and
  the engine proactively refreshes every 25 generations
- The rule custodian still covers devices where the model cannot
  load; the game remains fully playable offline

## v1.1.0 — "Playable" (2026-12-20)

- Tabbed game screens like Jero Terminal: LAB / SKILLS / PIPELINE /
  MARKET / STORY / LEDGER, with a bottom tab bar on phones
- Guided objective bar: Mya always shows the next move with a one-tap
  action, plus a 3-step coach for new players
- Real 3D lab scene (software renderer, no libraries): orbitable
  camera, Toronto window with snow and CN Tower, live rack/battery/
  solar state, training-core hologram that glows with pipeline rate
- Ren'Py-style story player: full-screen chapter art, Mya sprite,
  namebox dialogue, centered choice menus, backlog, Auto, Skip,
  chapter replay with your recorded choices highlighted
- Local AI Mya: Qwen3.5-0.8B runs in your browser (WebGPU, WASM
  fallback) writing daily briefs, answering chat from live game
  state, and proposing autopilot actions behind deterministic
  guardrails; rule custodian fallback keeps the game fully playable
  offline. A custodian LoRA distillation is training on Kaggle
- Casual-first polish: difficulty select (Casual default), toasts +
  synth SFX, stage-complete celebrations, while-you-were-away
  summary, ending gallery that collects all four endings across runs
- Playtest 28/28 in Chromium (desktop + phone)

## v1.0.0 — "Frontier or Bust" (2026-12-20)

CETI: PowerLab becomes a story-driven 30-day campaign, grafted onto the
PowerLab v0.2 homelab-survival substrate (power sim, hardware market,
contracts, regula_core ledger, PlantLab/EMU8000 sound engine preserved).

- Long-queue skill training: 16 skills, levels I–V, 10-deep queue,
  attributes, Day-8 specialization, offline training
- Frontier 8B pipeline: 12 stages, calendar gates summing to 33 days,
  Day 45 deadline, deterministic eval gauntlet (frontier bar 85)
- Visual-novel chapters with Mya as custodian (Days 1/4/8/12/15/19/22/26/27)
- Night Market via Bathinda: grey data, leaked evals, compute bursts —
  HEAT, raids, scandal
- Daily bills and a debt spiral: negative credits force equipment sales
- Four endings: Millionaire Inventor, Billionaire, The Clinic, Sold for Parts
- Chapter/ending artwork from the darknet.ca gallery (The Long Terminal)
- Character creation with default name Jero; Sleep 8h (Mya runs the lab)
- CETI family bar, Labs chamber, GitHub release

## v0.2 — Homelab Survival (prototype)

Seven-day survival campaign: keep Mya's reserve alive, complete
verified contracts, survive a 12-hour outage, install a V100.
