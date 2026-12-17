import type { Output, Request } from './request.ts';

type Field = 'address' | 'amount' | 'memo' | 'label' | 'message' | 'extensions';
export type Difference =
  | { kind: 'network' }
  | { kind: 'extra'; actual: number }
  | { kind: 'missing'; expected: number }
  | { kind: Field; actual: number; expected: number };

function addressKey(output: Output) {
  const kind = output.addressInfo.kind;
  // Base58Check is case-sensitive. All-uppercase Bech32(m) is a presentation form.
  return kind === 'p2sh' || kind === 'p2pkh' ? output.address : output.address.toLowerCase();
}

function sameBytes(a?: Uint8Array, b?: Uint8Array) {
  if (a === undefined || b === undefined) return a === b;
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

function fields(a: Output, b: Output): Field[] {
  const changed: Field[] = [];
  if (addressKey(a) !== addressKey(b)) changed.push('address');
  if (a.amount !== b.amount) changed.push('amount');
  if (!sameBytes(a.memo, b.memo)) changed.push('memo');
  if (a.label !== b.label) changed.push('label');
  if (a.message !== b.message) changed.push('message');
  const extras = Object.keys(a.otherParams);
  if (
    extras.length !== Object.keys(b.otherParams).length ||
    extras.some(
      (key) => !Object.hasOwn(b.otherParams, key) || a.otherParams[key] !== b.otherParams[key],
    )
  ) {
    changed.push('extensions');
  }
  return changed;
}

function networkMismatch(a: Request, b: Request) {
  if (a.network === b.network) return false;
  // Testnet P2PKH/P2SH addresses can also represent regtest. Don't infer a chain.
  if (a.network === 'test-or-regtest' || b.network === 'test-or-regtest') {
    return a.network === 'main' || b.network === 'main';
  }
  return true;
}

export function compare(request: Request, invoice: Request): Difference[] {
  const diffs: Difference[] = [];
  if (networkMismatch(request, invoice)) diffs.push({ kind: 'network' });
  const actual = new Set(request.outputs);
  const expected = new Set(invoice.outputs);
  function pair(matches: (a: Output, b: Output) => boolean) {
    for (const a of actual) {
      for (const b of expected) {
        if (!matches(a, b)) continue;
        for (const kind of fields(a, b)) diffs.push({ kind, actual: a.index, expected: b.index });
        actual.delete(a);
        expected.delete(b);
        break;
      }
    }
  }

  // Match the complete multiset *first*. Amount totals, order or a repeated address
  // must never cause the same receiver to satisfy two invoice lines.
  pair((a, b) => fields(a, b).length === 0);
  // Remaining pairing is solely diagnostic. Every remaining line differs.
  pair((a, b) => addressKey(a) === addressKey(b) && a.amount === b.amount);
  pair((a, b) => addressKey(a) === addressKey(b));
  pair((a, b) => a.index === b.index);
  pair(() => true);
  for (const a of actual) diffs.push({ kind: 'extra', actual: a.index });
  for (const b of expected) diffs.push({ kind: 'missing', expected: b.index });
  return diffs;
}
