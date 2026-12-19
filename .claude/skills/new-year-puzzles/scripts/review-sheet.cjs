// Review sheet: each original next to its upscaled version, for checking that nothing changed.
// Usage: node review-sheet.cjs <originalsDir> <upscaledDir> <out.jpg> <nr>...
const sharp = require('sharp');
(async () => {
  const [srcDir, resDir, out, ...nums] = process.argv.slice(2);
  const P = 500, G = 12, LH = 36, comps = []; let y = 0;
  for (const n of nums) {
    comps.push({ input: Buffer.from('<svg width="' + (2 * P + G) + '" height="' + LH + '"><text x="8" y="27" font-size="24" font-family="sans-serif" font-weight="bold" fill="#fff">#' + n + '  original  |  upscaled</text></svg>'), left: 0, top: y },
      { input: await sharp(srcDir + '/' + n + '.png').resize(P, P, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer(), left: 0, top: y + LH },
      { input: await sharp(resDir + '/' + n + '.png').resize(P, P, { fit: 'fill' }).png().toBuffer(), left: P + G, top: y + LH });
    y += LH + P + G;
  }
  await sharp({ create: { width: 2 * P + G, height: y, channels: 3, background: '#222' } }).composite(comps).jpeg({ quality: 90 }).toFile(out);
})();
