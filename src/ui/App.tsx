import { ArrowUpRight, BookOpen, ChevronDown, Globe, Moon, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type Language, LanguageContext, useCopy } from '../i18n.ts';
import { DeveloperKit } from './DeveloperKit.tsx';
import { Inspector } from './Inspector.tsx';

function Guide({ kind, close }: { kind: 'help' | 'privacy'; close: () => void }) {
  const { t } = useCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  const steps =
    kind === 'help'
      ? (['guideOne', 'guideTwo', 'guideThree'] as const)
      : (['privacyOne', 'privacyTwo', 'privacyThree'] as const);
  return (
    <dialog className="guide" ref={dialog} aria-labelledby="guide-title" onCancel={close}>
      <div className="heading-line">
        <h2 id="guide-title">{t(kind)}</h2>
        <button className="icon-button" type="button" onClick={close} aria-label={t('close')}>
          <X />
        </button>
      </div>
      <ol>
        {steps.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ol>
      <button className="primary" type="button" onClick={close}>
        {t('close')}
      </button>
    </dialog>
  );
}

function Shell({ setLanguage }: { setLanguage: (lang: Language) => void }) {
  const { language, t } = useCopy();
  const [dark, setDark] = useState(false);
  const [kit, setKit] = useState(false);
  const [dialog, setDialog] = useState<'help' | 'privacy'>();
  const opener = useRef<HTMLButtonElement>(null);
  function closeDialog() {
    setDialog(undefined);
    requestAnimationFrame(() => opener.current?.focus());
  }
  useEffect(() => {
    // A file dropped outside the reader must not navigate away from the app.
    function preventNavigation(event: DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    }
    window.addEventListener('dragover', preventNavigation);
    window.addEventListener('drop', preventNavigation);
    return () => {
      window.removeEventListener('dragover', preventNavigation);
      window.removeEventListener('drop', preventNavigation);
    };
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `ZecGuard — ${t(kit ? 'devTitle' : 'mainTitle')}`;
  }, [language, kit, t]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  const go = (value: boolean) => {
    setKit(value);
    window.scrollTo(0, 0);
  };
  return (
    <>
      <header className="topbar">
        <div className="wrap header-inner">
          <button type="button" className="brand" onClick={() => go(false)}>
            <img width="35" height="39" src="./mark.svg" alt="" />
            ZecGuard
          </button>
          <nav className="nav">
            <button
              type="button"
              aria-current={!kit ? 'page' : undefined}
              onClick={() => go(false)}
            >
              {t('inspector')}
            </button>
            <button type="button" aria-current={kit ? 'page' : undefined} onClick={() => go(true)}>
              {t('dev')}
            </button>
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="guide-btn"
              onClick={(event) => {
                opener.current = event.currentTarget;
                setDialog('help');
              }}
              aria-label={t('guide')}
            >
              <BookOpen />
              <span>{t('guide')}</span>
            </button>
            <span className="separator" />
            <label className="select-wrap lang">
              <Globe />
              <select
                aria-label={t('language')}
                value={language}
                onChange={(e) => setLanguage(e.currentTarget.value as Language)}
              >
                <option value="en">EN</option>
                <option value="ru">RU</option>
                <option value="kk">ҚАЗ</option>
              </select>
              <ChevronDown />
            </label>
            <button
              type="button"
              className="icon-button theme"
              onClick={() => setDark(!dark)}
              aria-label={t('theme')}
              aria-pressed={dark}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div hidden={kit}>
          <Inspector active={!kit} />
        </div>
        {kit && <DeveloperKit />}
      </main>
      <footer className="wrap footer">
        <span>{t('powered')}</span>
        <button
          type="button"
          onClick={(event) => {
            opener.current = event.currentTarget;
            setDialog('privacy');
          }}
        >
          {t('privacy')}
        </button>
        <a href="https://zips.z.cash/zip-0321" target="_blank" rel="noreferrer">
          ZIP 321
          <ArrowUpRight />
        </a>
      </footer>
      {dialog && <Guide kind={dialog} close={closeDialog} />}
    </>
  );
}

export function App() {
  const [language, setLanguage] = useState<Language>('en');
  return (
    <LanguageContext.Provider value={language}>
      <Shell setLanguage={setLanguage} />
    </LanguageContext.Provider>
  );
}
