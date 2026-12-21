# STATUS — PowerLab custodian LoRA (trained, converted, uploaded, integrated)

Prepared 2026-12-20 ~23:45 EST. **Nothing has been launched.** This
package is ready for Jero's word on the Kaggle slot.

## Package contents

| File | What |
|---|---|
| `dataset.jsonl` | 3,000 chat rows, sha256 `597c3539…f867d2` |
| `gen_dataset.py` | deterministic generator (seed 20261220) |
| `dataset_card.md` / `dataset_stats.json` | provenance + validation |
| `train_custodian_lora.py` | Kaggle-ready Unsloth QLoRA training script |
| `STATUS.md` | this file |

Dataset validation: 0 duplicate prompts, 0 grounding violations
(credits/heat/work citations checked against each row's STATE block),
assistant replies 16–79 words. 68 hand-authored exemplars; the rest
template-composed around sampled real game mechanics.

## Kaggle run-3 (tool-calling LoRA) — current status

Checked read-only 2026-12-20 ~23:42 EST (workspace logs + one Kaggle
API status GET; run-3 was not touched):

- **Live kernel status: `error`** (`virtuehearts/tool-lora-3b-coder`).
- Latest run in `~/workspace/tool-lora-3b/kaggle/run3-wait.log`
  started ~20:48 EST and errored at 20:57 EST (10.8 min) with
  `TypeError: _amp_update_scale_(): argument 'growth_tracker'
  (position 2) must be Tensor, not int` — an AMP GradScaler failure,
  different from v4's fp16-grad error.
- The monitor's last poll (00:11Z / 19:11 EST) had shown v5 running
  at marker-Adam step 350 with `checkpoint-288` written; that was an
  earlier segment. No completion or adapter-download receipt exists.
- **Run-3 is therefore not running.** Its fix/relaunch is a separate
  decision (the v6 scaler fix was built and shelved; the new error
  may need its own look). That decision belongs to the run-3 track,
  not this package.

## Quota

Kaggle API, same check: GPU used 36,786 s of 108,000 s →
**19.78 h remaining**, refresh **2026-12-26T00:00:00Z**. The custodian
LoRA needs ~1 h (below), so quota does not block it; slot priority
against a run-3 relaunch (planned ~9.4 h) is the real question —
both fit in the remaining quota if run sequentially.

## Launch sequence (when Jero approves the slot)

Token path (proven by run-3): `~/workspace/tool-lora-3b/kaggle/run_with_kaggle_token.py`
loads the Kaggle token from the Api doc env-only; no token is written
anywhere. From the main chat context (background sessions are
egress-denied for kernel push — run-3 lesson, RUN3_STATE.md):

```bash
cd ~/workspace/ceti-powerlab/distill
# 1. dataset (one-time)
mkdir -p /tmp/custodian-ds && cp dataset.jsonl /tmp/custodian-ds/
python3 ~/workspace/tool-lora-3b/kaggle/run_with_kaggle_token.py \
  kaggle datasets create -p /tmp/custodian-ds   # slug: virtuehearts/ceti-powerlab-custodian
# 2. kernel: script kernel, GPU on, dataset attached, internet on
python3 ~/workspace/tool-lora-3b/kaggle/run_with_kaggle_token.py \
  kaggle kernels push -p <kernel-dir>          # train_custodian_lora.py
# 3. wait, then download adapter-only output
python3 ~/workspace/tool-lora-3b/kaggle/run_with_kaggle_token.py \
  kaggle kernels output virtuehearts/ceti-powerlab-custodian -p ./out
# 4. convert + upload (outside Kaggle; family rule: no HF token on Kaggle)
python3 ~/workspace/llama.cpp-build/convert_lora_to_gguf.py \
  --base-model-id Qwen/Qwen3.5-0.8B --outfile custodian.gguf \
  out/powerlab-custodian-lora
huggingface-cli upload virtuehearts/ceti-powerlab-custodian-lora \
  out/powerlab-custodian-lora .
```

Expected runtime: ~560 optimizer steps (3,000 rows × 3 epochs,
effective batch 16) on a T4 — **under 1 h** including model download
and eval samples. The script enforces a 3 h wall-clock cap, checkpoints
every 100 steps, and resumes from checkpoint if the kernel restarts.

## Blockers

1. **Jero's slot approval** — the only hard gate. Run-3's errored
   state means the queue is currently free, but run-3 is the priority
   track; whether the custodian LoRA (~1 h) goes first or waits for a
   run-3 relaunch is his call.
2. **Run-3 error** — unrelated to this package, but if Jero wants
   run-3 relaunched first, its AMP `growth_tracker` failure needs a
   fix pass on the run-3 track before either kernel runs.
3. Nothing else: dataset validated, script syntax-checked, quota
   sufficient, token path proven by run-3.

## After training (browser integration, separate step)

Load `custodian.gguf` via wllama `loraUrls` beside the base GGUF
(Mya04 pattern, WebGPU with WASM fallback), generate briefs/advice
from the same STATE block format the dataset teaches, keep the
scripted rule custodian as fallback, and gate generated lines through
the same grounding check the training script prints (cited numbers ⊆
state numbers) before display.


## Outcome (2026-12-21)

- Launched 2026-12-20 ~23:50 EST under Jero's authorization. v1 failed
  on missing unsloth (bootstrap pip install added, matching the Mya04
  notebooks); v2 trained 537/537 steps to eval_loss 0.090, then crashed
  in the post-training sample loop (multimodal tokenizer parsed sample
  text as an image). Adapter survived as checkpoint-537.
- Converted with convert_lora_to_gguf.py (bridge venv): custodian.gguf,
  51,131,392 bytes, 192 tensors.
- Uploaded to https://huggingface.co/virtuehearts/ceti-powerlab-custodian-lora
  (adapter + GGUF + model card + dataset card) via run_with_hf_token.py
  (Api-doc loader, env-only; no_proxy override required for httpx).
- Integrated into PowerLab v1.2.0: wllama worker, dataset-format
  prompts, grounding gate, stall watchdogs. Watch cron removed after
  the second-failure rule fired; completion handled in the main thread.
