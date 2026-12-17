import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import QRCode from 'qrcode';

const [destination, ...extra] = process.argv.slice(2);
if (!destination || extra.length)
  throw new Error('Usage: node scripts/checkout-rehearsal-render.mjs <checkout-output-folder>');
const out = resolve(destination);
const config = JSON.parse(
  await readFile(
    new URL('../examples/staging-checkout/checkout/catalog.json', import.meta.url),
    'utf8',
  ),
);
if (
  config.format !== 'checkout-display-input/v1' ||
  config.network !== 'testnet' ||
  config.currency !== 'TZEC' ||
  !/^ztestsapling1[a-z0-9]+$/.test(config.recipient)
) {
  throw new Error('This renderer accepts only the public staging catalog');
}

const safeText = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

await mkdir(out, { recursive: true });
for (const cart of config.carts) {
  if (!/^QA-[0-9]{3}$/.test(cart.id) || !/^[0-9]+\.[0-9]{1,8}$/.test(cart.listedAmount)) {
    throw new Error('Invalid staging cart');
  }
  // Checkout side: display amount comes exclusively from the storefront catalog.
  const uri = 'zcash:'.concat(config.recipient, '?amount=', cart.listedAmount);
  const png = await QRCode.toBuffer(uri, {
    type: 'png',
    width: 560,
    margin: 4,
    errorCorrectionLevel: 'M',
  });
  const file = cart.id.concat('.png');
  const dataUri = 'data:image/png;base64,'.concat(png.toString('base64'));
  const page = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">",
    '<title>Staging checkout</title><style>',
    'body{font:1rem system-ui;background:#f1f5f9;color:#182235;margin:0;padding:2rem}',
    'main{max-width:29rem;margin:auto;background:#fff;border:1px solid #ced7e1;border-radius:1rem;padding:1.5rem}',
    'img{display:block;width:min(100%,18rem);height:auto;margin:1rem 0}a{color:#174896}',
    '.notice{color:#37475c}.total{font-size:1.3rem}',
    '</style></head><body><main>',
    '<p class="notice">Testnet only. Do not pay. Synthetic checkout rehearsal.</p>',
    '<h1>'.concat(safeText(config.store), ' checkout</h1>'),
    '<p>Order <strong>'.concat(cart.id, '</strong> · ', safeText(cart.item), '</p>'),
    '<p class="total">Total <strong>'.concat(
      cart.listedAmount,
      ' ',
      config.currency,
      '</strong></p>',
    ),
    '<img width="560" height="560" alt="Payment QR" src="'.concat(dataUri, '">'),
    '<a download="'.concat(file, '" href="', dataUri, '">Save payment QR PNG</a>'),
    '</main></body></html>',
  ].join('\n');
  await writeFile(join(out, file), png);
  await writeFile(join(out, cart.id.concat('.html')), page);
}
