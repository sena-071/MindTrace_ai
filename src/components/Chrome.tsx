'use client';

import { Check, CloudOff, Download, Wifi, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { LOCALES, setLocale, useT } from '@/lib/client/i18n';
import { useInstallPrompt, useOnline } from '@/lib/client/pwa';

/** Three languages, one click each; the indicator slides to the chosen one. */
export function LanguageSwitcher({ onDark = false }: { onDark?: boolean }) {
  const t = useT();
  const scope = useId();
  return (
    <div className={`lang${onDark ? ' lang--on-dark' : ''}`} role="group" aria-label={t.common.language}>
      {LOCALES.map((l) => {
        const active = l.code === t.locale;
        return (
          <button
            key={l.code}
            type="button"
            className={`lang__btn${active ? ' is-active' : ''}`}
            aria-pressed={active}
            title={l.name}
            onClick={() => setLocale(l.code)}
          >
            {active ? (
              <motion.span
                layoutId={`lang-pill-${scope}`}
                className="lang__pill"
                transition={{ type: 'tween', duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              />
            ) : null}
            <span className="lang__label" lang={l.code} aria-hidden="true">
              {l.short}
            </span>
            <span className="sr-only" lang={l.code}>
              {l.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Shown only while offline: a status pill that opens what still works and what needs internet. */
export function NetworkBadge({ onDark = false }: { onDark?: boolean }) {
  const t = useT();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  if (online) return null;
  return (
    <div className={`netbadge${onDark ? ' netbadge--on-dark' : ''}`} ref={ref}>
      <button
        type="button"
        className="netbadge__btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="netbadge__dot" aria-hidden="true" />
        <CloudOff size={15} aria-hidden="true" className="netbadge__icon" />
        {t.net.offline}
      </button>
      {open ? (
        <div className="netpanel" id={panelId} role="region" aria-label={t.net.whatWorks}>
          <p className="netpanel__title">{t.net.offlineTitle}</p>
          <OfflineCapabilities />
        </div>
      ) : null}
    </div>
  );
}

/** What works without a connection and what needs one, in the reader's language. */
export function OfflineCapabilities() {
  const t = useT();
  return (
    <div className="caps">
      <div className="caps__col caps__col--ok">
        <p className="caps__head">
          <Check size={15} aria-hidden="true" />
          {t.net.worksOffline}
        </p>
        <ul>
          {t.net.worksList.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <div className="caps__col caps__col--net">
        <p className="caps__head">
          <Wifi size={15} aria-hidden="true" />
          {t.net.needsInternet}
        </p>
        <ul>
          {t.net.needsList.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A short announcement when the connection drops or returns. */
export function ConnectionToast() {
  const t = useT();
  const reduce = useReducedMotion();
  const [toast, setToast] = useState<'offline' | 'online' | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (kind: 'offline' | 'online') => {
      setToast(kind);
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 5000);
    };
    const onOffline = () => show('offline');
    const onOnline = () => show('online');
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return (
    <div className="toastzone" role="status" aria-live="polite">
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast}
            className={`toast toast--${toast}`}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {toast === 'offline' ? <CloudOff size={18} aria-hidden="true" /> : <Wifi size={18} aria-hidden="true" />}
            <span>{toast === 'offline' ? t.net.offlineTitle : t.net.backOnline}</span>
            <button type="button" className="toast__close" aria-label={t.common.dismiss} onClick={() => setToast(null)}>
              <X size={16} aria-hidden="true" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** Appears only when the browser offers installation. */
export function InstallButton({ onDark = false }: { onDark?: boolean }) {
  const t = useT();
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;
  return (
    <button
      type="button"
      className={`installbtn${onDark ? ' installbtn--on-dark' : ''}`}
      onClick={() => void install()}
      aria-label={t.net.install}
    >
      <Download size={16} aria-hidden="true" />
      <span className="installbtn__text">{t.net.install}</span>
    </button>
  );
}
