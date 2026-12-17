import { mkdir, writeFile } from 'node:fs/promises';
import QRCode from 'qrcode';
import { examples } from '../src/examples.ts';

const folder = new URL('../public/examples/', import.meta.url);
await mkdir(folder, { recursive: true });
for (const [name, example] of Object.entries(examples)) {
  const image = await QRCode.toBuffer(example.request, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 4,
    scale: 10,
  });
  await writeFile(new URL(`${name}.png`, folder), image);
  await writeFile(new URL(`${name}.txt`, folder), example.request);
}
await writeFile(new URL('invoice.txt', folder), examples.match.invoice);
