import { ArrowUpRight, BookOpen, Download, FileText, QrCode, Terminal } from 'lucide-react';
import { useCopy } from '../i18n.ts';
import { CopyButton } from './Clipboard.tsx';

const command =
  'node src/cli.ts --request public/examples/split.png --invoice public/examples/invoice.txt --network test';
// Two screen pixels per QR module at full size, including the quiet zone.
const codes = [
  ['./examples/match.png', 'match', 'match.png', 114],
  ['./examples/split.png', 'split', 'split.png', 130],
  ['./examples/amount.png', 'amountCase', 'amount.png', 106],
] as const;
const exits = ['matchTitle', 'mismatchTitle', 'invalid', 'noComparison'] as const;

export function DeveloperKit() {
  const { t } = useCopy();
  return (
    <div className="kit">
      <div className="intro">
        <div>
          <h1>{t('devTitle')}</h1>
          <p>{t('devSubtitle')}</p>
        </div>
      </div>
      <div className="kit-body">
        <section className="panel kit-section">
          <h2>
            <span className="icon-block">
              <QrCode />
            </span>
            {t('fixtureTitle')}
          </h2>
          <p>{t('fixtureText')}</p>
          <div className="files">
            <a className="invoice-file" href="./examples/invoice.txt" download="invoice.txt">
              <FileText />
              {t('invoice')}
              <small>invoice.txt</small>
              <Download />
            </a>
            <div className="qr-files">
              {codes.map(([path, title, name, size]) => (
                <a className="qr-file" key={name} href={path} download={name}>
                  <span>
                    <img src={path} width={size} height={size} alt="" />
                  </span>
                  <strong>{t(title)}</strong>
                  <small>
                    {name} <Download />
                  </small>
                </a>
              ))}
            </div>
          </div>
        </section>
        <section className="panel kit-section">
          <h2>
            <span className="icon-block">
              <Terminal />
            </span>
            {t('commandTitle')}
          </h2>
          <p>{t('commandHelp')}</p>
          <div className="command">
            <code>{command}</code>
            <CopyButton text={command} />
          </div>
          <h3>{t('exit')}</h3>
          <div className="codes">
            {exits.map((name, id) => (
              <div key={name}>
                <code>{id}</code>
                {t(name)}
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="panel kit-section compatibility">
        <h2>
          <span className="icon-block">
            <BookOpen />
          </span>
          {t('compatibility')}
        </h2>
        <p>{t('versionNote')}</p>
        <a
          className="source"
          href="https://github.com/zodl-inc/zodl-ios/blob/main/CHANGELOG.md#372-build-1"
          target="_blank"
          rel="noreferrer"
        >
          Zodl iOS · MOB-1348 · {t('readMore')}
          <ArrowUpRight />
        </a>
      </section>
    </div>
  );
}
