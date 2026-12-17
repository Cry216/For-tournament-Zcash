import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { checkHeader, QrError } from './limits.ts';
import { validatePng } from './png.ts';

// Emscripten asks for a filename even with wasmBinary. A deliberately empty
// data URL keeps any fallback local and unusable if the bundled bytes fail.
const localOnly = () => 'data:application/wasm;base64,';

export async function decode(bytes: Uint8Array, wasmBinary: ArrayBuffer): Promise<string> {
  if (checkHeader(bytes) === 'png') await validatePng(bytes);
  try {
    // Supply bytes, not just a path. The reader's default URL points to a public CDN.
    await prepareZXingModule({
      fireImmediately: true,
      overrides: { wasmBinary, locateFile: localOnly },
    });
    const results = await readBarcodes(bytes, {
      formats: ['QRCode'],
      textMode: 'Plain',
      maxNumberOfSymbols: 2,
    });
    if (results.length > 1) throw new QrError('QR_MULTIPLE');
    const symbol = results[0];
    if (!symbol?.isValid) throw new QrError('QR_MISSING');
    // No partial structured append or transport-level recoding. ZIP-321 is ASCII.
    if (
      symbol.sequenceSize !== -1 ||
      !symbol.bytes.length ||
      symbol.bytes.some((b) => b < 0x21 || b > 0x7e) ||
      String.fromCharCode(...symbol.bytes) !== symbol.text
    )
      throw new QrError('QR_ENCODING');
    return symbol.text;
  } catch (error) {
    if (error instanceof QrError) throw error;
    throw new QrError('QR_UNAVAILABLE');
  }
}
