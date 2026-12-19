// Paints the top <px> rows white: removes a stray number an AI model drew in the margin above the frame.
// Usage: node paint-top-margin.cjs <image.png> <px>   (edits in place)
const sharp = require('sharp');
(async () => {
  const [img, px] = process.argv.slice(2);
  const { width } = await sharp(img).metadata();
  const buf = await sharp(img).composite([{ input: { create: { width, height: +px, channels: 3, background: '#fff' } }, left: 0, top: 0 }]).png().toBuffer();
  require('fs').writeFileSync(img, buf);
})();
