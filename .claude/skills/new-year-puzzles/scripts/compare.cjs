// Side-by-side comparison of one puzzle across upscalers, 3 per row at 800px (the zoom-view size).
// Usage: node compare.cjs <original.png> <out.jpg> <label=dir>...   (each dir holds <same name>.png)
const sharp = require('sharp');
(async () => {
  const [orig, out, ...sets] = process.argv.slice(2);
  const P = 800, G = 20, LH = 50, name = orig.split('/').pop();
  const panels = [['Original (browser enlargement)', await sharp(orig).resize(P, P, { fit: 'inside', kernel: 'lanczos3' }).png().toBuffer()]];
  for (const s of sets) { const [lbl, dir] = s.split('='); panels.push([lbl, await sharp(dir + '/' + name).resize(P, P, { fit: 'inside' }).png().toBuffer()]); }
  const rows = Math.ceil(panels.length / 3), comps = [];
  panels.forEach(([lbl, buf], i) => {
    const x = (i % 3) * (P + G), y = Math.floor(i / 3) * (P + LH + G);
    comps.push({ input: Buffer.from('<svg width="' + P + '" height="' + LH + '"><text x="10" y="36" font-size="30" font-family="sans-serif" font-weight="bold" fill="#fff">' + (i ? String.fromCharCode(64 + i) + '. ' : '') + lbl + '</text></svg>'), left: x, top: y }, { input: buf, left: x, top: y + LH });
  });
  await sharp({ create: { width: 3 * P + 2 * G, height: rows * (P + LH + G), channels: 3, background: '#222' } }).composite(comps).jpeg({ quality: 92 }).toFile(out);
})();
