import { Check, Copy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCopy } from '../i18n.ts';

export function CopyButton({ text }: { text: string }) {
  const { t } = useCopy();
  const [state, setState] = useState<'copied' | 'failedCopy'>();
  useEffect(() => {
    if (!state) return;
    const timeout = setTimeout(() => setState(undefined), 2200);
    return () => clearTimeout(timeout);
  }, [state]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failedCopy');
    }
  };
  return (
    <button
      type="button"
      className="icon-button copy"
      onClick={copy}
      aria-label={t(state ?? 'copy')}
    >
      {state === 'copied' ? <Check /> : state === 'failedCopy' ? <X /> : <Copy />}
      {state && (
        <span className="bubble" role="status">
          {t(state)}
        </span>
      )}
    </button>
  );
}
