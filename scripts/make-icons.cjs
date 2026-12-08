// Genereert PNG-iconen uit public/icons/icon.svg met de meegeleverde Chromium.
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '../public/icons');
const svg = readFileSync(path.join(dir, 'icon.svg'), 'utf8');
(async () => {
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [size, file, pad] of [[192, 'icon-192.png', 0], [512, 'icon-512.png', 0], [512, 'icon-512-maskable.png', 0.12]]) {
  await page.setViewportSize({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  await page.setContent(`<body style="margin:0;background:#009c82;display:grid;place-items:center;width:${size}px;height:${size}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</body>`);
  await page.screenshot({ path: path.join(dir, file) });
}
await browser.close();
console.log('iconen gemaakt');
})();
