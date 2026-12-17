import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PNG } from 'pngjs';
import QRCode from 'qrcode';
import { inspect } from '../src/core/inspect.ts';
import { examples } from '../src/examples.ts';
import { MAX_BYTES } from '../src/qr/limits.ts';
import { decodeImageBytes } from '../src/qr/node.ts';

test('invisible or partially transparent QR pixels cannot yield a match', async () => {
  const png = PNG.sync.read(await QRCode.toBuffer(examples.match.request, { width: 260 }));
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 0;
  await assert.rejects(decodeImageBytes(PNG.sync.write(png)), { code: 'IMAGE_ALPHA' });
  for (let i = 3; i < png.data.length; i += 4) png.data[i] = 255;
  for (const filterType of [0, 1, 2, 3, 4]) {
    for (const colorType of [4, 6] as const) {
      png.data[png.data.length - 1] = 255;
      const opts = { colorType, filterType };
      assert.equal(await decodeImageBytes(PNG.sync.write(png, opts)), examples.match.request);
      png.data[png.data.length - 1] = 254;
      await assert.rejects(decodeImageBytes(PNG.sync.write(png, opts)), { code: 'IMAGE_ALPHA' });
    }
  }
});

test('corrupt and concatenated PNGs are rejected before comparison', async () => {
  const image = await QRCode.toBuffer(examples.match.request);
  await assert.rejects(decodeImageBytes(Buffer.concat([image, image])), { code: 'IMAGE_FORMAT' });
  const corrupt = Buffer.from(image);
  corrupt[corrupt.length - 1] = 0;
  await assert.rejects(decodeImageBytes(corrupt), { code: 'IMAGE_FORMAT' });
});

test('real images agree with their separate text requests and expected verdicts', async () => {
  for (const [name, example] of Object.entries(examples)) {
    const bytes = await QRCode.toBuffer(example.request, { width: 480 });
    const actual = await decodeImageBytes(bytes);
    assert.equal(actual, example.request);
    assert.equal(
      inspect(actual, { invoice: example.invoice }).status,
      name === 'match' ? 'match' : 'mismatch',
    );
  }
});

test('invalid, oversized and empty images fail before a payment verdict', async () => {
  await assert.rejects(decodeImageBytes(Buffer.from('<svg></svg>')), { code: 'IMAGE_FORMAT' });
  await assert.rejects(decodeImageBytes(new Uint8Array(MAX_BYTES + 1)), { code: 'IMAGE_SIZE' });
  const white = new PNG({ width: 300, height: 300 });
  white.data.fill(255);
  const blank = PNG.sync.write(white);
  await assert.rejects(decodeImageBytes(blank), { code: 'QR_MISSING' });
  const photo = await QRCode.toBuffer(examples.match.request);
  photo.writeUInt32BE(65535, 16);
  await assert.rejects(decodeImageBytes(photo), { code: 'IMAGE_SIZE' });
});

test('multiple QR codes fail closed even when the first appears correct', async () => {
  const composite = new PNG({ width: 1024, height: 512 });
  const left = PNG.sync.read(await QRCode.toBuffer(examples.match.request, { width: 512 }));
  const right = PNG.sync.read(await QRCode.toBuffer(examples.split.request, { width: 512 }));
  PNG.bitblt(left, composite, 0, 0, 512, 512, 0, 0);
  PNG.bitblt(right, composite, 0, 0, 512, 512, 512, 0);
  await assert.rejects(decodeImageBytes(PNG.sync.write(composite)), { code: 'QR_MULTIPLE' });
});

test('QR is read as raw plain bytes and never followed or silently truncated', async () => {
  const external = 'https://example.invalid/secret?next=zcash:';
  assert.equal(await decodeImageBytes(await QRCode.toBuffer(external)), external);
  for (const value of [`${examples.match.request}\0`, 'Пример', `${examples.match.request}\n`]) {
    await assert.rejects(decodeImageBytes(await QRCode.toBuffer(value)), { code: 'QR_ENCODING' });
  }
  assert.equal(
    await decodeImageBytes(await QRCode.toBuffer(examples.match.request)),
    examples.match.request,
  );
});

test('checked-in images are independently reproducible demo inputs', async () => {
  const text = (name: string) =>
    readFileSync(new URL(`../public/examples/${name}.txt`, import.meta.url), 'utf8');
  assert.equal(text('invoice'), examples.match.invoice);
  for (const [name, example] of Object.entries(examples)) {
    assert.equal(text(name), example.request);
    const bytes = readFileSync(new URL(`../public/examples/${name}.png`, import.meta.url));
    assert.equal(await decodeImageBytes(bytes), example.request);
  }
});
