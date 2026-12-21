#!/usr/bin/env python3
"""CETI: PowerLab — custodian LoRA training (Kaggle-ready, NOT yet run).

Trains a LoRA on Qwen3.5-0.8B so Mya, the PowerLab custodian, generates
her daily briefs, advice and chat replies from live game state in the
browser (wllama WebGPU/WASM, the Mya04 pattern).

Adapted from the Mya04 LoRA pattern (Mya04-Handler-LoRA-kaggle.v7):
Unsloth QLoRA (4-bit base, bf16 LoRA), r=32, alpha=64, adamw_8bit,
lr 2e-4 linear, seed 3407, adapter saved as kernel output — no HF
token ever enters Kaggle; the adapter is uploaded to Hugging Face
from outside after download (family rule).

Differences for the custodian task:
  * chat-format dataset (dataset.jsonl, {"messages": [...]}) rendered
    through the Qwen chat template; loss on assistant tokens only
    (train_on_responses_only) so the model learns to answer from the
    STATE block, not to parrot it;
  * 5% held-out eval split with eval loss + sample generations and a
    grounding check (numbers cited must exist in the prompt state);
  * 3-hour wall-clock cap: a callback stops training at the deadline
    and the adapter is still saved; checkpoints every 100 steps with
    resume-from-checkpoint if the kernel restarts;
  * adapter-only export (merged GGUF is deliberately NOT produced —
    workspace lesson: merged artifacts are redundant; the adapter is
    the deliverable, converted to GGUF LoRA outside Kaggle).

Expected runtime on Kaggle T4: 3,000 rows x 3 epochs, batch 16
effective -> ~560 steps; well under 1 h. The 3 h cap is a guard, not
an estimate.

Launch (once Jero approves the slot — see STATUS.md):
  1. Push dataset:  kaggle datasets create -p <dir with dataset.jsonl>
     (slug: virtuehearts/ceti-powerlab-custodian)
  2. Push kernel with this file as the script + GPU enabled.
  3. Download kernel output (adapter only), convert + upload to HF:
       python3 ~/workspace/llama.cpp-build/convert_lora_to_gguf.py \
         --base-model-id Qwen/Qwen3.5-0.8B --outfile custodian.gguf \
         powerlab-custodian-lora
       huggingface-cli upload virtuehearts/ceti-powerlab-custodian-lora \
         powerlab-custodian-lora .
"""
import glob
import json
import os
import re
import shutil
import time

START = time.time()
WALL_CLOCK_CAP_S = 3 * 3600  # hard guard; expected runtime < 1 h
SEED = 3407
ADAPTER_DIR = "powerlab-custodian-lora"
OUTPUT_DIR = "outputs"

# ---------------------------------------------------------------- stage data
# Kaggle: dataset attached to the kernel, mounted under /kaggle/input/.
# Locally (dry checks): dataset.jsonl beside this script.
candidates = glob.glob("/kaggle/input/**/dataset.jsonl", recursive=True) + ["dataset.jsonl"]
src = next((c for c in candidates if os.path.exists(c)), None)
assert src, "dataset.jsonl not found (attach the custodian dataset to the kernel)"
if os.path.abspath(src) != os.path.abspath("dataset.jsonl"):
    shutil.copy(src, "dataset.jsonl")
print("staged dataset.jsonl:", os.path.getsize("dataset.jsonl"), "bytes")

# ---------------------------------------------------------------- load base
try:
    from unsloth import FastLanguageModel
except ImportError:
    import subprocess, sys
    print("installing unsloth (Kaggle image does not preinstall it)...", flush=True)
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "unsloth"])
    from unsloth import FastLanguageModel
import torch

model, tokenizer = FastLanguageModel.from_pretrained(
    model_name="unsloth/Qwen3.5-0.8B",
    max_seq_length=1024,
    dtype=None,          # auto: bf16 on T4
    load_in_4bit=True,   # QLoRA — base frozen in 4-bit, LoRA trains in bf16
)

model = FastLanguageModel.get_peft_model(
    model,
    r=32,
    target_modules=["q_proj", "k_proj", "v_proj", "o_proj",
                    "gate_proj", "up_proj", "down_proj"],
    lora_alpha=64,
    lora_dropout=0,
    bias="none",
    use_gradient_checkpointing="unsloth",
    random_state=SEED,
)
model.print_trainable_parameters()

# ---------------------------------------------------------------- data
from datasets import load_dataset

raw = load_dataset("json", data_files="dataset.jsonl", split="train")
split = raw.train_test_split(test_size=0.05, seed=SEED)
train_ds, eval_ds = split["train"], split["test"]
print(f"train rows: {len(train_ds)}  eval rows: {len(eval_ds)}")


def to_text(batch):
    texts = []
    for msgs in batch["messages"]:
        texts.append(tokenizer.apply_chat_template(
            msgs, tokenize=False, add_generation_prompt=False))
    return {"text": texts}


train_ds = train_ds.map(to_text, batched=True, remove_columns=train_ds.column_names)
eval_ds_text = eval_ds.map(to_text, batched=True, remove_columns=eval_ds.column_names)

# ---------------------------------------------------------------- train
from trl import SFTTrainer
from transformers import TrainerCallback, TrainingArguments


class WallClockCap(TrainerCallback):
    """Stop cleanly at the 3 h cap; the adapter save below still runs."""

    def on_step_end(self, args, state, control, **kwargs):
        if time.time() - START > WALL_CLOCK_CAP_S:
            print(f"wall-clock cap {WALL_CLOCK_CAP_S}s reached at step {state.global_step} — stopping")
            control.should_training_stop = True
        return control


trainer = SFTTrainer(
    model=model,
    tokenizer=tokenizer,
    train_dataset=train_ds,
    eval_dataset=eval_ds_text,
    dataset_text_field="text",
    max_seq_length=1024,
    packing=False,
    args=TrainingArguments(
        per_device_train_batch_size=4,
        gradient_accumulation_steps=4,
        num_train_epochs=3,
        learning_rate=2e-4,
        lr_scheduler_type="linear",
        optim="adamw_8bit",
        weight_decay=0.01,
        logging_steps=10,
        eval_strategy="steps",
        eval_steps=100,
        save_strategy="steps",
        save_steps=100,
        save_total_limit=3,
        output_dir=OUTPUT_DIR,
        report_to="none",
        seed=SEED,
    ),
    callbacks=[WallClockCap()],
)

# Loss on assistant responses only (Mya04 pattern): the model learns to
# answer from the STATE block instead of memorizing prompts.
from unsloth.chat_templates import train_on_responses_only

trainer = train_on_responses_only(
    trainer,
    instruction_part="<|im_start|>user\n",
    response_part="<|im_start|>assistant\n",
)

resume = None
ckpts = sorted(glob.glob(os.path.join(OUTPUT_DIR, "checkpoint-*")),
               key=lambda p: int(p.rsplit("-", 1)[-1]))
if ckpts:
    resume = ckpts[-1]
    print("resuming from", resume)
trainer.train(resume_from_checkpoint=resume)
print(f"training done in {(time.time() - START) / 60:.1f} min")

# ---------------------------------------------------------------- evaluate
# Sample generations on held-out prompts + grounding check: every
# credits/heat/work figure the model cites must exist in its prompt.
FastLanguageModel.for_inference(model)
NUM_RE = re.compile(r"credits (?:are |at |stand at )?(-?\d+)|HEAT (?:is )?(\d+)|at (\d+)%")
grounded = total = 0
print("\n=== held-out samples ===")
for i in range(min(8, len(eval_ds))):
    msgs = eval_ds[i]["messages"]
    prompt = tokenizer.apply_chat_template(
        msgs[:2], tokenize=False, add_generation_prompt=True)
    inputs = tokenizer(prompt, return_tensors="pt").to("cuda")
    out = model.generate(**inputs, max_new_tokens=110, temperature=0.7,
                         top_p=0.9, do_sample=True,
                         pad_token_id=tokenizer.eos_token_id)
    reply = tokenizer.decode(out[0][inputs["input_ids"].shape[1]:],
                             skip_special_tokens=True).strip()
    state_txt = msgs[1]["content"]
    ok = True
    for m in NUM_RE.finditer(reply):
        total += 1
        num = next(g for g in m.groups() if g is not None)
        if num not in state_txt and num != "45":  # 45% rack share = game constant
            ok = False
    grounded += 1 if ok else 0
    print(f"\n--- eval {i} (grounded={ok}) ---")
    print("USER:", msgs[1]["content"][:220], "...")
    print("MYA :", reply)
print(f"\ngrounding: {grounded}/8 samples cite only state numbers")

# ---------------------------------------------------------------- export
# Adapter only. No merged model, no GGUF from Kaggle (workspace lesson:
# merged artifacts are redundant; convert the adapter outside Kaggle).
model.save_pretrained(ADAPTER_DIR)
tokenizer.save_pretrained(ADAPTER_DIR)
total_bytes = sum(os.path.getsize(os.path.join(r, f))
                  for r, _, fs in os.walk(ADAPTER_DIR) for f in fs)
print(f"adapter saved: {ADAPTER_DIR} ({total_bytes} bytes)")
print("next (outside Kaggle): convert_lora_to_gguf.py -> custodian.gguf;")
print("upload adapter + gguf to virtuehearts/ceti-powerlab-custodian-lora")
print("ready — download the kernel output (adapter only)")
