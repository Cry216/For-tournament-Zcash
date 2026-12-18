import type { Network } from 'zcash-zip321';
import { compare, type Difference } from './compare.ts';
import {
  type Issue,
  issueOf,
  type ManualInvoice,
  type Request,
  readRequest,
  type Warning,
  warningsFor,
} from './request.ts';

export type { Network };
export interface Options {
  network?: Network;
  invoice?: string | ManualInvoice;
}

export type Inspection =
  | { status: 'invalid'; issue: Issue }
  | { status: 'inspected'; request: Request; warnings: Warning[] }
  | {
      status: 'match' | 'mismatch';
      request: Request;
      invoice: Request;
      warnings: Warning[];
      diffs: Difference[];
    };

export function inspect(uri: string, options: Options = {}): Inspection {
  let request: Request;
  try {
    request = readRequest(uri, options.network);
  } catch (error) {
    return { status: 'invalid', issue: issueOf(error, 'request') };
  }
  const warnings = warningsFor(request);
  if (options.invoice === undefined) return { status: 'inspected', request, warnings };

  let invoice: Request;
  try {
    invoice = readRequest(options.invoice, options.network);
  } catch (error) {
    return { status: 'invalid', issue: issueOf(error, 'invoice') };
  }
  if (invoice.total === undefined) {
    return {
      status: 'invalid',
      issue: { source: 'invoice', code: 'INVOICE_AMOUNT_REQUIRED', field: 'amount' },
    };
  }
  // Identical text is not enough to treat this request as independently compared.
  // Different text, by itself, is not proof that its source is independent either.
  if (options.invoice === uri)
    return { status: 'inspected', request, warnings: [...warnings, 'IDENTICAL_INPUTS'] };
  const diffs = compare(request, invoice);
  return { status: diffs.length ? 'mismatch' : 'match', request, invoice, warnings, diffs };
}

// Only controlled vocabulary and counts cross the UI/CLI export boundary.
// Even a hash of a low-entropy memo or amount can reveal a payment.
export function redact(result: Inspection) {
  const base = { schema: 'zecguard/v1', status: result.status };
  if (result.status === 'invalid') {
    return { ...base, source: result.issue.source, error: result.issue.code };
  }
  const summary = {
    ...base,
    network: result.request.network,
    outputs: result.request.outputs.length,
    warnings: result.warnings,
  };
  if (result.status === 'inspected') return summary;
  return { ...summary, expectedOutputs: result.invoice.outputs.length, differences: result.diffs };
}
