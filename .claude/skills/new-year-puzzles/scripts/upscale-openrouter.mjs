// Faithful upscale through an image-output model on OpenRouter, 5 requests at a time.
// Usage: node upscale-openrouter.mjs <model-id> <outDir> <image>...   (key: ~/.config/openrouter.key)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const [model, outDir, ...files] = process.argv.slice(2);
const key = readFileSync(process.env.HOME + '/.config/openrouter.key', 'utf8').replace(/[^A-Za-z0-9_-]/g, '');
const prompt = 'Upscale this illustration to a high-resolution 1024x1024 version. This is a faithful restoration task, not a creative one: keep the exact same composition, framing, colors, shapes, every letter, symbol and number exactly as they are, including the white border and the small number in the corner. Do not add, remove or reinterpret anything. Only remove blur and JPEG artifacts and make edges and lines crisp, as if it were the original high-resolution print.';
mkdirSync(outDir, { recursive: true });
let total = 0;
const one = async f => {
  const body = { model, modalities: ['image', 'text'], image_config: { aspect_ratio: '1:1' },
    messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:image/png;base64,' + readFileSync(f).toString('base64') } }] }] };
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  const url = j.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (!url) { console.log(f, 'NO IMAGE', r.status, JSON.stringify(j).slice(0, 300)); return; }
  writeFileSync(outDir + '/' + f.split('/').pop(), Buffer.from(url.split(',')[1], 'base64'));
  total += j.usage?.cost ?? 0;
  console.log(f.split('/').pop(), 'cost $' + j.usage?.cost);
};
const queue = [...files];
await Promise.all(Array.from({ length: 5 }, async () => { while (queue.length) await one(queue.shift()); }));
console.log('total cost $' + total.toFixed(2));
