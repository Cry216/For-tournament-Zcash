import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Download,
  Eye,
  EyeOff,
  Info,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatZec, memoText } from 'zcash-zip321';
import type { Difference } from '../core/compare.ts';
import { type Inspection, redact } from '../core/inspect.ts';
import { type Output, type Request, visibleText } from '../core/request.ts';
import type { Example } from '../examples.ts';
import { useCopy } from '../i18n.ts';
import { CopyButton } from './Clipboard.tsx';
import { Examples } from './Examples.tsx';

type Report = Exclude<Inspection, { status: 'invalid' }>;
type ResultProps = {
  result: Report;
  example?: Example;
  reset: () => void;
  edit: (invoice?: boolean) => void;
  tryExample: (name: Example) => void;
};

const banners = {
  match: [ShieldCheck, 'matchTitle', 'matchDesc'],
  mismatch: [ShieldAlert, 'mismatchTitle', 'mismatchDesc'],
  inspected: [ScanLine, 'inspectedTitle', 'inspectedDesc'],
} as const;

function saveReport(result: Report) {
  const blob = new Blob([`${JSON.stringify(redact(result), null, 2)}\n`], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.download = 'zecguard-report.json';
  anchor.href = url;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Amount({ value }: { value?: bigint }) {
  const { t } = useCopy();
  return value === undefined ? (
    <span className="muted">{t('unspecified')}</span>
  ) : (
    <span className="money">
      {formatZec(value)} <span>ZEC</span>
    </span>
  );
}

function NetworkName({ request }: { request: Request }) {
  const { t } = useCopy();
  return request.network === 'test-or-regtest'
    ? t('networkAmbiguous')
    : ({ main: 'Mainnet', test: 'Testnet', regtest: 'Regtest' } as const)[request.network];
}

function Memo({ bytes }: { bytes: Uint8Array }) {
  const { t } = useCopy();
  const [open, setOpen] = useState(false);
  const text = memoText(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ');
  return (
    <div className="memo">
      <button
        className="plain-action"
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {open ? <EyeOff /> : <Eye />}
        {t(open ? 'hide' : 'reveal')} · {bytes.length} B
      </button>
      {open && (
        <div className="memo-details">
          {text !== undefined && <bdi>{text === '' ? t('empty') : visibleText(text)}</bdi>}
          <small>{t('raw')}</small>
          <code>{hex || '∅'}</code>
        </div>
      )}
    </div>
  );
}

function Extras({ output }: { output: Output }) {
  return (
    <div>
      {Object.entries(output.otherParams).map(([key, value]) => (
        <div key={key} className="mono">
          {key}
          {value === null ? '' : ' = '}
          <bdi>{visibleText(value ?? '')}</bdi>
        </div>
      ))}
    </div>
  );
}

function DifferenceValue({
  request,
  index,
  kind,
}: {
  request: Request;
  index?: number;
  kind: Difference['kind'];
}) {
  const { t } = useCopy();
  if (kind === 'network') return <NetworkName request={request} />;
  const output = request.outputs.find((p) => p.index === index);
  if (!output) return <span className="muted">—</span>;
  switch (kind) {
    case 'amount':
      return <Amount value={output.amount} />;
    case 'memo':
      return output.memo ? <Memo bytes={output.memo} /> : t('unspecified');
    case 'message':
    case 'label': {
      const text = output[kind];
      return text === undefined ? t('unspecified') : <bdi>{visibleText(text) || t('empty')}</bdi>;
    }
    case 'extensions':
      return Object.keys(output.otherParams).length ? <Extras output={output} /> : t('unspecified');
    case 'address':
      return <code>{output.address}</code>;
    case 'missing':
    case 'extra':
      return (
        <>
          <Amount value={output.amount} />
          <code className="break-address">{output.address}</code>
          {output.memo && <Memo bytes={output.memo} />}
        </>
      );
  }
}

function Differences({ diffs, request, invoice }: Extract<Report, { invoice: Request }>) {
  const { t, change } = useCopy();
  return (
    <section className="panel differences">
      <h2>
        <CircleAlert />
        {t('difference')}
        <span className="count">{diffs.length}</span>
      </h2>
      {diffs.map((diff) => {
        const actual = 'actual' in diff ? diff.actual : undefined;
        const expected = 'expected' in diff ? diff.expected : undefined;
        const index = actual ?? expected;
        return (
          <div key={[diff.kind, actual, expected].join('-')} className="diff-row">
            <strong>
              {change(diff.kind)}
              {index !== undefined && (
                <small>
                  {t('output')} #{index}
                </small>
              )}
            </strong>
            <div>
              <small>
                {t('expected')}
                {expected !== undefined && expected !== index ? ` #${expected}` : ''}
              </small>
              <DifferenceValue request={invoice} index={expected} kind={diff.kind} />
            </div>
            <ArrowRight />
            <div>
              <small>{t('actual')}</small>
              <DifferenceValue request={request} index={actual} kind={diff.kind} />
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Payment({ payment: p }: { payment: Output }) {
  const { t } = useCopy();
  const info = p.addressInfo;
  const kind = { sapling: 'Sapling', unified: 'Unified', tex: 'TEX', p2pkh: 'P2PKH', p2sh: 'P2SH' }[
    info.kind
  ];
  const mixed = info.receivers?.some((r) => r.kind === 'p2pkh' || r.kind === 'p2sh');
  return (
    <details className="payment" open>
      <summary>
        <span>
          {t('output')} #{p.index}
        </span>
        <span className="kind">
          {kind}
          {info.transparentOnly ? ` · ${t('transparent')}` : mixed ? ` · ${t('mixed')}` : ''}
        </span>
        <Amount value={p.amount} />
        <ChevronDown />
      </summary>
      <dl>
        <div>
          <dt>{t('recipient')}</dt>
          <dd className="address">
            <code>{p.address}</code>
            <CopyButton text={p.address} />
          </dd>
        </div>
        {info.receivers && (
          <div>
            <dt>{t('receivers')}</dt>
            <dd>{info.receivers.map((r) => r.kind.toUpperCase()).join(' · ')}</dd>
          </div>
        )}
        {p.label !== undefined && (
          <div>
            <dt>{t('label')}</dt>
            <dd>
              <bdi>{visibleText(p.label) || t('empty')}</bdi>
            </dd>
          </div>
        )}
        {p.message !== undefined && (
          <div>
            <dt>{t('message')}</dt>
            <dd>
              <bdi>{visibleText(p.message) || t('empty')}</bdi>
            </dd>
          </div>
        )}
        {p.memo && (
          <div>
            <dt>{t('memo')}</dt>
            <dd>
              <Memo bytes={p.memo} />
            </dd>
          </div>
        )}
        {Object.keys(p.otherParams).length > 0 && (
          <div>
            <dt>{t('extraFields')}</dt>
            <dd>
              <Extras output={p} />
            </dd>
          </div>
        )}
      </dl>
    </details>
  );
}

function memoVerdict(r: Report) {
  if (r.status === 'match' && r.request.outputs.some((output) => output.memo !== undefined)) {
    return 'memoMatches';
  }
  if (r.status !== 'mismatch') return undefined;
  const clearMemoDifference = r.diffs.some((diff) => {
    if (diff.kind !== 'memo') return false;
    const actual = r.request.outputs.find((output) => output.index === diff.actual);
    const expected = r.invoice.outputs.find((output) => output.index === diff.expected);
    if (!actual || !expected || actual.address !== expected.address) return false;
    // Diagnostic pairing may be ambiguous when recipients repeat. A summary
    // is safe only when this exact receiver occurs once on both sides.
    const receiver = actual.address.toLowerCase();
    return (
      r.request.outputs.filter((output) => output.address.toLowerCase() === receiver).length ===
        1 &&
      r.invoice.outputs.filter((output) => output.address.toLowerCase() === receiver).length === 1
    );
  });
  return clearMemoDifference ? 'memoDiffers' : undefined;
}

export function Results({ result: r, example, reset, edit, tryExample }: ResultProps) {
  const { t, note } = useCopy();
  const [Icon, title, desc] = banners[r.status];
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (r) heading.current?.focus({ preventScroll: true });
  }, [r]);
  const showInvoice = r.status !== 'inspected';
  const memoStatus = memoVerdict(r);
  const sourceCaution = r.warnings.includes('IDENTICAL_INPUTS');
  const StatusIcon = sourceCaution ? AlertTriangle : Icon;
  const otherWarnings = r.warnings.filter((code) => code !== 'IDENTICAL_INPUTS');
  const description = [
    'report-verdict-description',
    ...(showInvoice ? ['report-invoice-source'] : []),
    ...(sourceCaution ? ['report-identical-inputs'] : []),
    ...(memoStatus ? ['report-memo-status'] : []),
  ].join(' ');
  return (
    <div className="results">
      <div className="result-navigation">
        <button className="back" type="button" onClick={() => edit()}>
          <ArrowLeft />
          {t(example ? 'backToDraft' : 'edit')}
        </button>
        {example && (
          <span className="tag">
            <span className="dot" />
            {t('titleExample')}
          </span>
        )}
        <button className="extra-action" type="button" onClick={() => saveReport(r)}>
          <Download />
          {t('save')}
        </button>
      </div>
      <div className="result-title">
        <h1>{t('report')}</h1>
        <small>{t('redacted')}</small>
      </div>
      <section
        className={['panel summary', r.status, ...(sourceCaution ? ['source-caution'] : [])].join(
          ' ',
        )}
      >
        <div className="verdict">
          <span className="status-icon">
            <StatusIcon />
          </span>
          <div className="verdict-copy">
            <h2 ref={heading} tabIndex={-1} aria-describedby={description}>
              {t(sourceCaution ? 'independentInvoiceTitle' : title)}
            </h2>
            <p id="report-verdict-description">{t(sourceCaution ? 'notComparedDesc' : desc)}</p>
            {showInvoice && (
              <p id="report-invoice-source" className="invoice-source-reminder">
                {t('guideTwo')}
              </p>
            )}
            {sourceCaution && (
              <p id="report-identical-inputs" className="source-caution-note">
                {note('IDENTICAL_INPUTS')}
              </p>
            )}
            {memoStatus && (
              <p id="report-memo-status" className="memo-status">
                {t(memoStatus)}
              </p>
            )}
          </div>
          {!showInvoice && (
            <button type="button" className="extra-action" onClick={() => edit(true)}>
              {t(sourceCaution ? 'replaceReference' : 'openReference')}
              <ArrowRight />
            </button>
          )}
        </div>
        <div className="metrics">
          <div>
            <small>{t('total')}</small>
            <Amount value={r.request.total} />
          </div>
          {showInvoice && (
            <div>
              <small>{t('expectedTotal')}</small>
              <Amount value={r.invoice.total} />
            </div>
          )}
          <div>
            <small>{t('payees')}</small>
            {r.request.outputs.length}
          </div>
          <div>
            <small>{t('inputNet')}</small>
            <NetworkName request={r.request} />
          </div>
        </div>
      </section>
      {r.status === 'mismatch' && <Differences {...r} />}
      <div className="report-body" key={example || 'input'}>
        <section className="panel payments">
          <h2>
            <ReceiptIcon good={r.status === 'match'} />
            {t('recipients')}
          </h2>
          {r.request.outputs.map((p) => (
            <Payment key={p.index} payment={p} />
          ))}
        </section>
        <aside className="panel review-notes">
          <h2>
            {otherWarnings.length ? <AlertTriangle /> : <Info />}
            {t('warnings')}
          </h2>
          {otherWarnings.map((code) => (
            <p key={code} className="warning">
              {note(code)}
            </p>
          ))}
          <p>{t('privacyThree')}</p>
        </aside>
      </div>
      <div className="result-actions">
        <button className="primary" type="button" onClick={reset}>
          {t('again')}
          <ArrowRight />
        </button>
      </div>
      <Examples choose={tryExample} />
    </div>
  );
}

function ReceiptIcon({ good }: { good: boolean }) {
  return good ? <CheckCircle2 /> : <ScanLine />;
}
