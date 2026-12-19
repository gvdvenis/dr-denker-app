# 4x upscale with a local model via spandrel, on the GPU when there is one.
# Usage: python -I upscale-local.py <model.pth | plain> <outDir> <image>...
#   plain = no AI, just a 4x Lanczos enlargement (exact fallback when every model changes an image).
import sys, os, time
from PIL import Image
mp, dst, files = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(dst, exist_ok=True)
if mp == 'plain':
    for p in files:
        im = Image.open(p).convert('RGB')
        im.resize((im.width * 4, im.height * 4), Image.LANCZOS).save(os.path.join(dst, os.path.basename(p)))
        print('plain', os.path.basename(p), flush=True)
    sys.exit()
import torch, numpy as np
from spandrel import ModelLoader
dev = 'cuda' if torch.cuda.is_available() else 'cpu'
d = ModelLoader().load_from_file(mp).eval().to(dev)
half = dev == 'cuda' and d.supports_half
if half: d = d.half()
for p in files:
    t0 = time.time()
    t = torch.from_numpy(np.asarray(Image.open(p).convert('RGB'), dtype=np.float32) / 255).permute(2, 0, 1)[None].to(dev)
    if half: t = t.half()
    with torch.no_grad():
        out = d(t)[0].float().clamp(0, 1).permute(1, 2, 0).cpu().numpy()
    Image.fromarray((out * 255).round().astype(np.uint8)).save(os.path.join(dst, os.path.basename(p)))
    print(os.path.basename(mp), os.path.basename(p), out.shape, dev, round(time.time() - t0, 1), 's', flush=True)
