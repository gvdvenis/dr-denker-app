# Upscaling: setup, models and lessons

## What happened in 2026

The source images were 257×251, too small for the 800px zoom view. Shoot-out on #1 and #15:

| Model | Where | Result | Cost / time |
|---|---|---|---|
| RealESRGAN_x4plus | local | sharp, but smooths texture and re-draws ornaments | free, 1 s (GPU) |
| 4x-UltraSharp | local | sharpest local, invents patterns | free, 1 s |
| 4xNomos8kDAT | local | very faithful, slightly soft | free, 5 s |
| **4xNomos8kSCHAT-L** | local | **most faithful local** | free, 12 s |
| 4xNomosWebPhoto_RealPLKSR | local | messy edges | free, 1 s |
| google/gemini-nano-banana-3 | OpenRouter | restyles into flat comic, moves shapes | $0.04 |
| **openai/gpt-5.4-image-2** | OpenRouter | **chosen**: crisp print look, mostly faithful | $0.23, ~100 s |

Clue drift found in the gpt-5.4-image-2 run: #10 `-R` became `•R` (fixed with Nomos8kSCHAT-L), #21's letter text changed on two tries (used `plain`, local models garbled the small text), #38 and #40 got a stray number in the top margin (painted out). #21 was finally fixed by putting the exact letter text in the prompt (nano-banana-3 then matched the original best); do the same for any image with a lot of small text. After going live, 11 images turned out to have a thin grey/black line along the canvas edge, drawn by the models, visible as a border on the grid tiles; `scripts/clean-canvas-edge.cjs` removes it. Total about $10.

## OpenRouter

List the current image-output models with prices; newer ones than above will exist:

`curl -s https://openrouter.ai/api/v1/models | jq -r '.data[] | select(.architecture.output_modalities | index("image")) | "\(.id)  \(.pricing.completion)"'`

Run: `node .claude/skills/new-year-puzzles/scripts/upscale-openrouter.mjs <model-id> <outDir> <image>...` (5 parallel requests, prints cost per image and total).

## Local models (NVIDIA GPU)

Keep the environment in `~/.cache/dd-upscale`: `/tmp` is a 12 GB memory disk and the CUDA build of torch alone fills half of it.

```bash
uv venv -p 3.12 ~/.cache/dd-upscale/venv-gpu
uv pip install -p ~/.cache/dd-upscale/venv-gpu --index-url https://download.pytorch.org/whl/cu124 --extra-index-url https://pypi.org/simple torch spandrel pillow numpy
```

Model files go in `~/.cache/dd-upscale/models/`; check each against its sha256 (from OpenModelDB, `github.com/OpenModelDB/open-model-database/data/models/<id>.json`):

| File | URL | sha256 |
|---|---|---|
| Nomos8kSCHAT-L.pth | `https://drive.usercontent.google.com/download?id=1gh7HDKzf9aZw-rA8WYQy1ZZ8D0MAIHxR&export=download&confirm=t` | `9e7726ba191fdf05b87ea8585d78164b6e96e2ee04fdbb3285c3efa37db4b5b0` |
| Nomos8kDAT.pth | `https://drive.usercontent.google.com/download?id=1JRwXYeuMBIsyeNfsTfeSs7gsHqCZD7xn&export=download&confirm=t` | `c1c87b04c261251264cd83e2bc90f49c9d5280bf18309e7b9919f1a8b27f53c6` |

Run: `~/.cache/dd-upscale/venv-gpu/bin/python -I .claude/skills/new-year-puzzles/scripts/upscale-local.py <model.pth | plain> <outDir> <image>...`. Without a GPU it falls back to the CPU at roughly 15 s per image for the small models.
