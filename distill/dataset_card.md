# Dataset card — CETI: PowerLab custodian distillation set

**File:** `dataset.jsonl` · 3,000 rows · 5,309,345 bytes ·
sha256 `597c3539d4fa3bef13c487d21d1f9626c1270e9be147e60260e25ab7b6f867d2`
**Generator:** `gen_dataset.py` (seed 20261220, deterministic — same seed,
same dataset) · **Stats:** `dataset_stats.json`

## Purpose

SFT data for a Qwen3.5-0.8B + LoRA that plays **Mya**, the custodian AI
of CETI: PowerLab, generating her daily briefs, advice and chat replies
from live game state in the browser (wllama WebGPU/WASM, the Mya04
pattern). The LoRA replaces scripted advice lines with generated ones
that stay grounded in the actual state.

## Format

One JSON object per line: `{"messages": [system, user, assistant]}`.

- **System** (identical in every row): Mya's persona — plain-spoken,
  warm, dry wit, Toronto winter, guards her power reserve, seals
  everything into the ledger, disapproves of Night Market deals on the
  record — plus output rules: 1–3 short sentences, use only numbers in
  the STATE block, name the most important thing first, end with one
  concrete suggestion.
- **User**: a compact `STATE ...` block (day, stage, work/gate %,
  rate, eval, credits, bills, devices, battery/reserve/runtime, solar,
  temp, mode, online, skills, queue, spec, dataQ, loss, 8 meters,
  contracts, incidents, market, weather) followed by `TASK: ...`.
- **Assistant**: Mya's reply, 16–79 words (mean 46.1).

## Categories

| Category | Rows | Share |
|---|---:|---:|
| daily_brief | 1,200 | 40% |
| stall_advice | 300 | 10% |
| contract_pick | 300 | 10% |
| bills_warning | 240 | 8% |
| market_warning | 240 | 8% |
| stage_complete_reaction | 240 | 8% |
| player_chat | 210 | 7% |
| vn_interstitial | 180 | 6% |
| ending_reaction | 90 | 3% |

Endings covered: Millionaire Inventor (eval ≥85), Billionaire
(buyout), The Clinic (scandal ≥80), Sold for Parts (debt/deadline).

## Provenance (honesty notes)

- **Synthetic distillation data.** No human conversations, no scraped
  text, no teacher-model output. States are sampled programmatically
  from the game's real mechanics (stage gates/work, skill list,
  contract rewards, hardware costs, bills formula, Night Market deal
  table — all read from `src/campaign.js` and the game substrate).
- **68 hand-authored exemplar rows** were written specifically for
  this dataset in Mya's voice (12 daily briefs, 8 stall, 8 contract,
  7 bills, 7 market, 7 stage-complete, 6 VN interstitial, 7 chat,
  6 ending). The remaining 2,932 rows are template families composed
  around the same voice and slot-filled from sampled state.
- **Grounding by construction:** every figure an assistant reply cites
  (credits, HEAT, work %, stage, eval, bills) is taken from its own
  prompt's STATE block. The validator checks credits/heat/work
  citations against the state: **0 violations**. Game constants that
  are not state (45% rack share, frontier bar 85, raid line 50,
  scandal line 80, hardware/deal prices) are whitelisted.
- Template composition means surface diversity is bounded: sentence
  banks are finite. The LoRA should be evaluated on held-out states
  (the training script prints 8 eval generations + a grounding check)
  before shipping; expect style/grounding transfer, not new knowledge.
- All in-game quantities (credits, watts, eval scores) are simulated
  game parameters. The system prompt says so explicitly so the model
  never presents them as real-world facts.

## Validation (from `dataset_stats.json`)

- JSON parses on all 3,000 rows; chat schema uniform.
- Duplicate user prompts: **0 (0.0%)**.
- Assistant length: mean 46.1 words, median 47, p95 63, max 79.
- User length: mean 53.6 words (state block + task).
- Grounding violations: credits 0, heat/work 0.

## Known limits

- States are sampled independently per row, not from full simulated
  playthroughs; rare multi-day arcs (e.g. debt spirals across several
  briefs) are represented by single-state snapshots, not sequences.
- Multi-turn chat is single-turn Q&A; the browser integration should
  keep the deterministic rule custodian as fallback (plantlab pattern)
  and fall back to scripted lines if generation fails grounding checks.
- Eval score appears only from the Eval Gauntlet stage onward, matching
  the game; the model must learn "no number exists yet" answers, which
  the player_chat category teaches explicitly.
