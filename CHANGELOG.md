# Changelog

## v1.4.0 — "Winter Workshop" (2026-12-21)

- Cinematic lab: detailed native-WebGL workshop with cached
  material meshes, layered Toronto skyline and weather, a ten-bay
  rack whose lights and fans mirror the real worker state, a Mya
  workstation, UPS reserve marker, outage lighting, and a
  stage-driven core hologram. Camera presets for lab, rack, power
  and Mya; drag orbit, +/- zoom, keyboard controls, interactive
  equipment labels and a state-based HUD
- Graphics preferences Auto / Eco / High (persisted), bounded
  resolution, reduced-motion support, and automatic context-loss
  fallback to the 2D renderer. Perf governance from the release
  playtest: the lab never renders behind the boot overlay,
  software-GL devices get eco pacing (256 draws, capped pixels),
  and Auto resolution now adapts on measured frame cadence
- Monitor readouts now report simulation state (rate, research
  power, rack temperature, loss) instead of placeholder figures;
  fixed the v1.3 stage-burst clock mix
- Simulation rules, autopilot, skill queue, local AI, soundtrack
  and signed ledger unchanged from v1.3.0
- Proof: renderer smoke test, Chromium playtest 33/33 (camera and
  graphics checks, rack/power close-ups, phone pass), AI playtest
  green. See docs/winter-workshop.md

## v1.3.0 — "Video Game" (2026-12-21)

- Real WebGL lab: lit 3D room with a day/night Toronto window
  (skyline, CN Tower beacon, falling snow), live rack with blinking
  LEDs and spinning V100 fans, battery charge bar, a monitor showing
  the training log, and a wireframe training-core hologram whose
  color and glow follow the pipeline — orbit by dragging, labels
  projected from 3D. The old 2D renderer remains as fallback
- Skill tree: six branch chains with connecting lines, level pips,
  queue badges and specialization highlighting. Training a skill
  past Lv 2 requires its branch root at Lv 1 — the tree grows in
  order, and Mya's queue planner walks it correctly
- Easier game: Casual frontier bar 75, 60-day deadline, half bills,
  +150 starting credits, 10% less stage work; Normal softened too.
  Debt grace: Mya queues emergency contract work for a day before
  selling equipment (Hardcore still sells immediately). Raids need
  HEAT 60 on Casual. Offline progress caps at 6 days at 65% work
- Local AI auto-loads in the background when a run starts (WebGPU
  first, WASM fallback); the rule custodian answers meanwhile.
  One tap turns it off, and the choice is remembered
- More story: four new chapters (First Contract, The Quiet Hours,
  Loss Spike, Eval Eve — 14 total) and a readable epilogue for
  each of the four endings
- Game feel: day-change banners, floating reward text, tab
  transitions, stage-complete particle bursts in the lab, and an
  optional ambient synth pad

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
