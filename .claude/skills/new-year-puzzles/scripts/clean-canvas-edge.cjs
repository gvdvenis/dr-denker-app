// Paints a thin outline at the canvas edge white. AI upscalers often draw a 1-3px line along the
// image border; the puzzle canvas must be clean white up to the edge.
// Only touches a side whose outer rows are non-white AND are followed by white margin within 8px,
// so the picture frame and content are never clipped.
// Usage: node clean-canvas-edge.cjs <image.png>...   (edits in place, prints what it changed)
const sharp = require('sharp');
(async () => {
  for (const img of process.argv.slice(2)) {
    const { data, info } = await sharp(img).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height, g = (x, y) => data[y * W + x];
    const line = (side, i) => { // mean brightness of the i-th line from a side, over its middle 80%
      let s = 0, n = 0;
      if (side === 'top' || side === 'bottom') { const y = side === 'top' ? i : H - 1 - i; for (let x = Math.floor(W * .1); x < W * .9; x++, n++) s += g(x, y); }
      else { const x = side === 'left' ? i : W - 1 - i; for (let y = Math.floor(H * .1); y < H * .9; y++, n++) s += g(x, y); }
      return s / n;
    };
    const cuts = {};
    for (const side of ['top', 'bottom', 'left', 'right']) {
      if (line(side, 0) >= 248) continue;
      const white = Array.from({ length: 8 }, (_, i) => i).find(i => i > 0 && line(side, i) >= 248);
      if (white !== undefined) cuts[side] = white + 1;
    }
    if (!Object.keys(cuts).length) { console.log(img.split('/').pop(), 'clean'); continue; }
    const rect = (w, h, left, top) => ({ input: { create: { width: w, height: h, channels: 3, background: '#fff' } }, left, top });
    const comps = [];
    if (cuts.top) comps.push(rect(W, cuts.top, 0, 0));
    if (cuts.bottom) comps.push(rect(W, cuts.bottom, 0, H - cuts.bottom));
    if (cuts.left) comps.push(rect(cuts.left, H, 0, 0));
    if (cuts.right) comps.push(rect(cuts.right, H, W - cuts.right, 0));
    const buf = await sharp(img).removeAlpha().composite(comps).png().toBuffer();
    require('fs').writeFileSync(img, buf);
    console.log(img.split('/').pop(), 'painted white (px per side):', JSON.stringify(cuts));
  }
})();
