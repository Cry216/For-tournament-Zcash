import {
  ArrowRight,
  ChevronDown,
  CircleAlert,
  ClipboardPaste,
  FileImage,
  Link2,
  LockKeyhole,
  QrCode,
  ReceiptText,
  RotateCcw,
  ScanLine,
  Upload,
  X,
} from 'lucide-react';
import { type ClipboardEvent, type DragEvent, useEffect, useRef, useState } from 'react';
import { type Inspection, inspect, type Network } from '../core/inspect.ts';
import { unwrapTextLink } from '../core/text-input.ts';
import { type Example, examples } from '../examples.ts';
import { useCopy } from '../i18n.ts';
import { decodeImage } from '../qr/browser.ts';
import { type QrCode as ImageIssue, QrError } from '../qr/limits.ts';
import { Examples } from './Examples.tsx';
import { Results } from './Results.tsx';

type Draft = {
  source: 'link' | 'image';
  link: string;
  network: Network | '';
  reference: 'manual' | 'link';
  address: string;
  amount: string;
  memo: string;
  invoice: string;
};
type SingleLine = 'address' | 'amount' | 'memo';
const blank: Draft = {
  source: 'link',
  link: '',
  network: '',
  reference: 'link',
  address: '',
  amount: '',
  memo: '',
  invoice: '',
};

function optionsFor(draft: Draft) {
  const { address, amount, memo, reference, invoice, network } = draft;
  const details =
    address || amount || memo ? { address, amount, memo: memo || undefined } : undefined;
  return {
    network: network || undefined,
    // Only a truly empty field means no reference was supplied. A pasted
    // terminator without a URI remains an invalid invoice, not a decode-only run.
    invoice:
      reference === 'link' ? (invoice === '' ? undefined : unwrapTextLink(invoice)) : details,
  };
}

// Keep a terminator-only or actually multiline transfer intact so a second
// pass at submission cannot turn it into an absent or valid reference.
function uriDraft(text: string): string {
  const unwrapped = unwrapTextLink(text);
  return unwrapped && !/[\r\n]/.test(unwrapped) ? unwrapped : text;
}

type Alert =
  | { image: ImageIssue }
  | { invalid: Extract<Inspection, { status: 'invalid' }> }
  | { message: 'pasteError' | 'missingUri' };

function InputError({ alert }: { alert: Alert }) {
  const { t, issue } = useCopy();
  const detail = 'invalid' in alert ? alert.invalid.issue : undefined;
  return (
    <div className="input-error" role="alert">
      <CircleAlert />
      <div>
        {detail && (
          <strong>
            {t(detail.source === 'request' ? 'reqError' : 'invError')}
            {detail.field && <code>{detail.field}</code>}
          </strong>
        )}
        {'message' in alert
          ? t(alert.message)
          : 'image' in alert
            ? issue(alert.image)
            : issue(alert.invalid.issue.code)}
      </div>
    </div>
  );
}

function Segments({
  choices,
  selected,
  onSelect,
  label,
}: {
  choices: readonly [string, string];
  selected: 0 | 1;
  onSelect: (value: 0 | 1) => void;
  label: string;
}) {
  const SelectedIcon = [Link2, QrCode] as const;
  return (
    <fieldset className="segments" aria-label={label}>
      {([0, 1] as const).map((i) => {
        const Icon = SelectedIcon[i];
        return (
          <button
            key={choices[i]}
            type="button"
            aria-pressed={selected === i}
            onClick={() => onSelect(i)}
          >
            <Icon />
            {choices[i]}
          </button>
        );
      })}
    </fieldset>
  );
}

export function Inspector({ active }: { active: boolean }) {
  const { t } = useCopy();
  const [draft, setDraft] = useState<Draft>(blank);
  const [example, setExample] = useState<Example>();
  const [report, setReport] = useState<Exclude<Inspection, { status: 'invalid' }>>();
  const [alert, setAlert] = useState<Alert>();
  const [rejected, setRejected] = useState<SingleLine[]>([]);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const focusInput = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const invoiceInput = useRef<HTMLInputElement>(null);
  const invoiceLink = useRef<HTMLTextAreaElement>(null);
  const job = useRef<AbortController | null>(null);
  const version = useRef(0);
  const manualRejected = draft.reference === 'manual' && rejected.length > 0;
  const dirty = Object.keys(blank).some(
    (key) => draft[key as keyof Draft] !== blank[key as keyof Draft],
  );
  useEffect(
    () => () => {
      job.current?.abort();
      version.current++;
    },
    [],
  );
  useEffect(() => {
    if (!active) {
      version.current++;
      job.current?.abort();
      setBusy(false);
      setOver(false);
    }
  }, [active]);

  function cancelRead() {
    version.current++;
    job.current?.abort();
    job.current = null;
    setBusy(false);
    setOver(false);
  }

  function change(patch: Partial<Draft>) {
    version.current++;
    setAlert(undefined);
    setRejected((previous) => previous.filter((field) => !Object.hasOwn(patch, field)));
    setDraft((current) => ({ ...current, ...patch }));
  }

  function transferLink(
    field: 'link' | 'invoice',
    event: ClipboardEvent<HTMLTextAreaElement> | DragEvent<HTMLTextAreaElement>,
  ) {
    const transfer = 'clipboardData' in event ? event.clipboardData : event.dataTransfer;
    const text = transfer.getData('text/plain');
    if (!/[\r\n]/.test(text) || transfer.files.length) return;

    // A normal one-line transfer is native. For line endings, insert the
    // candidate ourselves instead of letting the textarea rewrite the clipboard.
    event.preventDefault();
    const element = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = element;
    const next = uriDraft(value.slice(0, start) + text + value.slice(end));
    change({ [field]: next });
    requestAnimationFrame(() => {
      if (!element.isConnected) return;
      const caret = Math.max(0, element.value.length - (value.length - end));
      element.setSelectionRange(caret, caret);
    });
  }

  function singleLine(field: SingleLine, event: ClipboardEvent | DragEvent) {
    // Text inputs silently strip pasted line breaks, turning e.g. '1\n2' into '12'.
    const transfer = 'clipboardData' in event ? event.clipboardData : event.dataTransfer;
    const text = transfer.getData('text/plain');
    if (!text || /[\r\n]/.test(text) || transfer.files.length) {
      event.preventDefault();
      change({ [field]: '' });
      setRejected((previous) => [...previous, field]);
    }
  }

  function lineProps(field: SingleLine) {
    return {
      onPaste: (event: ClipboardEvent) => singleLine(field, event),
      onDrop: (event: DragEvent) => singleLine(field, event),
      'aria-invalid': rejected.includes(field),
    };
  }

  function clear() {
    cancelRead();
    setDraft(blank);
    setRejected([]);
    setAlert(undefined);
    setExample(undefined);
    setReport(undefined);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => focusInput.current?.focus({ preventScroll: true }));
  }

  function show(current: Draft) {
    if (!current.link) {
      setAlert({ message: 'missingUri' });
      focusInput.current?.focus();
      return;
    }
    const link = current.source === 'link' ? unwrapTextLink(current.link) : current.link;
    const result = inspect(link, optionsFor(current));
    if (result.status === 'invalid') {
      setAlert({ invalid: result });
      return;
    }
    cancelRead();
    setAlert(undefined);
    setExample(undefined);
    setReport(result);
    window.scrollTo(0, 0);
  }

  function showExample(key: Example) {
    if (busy) return;
    const data = examples[key];
    const result = inspect(data.request, { network: 'test', invoice: data.invoice });
    if (result.status === 'invalid') {
      setAlert({ invalid: result });
      return;
    }
    // Preview a read-only fixture over the form, not a replacement draft.
    setExample(key);
    setReport(result);
    window.scrollTo(0, 0);
  }

  async function loadQR(files: FileList | null) {
    if (!files?.length) return;
    cancelRead();
    change({ link: '', source: 'image' });
    if (files.length !== 1 || !files[0]) {
      setAlert({ image: 'QR_MULTIPLE' });
      return;
    }
    const task = new AbortController();
    job.current = task;
    setBusy(true);
    try {
      const link = await decodeImage(files[0], task.signal);
      if (!task.signal.aborted) change({ link });
    } catch (error) {
      if (!task.signal.aborted)
        setAlert({ image: error instanceof QrError ? error.code : 'QR_UNAVAILABLE' });
    } finally {
      if (job.current === task) {
        job.current = null;
        setBusy(false);
      }
    }
  }

  async function paste() {
    // Invalidate the previous candidate before awaiting the permission dialog.
    change({ link: '' });
    const id = version.current;
    try {
      const link = await navigator.clipboard.readText();
      if (id === version.current) {
        if (link) change({ link: uriDraft(link) });
        else setAlert({ message: 'pasteError' });
      }
    } catch {
      if (id === version.current) {
        setAlert({ message: 'pasteError' });
        focusInput.current?.focus();
      }
    }
  }

  if (report)
    return (
      <Results
        result={report}
        example={example}
        reset={clear}
        edit={(invoice = false) => {
          const preview = example;
          setReport(undefined);
          setExample(undefined);
          window.scrollTo(0, 0);
          requestAnimationFrame(() => {
            if (preview) {
              document
                .querySelector<HTMLButtonElement>('[data-example="'.concat(preview, '"]'))
                ?.focus({ preventScroll: true });
            } else if (invoice) (invoiceInput.current ?? invoiceLink.current)?.focus();
            else (focusInput.current ?? fileInput.current)?.focus();
          });
        }}
        tryExample={showExample}
      />
    );

  const isImage = draft.source === 'image';
  return (
    <>
      <div className="intro">
        <div>
          <h1>{t('mainTitle')}</h1>
          <p>{t('tagline')}</p>
        </div>
        <img className="hero-art" alt="" src="./scanner.svg" width="335" height="155" />
      </div>
      <Examples choose={showExample} quick disabled={busy} />
      <form
        className="panel inspection"
        autoComplete="off"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !manualRejected) show(draft);
        }}
      >
        <div className="two-sides">
          <section aria-labelledby="request-heading">
            <div className="heading-line">
              <h2 id="request-heading">
                <span className="icon-block">
                  <ScanLine />
                </span>
                {t('request')}
              </h2>
              <label className="select-wrap network">
                <select
                  aria-label={t('network')}
                  value={draft.network}
                  onChange={(e) => change({ network: e.currentTarget.value as Draft['network'] })}
                >
                  <option value="">{t('auto')}</option>
                  <option value="main">Mainnet</option>
                  <option value="test">Testnet</option>
                  <option value="regtest">Regtest</option>
                </select>
                <ChevronDown />
              </label>
            </div>
            <Segments
              choices={[t('paymentLink'), t('uploadQR')]}
              selected={isImage ? 1 : 0}
              label={t('request')}
              onSelect={(value) => {
                if (isImage === (value === 1)) return;
                cancelRead();
                change({ source: value === 1 ? 'image' : 'link', link: '' });
              }}
            />
            {!isImage ? (
              <div className="text-box">
                <textarea
                  ref={focusInput}
                  value={draft.link}
                  onChange={(e) => change({ link: e.currentTarget.value })}
                  onPaste={(e) => {
                    if (e.clipboardData.files.length) {
                      e.preventDefault();
                      void loadQR(e.clipboardData.files);
                    } else transferLink('link', e);
                  }}
                  onDrop={(e) => transferLink('link', e)}
                  aria-label={t('pasteHint')}
                  placeholder="zcash:…?amount=0.05"
                  spellCheck={false}
                  autoCapitalize="none"
                  dir="ltr"
                />
                <div>
                  <span className="format">ZIP 321</span>
                  <button type="button" className="paste" onClick={paste}>
                    <ClipboardPaste />
                    {t('paste')}
                  </button>
                </div>
              </div>
            ) : draft.link ? (
              <div className="decoded">
                <div>
                  <FileImage />
                  {t('decoded')}
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => change({ link: '' })}
                    aria-label={t('remove')}
                  >
                    <X />
                  </button>
                </div>
                <textarea
                  ref={focusInput}
                  aria-label={t('decoded')}
                  dir="ltr"
                  spellCheck={false}
                  readOnly
                  value={draft.link}
                />
              </div>
            ) : (
              <label
                className={`drop${over ? ' hovering' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setOver(false);
                  void loadQR(e.dataTransfer.files);
                }}
              >
                <input
                  ref={fileInput}
                  type="file"
                  aria-label={t('uploadQR')}
                  accept=".png,image/png"
                  onChange={(e) => {
                    void loadQR(e.currentTarget.files);
                    e.currentTarget.value = '';
                  }}
                />
                <Upload />
                <strong role="status">{busy ? t('reading') : t('upload')}</strong>
                <small>{t('format')}</small>
              </label>
            )}
          </section>
          <section aria-labelledby="invoice-heading">
            <div className="heading-line">
              <h2 id="invoice-heading">
                <span className="icon-block">
                  <ReceiptText />
                </span>
                {t('invoice')}
              </h2>
              <span className="optional">{t('optional')}</span>
            </div>
            <div className="invoice-mode">
              {(['link', 'manual'] as const).map((kind) => (
                <button
                  type="button"
                  key={kind}
                  aria-pressed={kind === draft.reference}
                  onClick={() => {
                    if (kind !== draft.reference) change({ reference: kind });
                  }}
                >
                  {t(kind === 'manual' ? 'manual' : 'invoiceLink')}
                </button>
              ))}
            </div>
            <p className="hint invoice-mode-hint">{t('chooseInvoice')}</p>
            {draft.reference === 'manual' ? (
              <div className="manual">
                <label className="field">
                  {t('recipient')}
                  <input
                    ref={invoiceInput}
                    {...lineProps('address')}
                    type="text"
                    value={draft.address}
                    placeholder="u1…, zs1…, t1…"
                    spellCheck={false}
                    autoCapitalize="none"
                    onChange={(e) => change({ address: e.currentTarget.value })}
                  />
                </label>
                <div className="field-row">
                  <label className="field">
                    {t('amount')}
                    <span className="amount-field">
                      <input
                        inputMode="decimal"
                        {...lineProps('amount')}
                        value={draft.amount}
                        placeholder="0.00"
                        onChange={(e) => change({ amount: e.currentTarget.value })}
                      />
                      <span>ZEC</span>
                    </span>
                  </label>
                  <label className="field">
                    {t('memo')}
                    <input
                      value={draft.memo}
                      {...lineProps('memo')}
                      placeholder={t('memoHint')}
                      spellCheck={false}
                      autoCapitalize="none"
                      onChange={(e) => change({ memo: e.currentTarget.value })}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <textarea
                className="invoice-link"
                ref={invoiceLink}
                aria-label={t('invoiceLink')}
                value={draft.invoice}
                onChange={(e) => change({ invoice: e.currentTarget.value })}
                onPaste={(e) => transferLink('invoice', e)}
                onDrop={(e) => transferLink('invoice', e)}
                placeholder="zcash:…?amount=0.05"
                spellCheck={false}
                autoCapitalize="none"
                dir="ltr"
              />
            )}
            <p className="hint">
              {t(draft.reference === 'manual' ? 'referenceHint' : 'referenceLinkHint')}
            </p>
          </section>
        </div>
        {manualRejected && (
          <div className="input-error" role="alert">
            <CircleAlert />
            <div>
              {t('oneLine')}{' '}
              <button type="button" className="plain-action" onClick={() => setRejected([])}>
                {t('discard')}
              </button>
            </div>
          </div>
        )}
        {alert && <InputError alert={alert} />}
        <div className="form-bottom">
          <div className="local">
            <LockKeyhole />
            <span>
              {t('local')}
              <small>{t('private')}</small>
            </span>
          </div>
          <div className="form-actions">
            {(dirty || !!rejected.length) && (
              <button className="reset" type="button" onClick={clear}>
                <RotateCcw />
                {t('clear')}
              </button>
            )}
            <button className="primary" type="submit" disabled={busy || manualRejected}>
              {t('submit')}
              <ArrowRight />
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
