import {
  type DecodedAddress,
  formatPaymentRequest,
  MAX_MONEY,
  memoText,
  type Network,
  type Payment,
  parsePaymentRequest,
  parseZec,
  ZIP321Error,
  type ZIP321ErrorCode,
} from 'zcash-zip321';

// Application limits bound the UI, especially worst-case Base58 decoding, independently
// of the more permissive protocol. Never silently truncate a payment or a parameter.
export const MAX_URI = 16_384;
const MAX_ADDRESS = 2_048;
const MAX_OUTPUTS = 128;

export type IssueCode =
  | ZIP321ErrorCode
  | 'INPUT_TOO_LARGE'
  | 'TOTAL_TOO_LARGE'
  | 'INVOICE_AMOUNT_REQUIRED'
  | 'UNSUPPORTED_ASSET'
  | 'UNKNOWN_RECEIVER'
  | 'WALLET_SYNTAX';
export type Issue = { source: 'request' | 'invoice'; code: IssueCode; field?: string };
export type ManualInvoice = { address: string; amount: string; memo?: string };
export type Output = Payment & { addressInfo: DecodedAddress };
export type Request = {
  outputs: Output[];
  network: Network | 'test-or-regtest';
  total?: bigint;
};

class PolicyError extends Error {
  readonly code: IssueCode;
  constructor(code: IssueCode) {
    super(code);
    this.code = code;
  }
}

function fail(code: IssueCode): never {
  throw new PolicyError(code);
}

function preflight(input: string) {
  if (input.length > MAX_URI) fail('INPUT_TOO_LARGE');
  if (!/^zcash:/i.test(input) || /[^\x21-\x7E]/.test(input)) fail('INVALID_URI');
  if (!input.startsWith('zcash:')) fail('WALLET_SYNTAX');
  if (/^zcash:\??$/i.test(input)) fail('NO_PAYMENTS');
  const [address, query = ''] = input.slice(6).split('?', 2);
  if ((address?.length ?? 0) > MAX_ADDRESS) fail('INPUT_TOO_LARGE');
  let count = address ? 1 : 0;
  // The Rust reference treats AMOUNT as an unrelated extension. Intersect
  // the parsers' supported spellings instead of silently rewriting the link.
  for (const pair of query ? query.split('&') : []) {
    const [name = '', value = ''] = pair.split('=', 2);
    if (
      !pair.includes('=') ||
      (name !== name.toLowerCase() &&
        /^(?:(?:address|amount|label|message|memo)(?:\.|$)|req-)/i.test(name))
    )
      fail('WALLET_SYNTAX');
    if (/^address(?:\.\d+)?$/i.test(name)) {
      if (++count > MAX_OUTPUTS || value.length > MAX_ADDRESS) fail('INPUT_TOO_LARGE');
    }
  }
  // A second query mark is outside ZIP-321 and must not bypass field limits.
  if (input.indexOf('?') !== input.lastIndexOf('?')) fail('INVALID_URI');
}

function manualUri(fields: ManualInvoice): string {
  if (
    fields.address.length > MAX_ADDRESS ||
    fields.amount.length > MAX_URI ||
    (fields.memo?.length ?? 0) > MAX_URI
  )
    fail('INPUT_TOO_LARGE');
  if (!/^[A-Za-z0-9]+$/.test(fields.address)) fail('INVALID_ADDRESS');
  if (!/^[0-9.]+$/.test(fields.amount)) fail('INVALID_AMOUNT');
  return formatPaymentRequest([
    {
      address: fields.address,
      amount: parseZec(fields.amount),
      memo: fields.memo,
    },
  ]);
}

export function readRequest(value: string | ManualInvoice, network?: Network): Request {
  const input = typeof value === 'string' ? value : manualUri(value);
  preflight(input);
  const parsed = parsePaymentRequest(input, { network });
  let sum = 0n;
  let complete = true;
  const outputs = parsed.payments.map((p): Output => {
    const info = p.addressInfo;
    if (!info) fail('INVALID_ADDRESS');
    // Only ZEC is comparable. Never let tokens or unknown receivers appear as ZEC.
    if (p.asset) fail('UNSUPPORTED_ASSET');
    if (info.receivers?.some((r) => r.kind === 'unknown')) fail('UNKNOWN_RECEIVER');
    if (p.amount === undefined) complete = false;
    else sum += p.amount;
    if (sum > MAX_MONEY) fail('TOTAL_TOO_LARGE');
    return { ...p, addressInfo: info };
  });
  return {
    outputs,
    network: parsed.network ?? 'test-or-regtest',
    total: complete ? sum : undefined,
  };
}

export function issueOf(error: unknown, source: Issue['source']): Issue {
  if (error instanceof PolicyError) return { source, code: error.code };
  if (error instanceof ZIP321Error) {
    // Library messages can contain complete URIs or user-defined parameter names.
    const field = error.param;
    if (field && /^(amount|address|message|memo|label|req-asset)(\.\d{1,4})?$/i.test(field)) {
      return { source, code: error.code, field };
    }
    return { source, code: error.code };
  }
  throw error;
}

export type Warning =
  | 'IDENTICAL_INPUTS'
  | 'MULTIPLE'
  | 'AMOUNT_OPEN'
  | 'TRANSPARENT'
  | 'ZERO_VALUE'
  | 'EXTENSIONS'
  | 'INVISIBLE_TEXT'
  | 'BINARY_MEMO'
  | 'TRANSPARENT_FALLBACK';

const hidden = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
export function visibleText(text: string): string {
  return Array.from(text, (c) =>
    hidden.test(c) ? `[U+${c.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')}]` : c,
  ).join('');
}

export function warningsFor(request: Request): Warning[] {
  const warnings = new Set<Warning>();
  if (request.outputs.length > 1) warnings.add('MULTIPLE');
  for (const p of request.outputs) {
    if (p.addressInfo.transparentOnly) warnings.add('TRANSPARENT');
    if (p.addressInfo.receivers?.some((r) => r.kind === 'p2pkh' || r.kind === 'p2sh')) {
      warnings.add('TRANSPARENT_FALLBACK');
    }
    if (p.amount === undefined) warnings.add('AMOUNT_OPEN');
    if (p.amount === 0n) warnings.add('ZERO_VALUE');
    if (Object.keys(p.otherParams).length) warnings.add('EXTENSIONS');
    const text = p.memo && memoText(p.memo);
    if (p.memo && text === undefined) warnings.add('BINARY_MEMO');
    if (
      [p.label, p.message, text, ...Object.values(p.otherParams)].some((t) => t && hidden.test(t))
    ) {
      warnings.add('INVISIBLE_TEXT');
    }
  }
  return [...warnings];
}
