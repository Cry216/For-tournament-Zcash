import { QrError } from './limits.ts';

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc;
});

function checksum(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ (crcTable[(crc ^ byte) & 255] ?? 0);
  return ~crc >>> 0;
}

function invalid(): never {
  throw new QrError('IMAGE_FORMAT');
}

// Only a single, non-interlaced, at-most-8-bit PNG. Validate CRCs and collect
// the compressed scanlines without trusting a chunk length for allocation.
function scanlines(bytes: Uint8Array, view: DataView) {
  const result = new Uint8Array(bytes.length);
  let length = 0;
  let ended = false;
  for (let start = 8; start + 12 <= bytes.length; ) {
    const size = view.getUint32(start);
    const tag = view.getUint32(start + 4);
    const end = start + 8 + size;
    if (end + 4 > bytes.length || checksum(bytes.subarray(start + 4, end)) !== view.getUint32(end))
      invalid();
    if (tag === 0x74524e53) throw new QrError('IMAGE_ALPHA'); // tRNS
    if (tag === 0x6163544c || tag === 0x6663544c || tag === 0x66644154) invalid(); // APNG
    if (tag === 0x49484452 && start !== 8) invalid(); // repeated IHDR
    if (tag === 0x49444154) {
      if (ended) invalid();
      result.set(bytes.subarray(start + 8, end), length);
      length += size;
    } else if (length) ended = true;
    if (tag === 0x49454e44) {
      if (size || !length || end + 4 !== bytes.length) invalid();
      return result.subarray(0, length);
    }
    start = end + 4;
  }
  return invalid();
}

// With all prior alpha samples proven opaque, the PNG filter predictor for
// the alpha channel depends only on whether the left and upper pixels exist.
// At an edge the missing sample is zero. Paeth selects 255 whenever either exists.
function opaqueByte(filter: number, left: boolean, up: boolean): number {
  switch (filter) {
    case 0:
      return 255;
    case 1:
      return left ? 0 : 255;
    case 2:
      return up ? 0 : 255;
    case 3:
      return 255 - Math.floor(((left ? 255 : 0) + (up ? 255 : 0)) / 2);
    case 4:
      return left || up ? 0 : 255;
    default:
      return invalid();
  }
}

// The QR reader discards alpha when loading a PNG as luminance. Check it
// first, otherwise even a completely invisible QR could produce a match.
// Stream short input blocks and stop at the declared raster size.
export async function validatePng(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  const depth = view.getUint8(24);
  const color = view.getUint8(25);
  const channels = [1, 0, 3, 1, 2, 0, 4][color];
  if (
    !channels ||
    ![1, 2, 4, 8].includes(depth) ||
    (channels > 1 && depth !== 8) ||
    bytes[26] ||
    bytes[27] ||
    bytes[28]
  )
    invalid();
  const compressed = scanlines(bytes, view);
  const stride = 1 + Math.ceil((width * channels * depth) / 8);
  const hasAlpha = color === 4 || color === 6;
  let cursor = 0;
  const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (cursor >= compressed.length) return controller.close();
      controller.enqueue(compressed.subarray(cursor, cursor + 2048));
      cursor += 2048;
    },
  });
  const reader = stream.pipeThrough(new DecompressionStream('deflate')).getReader();
  let position = 0;
  let filter = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (position + value.length > stride * height) invalid();
      for (const byte of value) {
        const column = position % stride;
        if (column === 0) {
          if (byte > 4) invalid();
          filter = byte;
        } else if (
          hasAlpha &&
          column % channels === 0 &&
          byte !== opaqueByte(filter, column > channels, position >= stride)
        ) {
          throw new QrError('IMAGE_ALPHA');
        }
        position++;
      }
    }
    if (position !== stride * height) invalid();
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (error instanceof QrError) throw error;
    invalid();
  }
}
