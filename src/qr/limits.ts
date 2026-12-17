export const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 6_000;
const MAX_PIXELS = 12_000_000;

export type QrCode =
  | 'IMAGE_SIZE'
  | 'IMAGE_ALPHA'
  | 'IMAGE_FORMAT'
  | 'QR_MISSING'
  | 'QR_MULTIPLE'
  | 'QR_ENCODING'
  | 'QR_TIMEOUT'
  | 'QR_UNAVAILABLE';

export class QrError extends Error {
  readonly code: QrCode;
  constructor(code: QrCode) {
    super(code);
    this.code = code;
  }
}

function dimensions(width: number, height: number) {
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
    throw new QrError('IMAGE_SIZE');
  }
}

export function isImage(bytes: Uint8Array) {
  return bytes[0] === 0x89 || bytes[0] === 0xff;
}

// Locate the end of one entropy-coded scan. FF00 is a literal byte and
// restart markers belong to the scan. A progressive JPEG can have many scans.
function afterScan(bytes: Uint8Array, start: number) {
  let cursor = start;
  while (cursor < bytes.length) {
    const marker = bytes.indexOf(0xff, cursor);
    if (marker < 0) break;
    cursor = marker + 1;
    while (bytes[cursor] === 0xff) cursor++;
    const code = bytes[cursor++];
    if (code === undefined) break;
    if (code !== 0 && (code < 0xd0 || code > 0xd7)) return marker;
  }
  throw new QrError('IMAGE_FORMAT');
}

function checkJpeg(bytes: Uint8Array, view: DataView) {
  let frame = false;
  let scanned = false;
  let offset = 2;
  while (offset + 2 <= bytes.length && bytes[offset] === 0xff) {
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9 && scanned && offset === bytes.length) return;
    if (marker === undefined || marker === 0xd8 || marker === 0xd9 || offset + 2 > bytes.length)
      break;
    const size = view.getUint16(offset);
    if (size < 2 || offset + size > bytes.length) break;
    if ([0xc0, 0xc1, 0xc2].includes(marker)) {
      if (frame || size < 8) break;
      dimensions(view.getUint16(offset + 5), view.getUint16(offset + 3));
      frame = true;
    }
    offset += size;
    if (marker === 0xda) {
      if (!frame) break;
      scanned = true;
      offset = afterScan(bytes, offset);
    }
  }
  // A decoder may happily return the first image in a concatenated pair.
  throw new QrError('IMAGE_FORMAT');
}

// Read the size before passing untrusted compressed bytes to the WASM decoder.
export function checkHeader(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_BYTES) throw new QrError('IMAGE_SIZE');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (
    bytes.length >= 33 &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    view.getUint32(8) === 13 &&
    view.getUint32(12) === 0x49484452
  ) {
    dimensions(view.getUint32(16), view.getUint32(20));
    return 'png';
  }
  if (bytes.length >= 4 && view.getUint16(0) === 0xffd8) {
    checkJpeg(bytes, view);
    return 'jpeg';
  }
  throw new QrError('IMAGE_FORMAT');
}
