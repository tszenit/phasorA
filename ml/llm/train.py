"""Fine-tunes an open model with LoRA on conversations written or checked by professionals.

    python ml/llm/train.py --model <base model> --out runs/phasora-1

It uses rows with a reviewer, a licence, and "origin": "person" or "dataset". --drafts also takes the drafts of
`npm run bench -- corpus`: they were written with an AI assistant, so they only serve to test the pipeline.
"""
import argparse
import json
import random
from pathlib import Path


def load(path: Path, drafts: bool):
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    ready = lambda r: r["origin"] in ("person", "dataset") and r["licence"].strip() and r["reviewer"].strip()
    used = [r for r in rows if drafts or ready(r)]
    if not used:
        raise SystemExit(f"None of the {len(rows)} conversations has an allowed origin, a licence and a reviewer. To test the pipeline, add --drafts.")
    return used


def split(rows, share: float, seed: int):
    """Keeps versions of the same opening question on one side, so the test questions are really new."""
    groups = {}
    for r in rows:
        groups.setdefault(r["messages"][1]["content"], []).append(r)
    keys = sorted(groups)
    random.Random(seed).shuffle(keys)
    cut = max(1, round(len(keys) * share))
    take = lambda ks: [{"messages": r["messages"]} for k in ks for r in groups[k]]
    return take(keys[cut:]), take(keys[:cut])


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--model", required=True)
    a.add_argument("--data", type=Path, default=Path(__file__).with_name("corpus.jsonl"))
    a.add_argument("--out", default="runs/phasora")
    a.add_argument("--drafts", action="store_true")
    a.add_argument("--epochs", type=float, default=2)
    a.add_argument("--steps", type=int, default=-1, help="stop early, to test the pipeline")
    a.add_argument("--batch", type=int, default=1)
    a.add_argument("--accumulate", type=int, default=8)
    a.add_argument("--lr", type=float, default=1e-4)
    a.add_argument("--rank", type=int, default=16)
    a.add_argument("--length", type=int, default=4096, help="tokens; the instructions alone take about 1,500")
    a.add_argument("--four-bit", action="store_true", help="QLoRA: fits larger models on one GPU")
    a.add_argument("--seed", type=int, default=7)
    args = a.parse_args()
    train, test = split(load(args.data, args.drafts), 0.1, args.seed)
    print(f"{len(train)} conversations to train, {len(test)} held out")

    import torch
    from datasets import Dataset
    from peft import LoraConfig
    from trl import SFTConfig, SFTTrainer

    gpu = torch.cuda.is_available()
    init = {"dtype": "auto"}
    if args.four_bit:
        from transformers import BitsAndBytesConfig
        init["quantization_config"] = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_compute_dtype=torch.bfloat16)
    trainer = SFTTrainer(
        model=args.model,
        train_dataset=Dataset.from_list(train),
        eval_dataset=Dataset.from_list(test),
        peft_config=LoraConfig(r=args.rank, lora_alpha=2 * args.rank, lora_dropout=0.05, target_modules="all-linear", task_type="CAUSAL_LM"),
        args=SFTConfig(
            output_dir=args.out, num_train_epochs=args.epochs, max_steps=args.steps, learning_rate=args.lr, seed=args.seed,
            per_device_train_batch_size=args.batch, per_device_eval_batch_size=args.batch, gradient_accumulation_steps=args.accumulate,
            max_length=args.length, assistant_only_loss=True, model_init_kwargs=init, use_cpu=not gpu, bf16=gpu, gradient_checkpointing=gpu,
            logging_steps=5, eval_strategy="no", save_strategy="no", report_to="none",
        ),
    )
    before = trainer.evaluate()["eval_loss"]
    trainer.train()
    after = trainer.evaluate()["eval_loss"]
    trainer.save_model(args.out)
    Path(args.out, "phasora.json").write_text(json.dumps({"base": args.model, "drafts": args.drafts, "train": len(train), "test": len(test), "eval_loss": [before, after]}, indent=2))
    print(f"held-out loss {before:.3f} -> {after:.3f}. Saved to {args.out}")


if __name__ == "__main__":
    main()
