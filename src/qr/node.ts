import { readFileSync } from 'node:fs';
import { decode } from './decode.ts';

const wasm = readFileSync(new URL(import.meta.resolve('zxing-wasm/reader/zxing_reader.wasm')));
const binary = Uint8Array.from(wasm).buffer;
export function decodeImageBytes(bytes: Uint8Array): Promise<string> {
  return decode(bytes, binary);
}
