// Reads answer lengths and the highlighted-column position from a photo/scan of the "antwoordblad".
// Usage: node read-grid.cjs <image> <out.json> [expectedRows=40]   (diagnostics go to the console)
const sharp = require('sharp');
(async () => {
  const [img, out, expectedArg] = process.argv.slice(2);
  const expected = +(expectedArg || 40);
  const { data, info } = await sharp(img).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const px = (x, y) => { const i = (y * W + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
  const grey = (x, y) => { const [r, g, b] = px(x, y); return (r + g + b) / 3; };
  const isHighlight = (x, y) => { const [r, g, b] = px(x, y); return r > 180 && g > 200 && b < 170 && g - b > 60; };
  const dark = (x, y, dx, dy) => grey(x, y) < Math.min(grey(x - dx, y - dy), grey(x + dx, y + dy)) - 40;
  const cluster = a => { const r = []; for (const v of a) { if (r.length && v - r.at(-1).e <= 2) r.at(-1).e = v; else r.push({ s: v, e: v }); } return r.map(c => Math.round((c.s + c.e) / 2)); };
  const median = a => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];

  // 1. highlighted column: the x-range with the most highlight-coloured pixels
  const counts = Array.from({ length: W }, (_, x) => { let c = 0; for (let y = 0; y < H; y += 2) c += isHighlight(x, y); return c; });
  const peak = Math.max(...counts);
  const xs = counts.map((c, x) => c > peak * 0.6 ? x : -1).filter(x => x >= 0);
  const colL = xs[0] - 1, colR = xs.at(-1) + 1, w = colR - colL;
  // 2. horizontal grid lines along the right edge of that column (row labels sit top-left, away from it)
  const lx = colR - 4;
  const hy = []; for (let y = 5; y < H - 5; y++) if (dark(lx, y, 0, 4)) hy.push(y);
  const raw = cluster(hy);
  const h = median(raw.slice(1).map((v, i) => v - raw[i]).filter(d => d > w * 0.6));
  const lines = [raw[0]];
  for (const v of raw) if (Math.abs(v - lines.at(-1) - h) <= h * 0.25) lines.push(v);
  console.error({ colL, colR, cellWidth: w, rowHeight: h, rows: lines.length - 1 });
  // 3. per row: walk left and right from the column, one cell at a time, while a vertical border exists
  const findV = (x0, y) => { for (let d = 0; d <= 4; d++) for (const x of [x0 - d, x0 + d]) if (x > 4 && x < W - 4 && dark(x, y, 4, 0)) return x; return null; };
  const answers = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const y = Math.round(lines[i] + 0.75 * (lines[i + 1] - lines[i]));
    let left = 0, x = colL; for (let nx; (nx = findV(x - w, y)) !== null; x = nx) left++;
    let right = 0; x = colR; for (let nx; (nx = findV(x + w, y)) !== null; x = nx) right++;
    answers.push({ answerLength: left + 1 + right, solutionIndex: left });
  }
  if (answers.length !== expected) console.error('WARNING: found ' + answers.length + ' rows, expected ' + expected);
  require('fs').writeFileSync(out, '[\n' + answers.map(a => '    {"answerLength": ' + a.answerLength + ', "solutionIndex": ' + a.solutionIndex + '}').join(',\n') + '\n]\n');
  console.table(answers.map((a, i) => ({ nr: i + 1, ...a })));
})();
