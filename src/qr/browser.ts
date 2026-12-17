import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url&inline';
import { checkHeader, MAX_BYTES, type QrCode, QrError } from './limits.ts';
import Reader from './reader.worker.ts?worker&inline';

export async function decodeImage(file: File, signal: AbortSignal): Promise<string> {
  if (file.size > MAX_BYTES) throw new QrError('IMAGE_SIZE');
  const bytes = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  checkHeader(bytes);
  return new Promise((resolve, reject) => {
    const worker = new Reader();
    const stop = () => {
      worker.terminate();
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    };
    const abort = () => {
      stop();
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      stop();
      reject(new QrError('QR_TIMEOUT'));
    }, 12_000);
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = () => {
      stop();
      reject(new QrError('QR_UNAVAILABLE'));
    };
    worker.onmessage = (event: MessageEvent<{ value: string } | { error: QrCode }>) => {
      stop();
      if ('error' in event.data) reject(new QrError(event.data.error));
      else resolve(event.data.value);
    };
    // Bundle the data URL once in the main module, outside the inline worker.
    worker.postMessage({ bytes, wasmUrl }, [bytes.buffer]);
  });
}
