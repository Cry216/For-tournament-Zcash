export const MAX_BYTES = 5 * 1024 * 1024;
const MAX_SIDE = 6_000;
const MAX_PIXELS = 12_000_000;

export type QrCode =
  | 'IMAGE_SIZE'
  | 'IMAGE_ALPHA'
  | 'IMAGE_FORMAT'
  | 'IMAGE_PNG_ONLY'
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
    return;
  }
  // Recognize ordinary JPEG by its file signature and stop before decoding.
  if (bytes[0] === 0xff && bytes[1] === 0xd8) throw new QrError('IMAGE_PNG_ONLY');
  throw new QrError('IMAGE_FORMAT');
}
