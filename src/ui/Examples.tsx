import { ArrowRight, ArrowRightLeft, Check, Split } from 'lucide-react';
import type { Example } from '../examples.ts';
import { useCopy } from '../i18n.ts';

const choices = [
  ['match', 'match', 'matchHelp', Check],
  ['split', 'split', 'splitHelp', Split],
  ['amount', 'amountCase', 'amountHelp', ArrowRightLeft],
] as const;

export function Examples({
  choose,
  quick = false,
  disabled = false,
}: {
  choose: (name: Example) => void;
  quick?: boolean;
  disabled?: boolean;
}) {
  const { t } = useCopy();
  return (
    <section
      className={quick ? 'examples quick-examples' : 'examples'}
      aria-labelledby="examples-title"
    >
      <div className="examples-heading">
        <h2 id="examples-title" tabIndex={-1}>
          {t('examples')}
        </h2>
        <span>{t('testData')}</span>
      </div>
      <div className="example-row">
        {choices.map(([id, title, help, Icon]) => (
          <button
            key={id}
            className={`sample ${id}`}
            type="button"
            disabled={disabled}
            data-example={id}
            onClick={() => choose(id)}
          >
            <span className="sample-icon">
              <Icon />
            </span>
            <span>
              <strong>{t(title)}</strong>
              <small>{t(help)}</small>
            </span>
            <ArrowRight className="go" />
          </button>
        ))}
      </div>
    </section>
  );
}
