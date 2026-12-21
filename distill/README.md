---
license: mit
base_model: Qwen/Qwen3.5-0.8B
tags:
  - lora
  - gguf
  - ceti
  - powerlab
  - custodian
---

# CETI: PowerLab Custodian LoRA

Mya, the custodian AI of [CETI: PowerLab](https://ceti.darknet.ca/powerlab/),
distilled into a LoRA for Qwen3.5-0.8B. In the game she runs the lab with
the player: daily briefs, pipeline advice, contract and bills warnings,
chat answers grounded in live game state — behind deterministic guardrails
that validate every action before it touches the simulation.

## Training

- Base: `unsloth/Qwen3.5-0.8B` (QLoRA, Unsloth, r=32, alpha=64)
- Data: 3,000 grounded distillation rows (see `dataset_card.md`) —
  STATE block + TASK in, Mya's reply out; every cited number checked
  against its own STATE block during dataset validation
- Run: Kaggle T4, 537 steps, 3 epochs, final eval_loss 0.090
- Files: `custodian.gguf` (GGUF LoRA for llama.cpp / wllama) plus the
  original PEFT adapter

## Use in the browser (wllama)

Load the base GGUF
(`unsloth/Qwen3.5-0.8B-GGUF` Q4_K_M) with `loraUrls` pointing at
`custodian.gguf`, then prompt with the custodian system prompt and a
`STATE ...` block followed by `TASK: ...`. Generated lines should pass a
grounding gate (cited numbers must appear in the STATE block or be game
constants) before display — the game does exactly this.

Credits, watts and eval scores in PowerLab are simulated. Part of the
CETI family of experiments — labs.darknet.ca.
