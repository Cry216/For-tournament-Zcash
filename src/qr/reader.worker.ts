import { decode } from './decode.ts';
import { QrError } from './limits.ts';

self.onmessage = async (event: MessageEvent<{ bytes: Uint8Array; wasmUrl: string }>) => {
  try {
    const { bytes, wasmUrl } = event.data;
    if (!wasmUrl.startsWith('data:') || !wasmUrl.includes(';base64,'))
      throw new QrError('QR_UNAVAILABLE');
    const data = atob(wasmUrl.slice(wasmUrl.indexOf(',') + 1));
    const wasm = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) wasm[i] = data.charCodeAt(i);
    self.postMessage({ value: await decode(bytes, wasm.buffer) });
  } catch (error) {
    self.postMessage({ error: error instanceof QrError ? error.code : 'QR_UNAVAILABLE' });
  }
};
