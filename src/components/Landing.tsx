'use client';

import { Crosshair, FileText, HardDrive, KeyRound, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError, type StatusResponse } from '@/lib/client/api';
import type { ConceptStatus, Session } from '@/lib/client/types';
import { errorText, useT } from '@/lib/client/i18n';
import { useOnline } from '@/lib/client/pwa';
import { phaseOf } from '@/lib/client/vocabulary';
import { Wordmark } from './BrandMark';
import { InstallButton, LanguageSwitcher, NetworkBadge, OfflineCapabilities } from './Chrome';
import { PreviewMap } from './PreviewMap';
import { MasteryRing, SpotlightLayer } from './fx';
import { MathText } from './MathText';
import { Button, Notice, Spinner, StatusIcon } from './ui';

export type LiveStatus = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ok'; data: StatusResponse };

const MIN_CHARS = 10;
const MAX_CHARS = 6000;

// The ring beside the hero preview mirrors the preview map's example states.
const HERO_RING = [
  { id: 'arithmetic', label: 'Arithmetic', status: 'mastered' as const },
  { id: 'distribution', label: 'Distribution', status: 'suspected_gap' as const },
  { id: 'inverse', label: 'Inverse operations', status: 'mastered' as const },
  { id: 'solving', label: 'Solving equations', status: 'learning' as const },
];

export function LivePanel({
  status,
  onAnalyze,
  onTrySample,
  onClose,
}: {
  status: LiveStatus;
  onAnalyze: (text: string, accessCode: string | undefined, signal: AbortSignal) => Promise<void>;
  onTrySample: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const online = useOnline();
  const ids = useId();
  const [text, setText] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [needCode, setNeedCode] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textRef.current?.focus();
    return () => abortRef.current?.abort();
  }, []);

  const requiresCode = needCode || (status.kind === 'ok' && status.data.liveRequiresCode);
  const count = text.trim().length;

  const submit = async () => {
    if (busy) return;
    setError(null);
    if (count < MIN_CHARS) {
      setFieldError(t.live.tooShort(MIN_CHARS));
      textRef.current?.focus();
      return;
    }
    if (count > MAX_CHARS) {
      setFieldError(t.live.tooLong(t.num(MAX_CHARS)));
      textRef.current?.focus();
      return;
    }
    setFieldError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    const submittedCode = requiresCode && code ? code : undefined;
    setCode(''); // The access code lives only until it is sent.
    try {
      await onAnalyze(text.trim(), submittedCode, controller.signal);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError('UNKNOWN', t.common.unknownError);
      if (err.code !== 'CANCELLED') {
        setError(err);
        if (/ACCESS_CODE/i.test(err.code)) setNeedCode(true);
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  if (status.kind === 'loading') {
    return (
      <div className="live live--status" role="status">
        <Spinner /> {t.live.checking}
      </div>
    );
  }

  const unavailable = status.kind === 'error' || (status.kind === 'ok' && !status.data.liveAvailable);
  const closeButton = (
    <button type="button" className="iconbtn" onClick={onClose} aria-label={t.live.close}>
      <X size={18} aria-hidden="true" />
    </button>
  );

  if (!online) {
    return (
      <section className="live" aria-labelledby={`${ids}-title`}>
        <div className="live__head">
          <h2 id={`${ids}-title`} className="live__title">
            {t.live.title}
          </h2>
          {closeButton}
        </div>
        <Notice tone="info" title={t.net.offlineTitle}>
          {t.live.offline}
        </Notice>
        <OfflineCapabilities />
      </section>
    );
  }

  return (
    <section className="live" aria-labelledby={`${ids}-title`}>
      <div className="live__head">
        <h2 id={`${ids}-title`} className="live__title">
          {t.live.title}
        </h2>
        {closeButton}
      </div>

      {unavailable ? (
        <Notice
          tone="info"
          title={status.kind === 'error' ? t.live.statusError : t.live.notSetUp}
          actions={<Button onClick={onTrySample}>{t.landing.ctaDemo}</Button>}
        >
          {status.kind === 'error' ? `${status.message} ` : null}
          {t.live.sampleRuns}
        </Notice>
      ) : (
        <form
          className="live__form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          noValidate
        >
          <div className="field">
            <div className="field__row">
              <label htmlFor={`${ids}-text`} className="field__label">
                {t.live.textLabel}
              </label>
              <button
                type="button"
                className="textbtn"
                onClick={() => {
                  setText(t.live.examplePassage);
                  setFieldError(null);
                  textRef.current?.focus();
                }}
                disabled={busy}
              >
                <FileText size={15} aria-hidden="true" />
                {t.live.example}
              </button>
            </div>
            <textarea
              id={`${ids}-text`}
              ref={textRef}
              className="textarea"
              dir="auto"
              rows={8}
              value={text}
              maxLength={MAX_CHARS + 500}
              disabled={busy}
              onChange={(e) => {
                setText(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder={t.live.placeholder}
              aria-invalid={!!fieldError}
              aria-describedby={`${ids}-count ${ids}-privacy${fieldError ? ` ${ids}-err` : ''}`}
            />
            <div className="field__foot">
              {fieldError ? (
                <p id={`${ids}-err`} className="field__error" role="alert">
                  {fieldError}
                </p>
              ) : (
                <span />
              )}
              <p id={`${ids}-count`} className={`field__count${count > MAX_CHARS ? ' is-over' : ''}`}>
                <bdi>
                  {t.num(count)} / {t.num(MAX_CHARS)}
                </bdi>
              </p>
            </div>
          </div>

          {requiresCode ? (
            <div className="field">
              <label htmlFor={`${ids}-code`} className="field__label">
                <KeyRound size={15} aria-hidden="true" />
                {t.live.codeLabel}
              </label>
              <input
                id={`${ids}-code`}
                className="input"
                type="password"
                autoComplete="off"
                value={code}
                disabled={busy}
                onChange={(e) => setCode(e.target.value)}
                aria-describedby={`${ids}-code-help`}
              />
              <p id={`${ids}-code-help`} className="field__help">
                {t.live.codeHelp}
              </p>
            </div>
          ) : null}

          <p id={`${ids}-privacy`} className="live__privacy">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>{t.live.privacy}</span>
          </p>

          {error ? (
            <Notice
              title={errorText(t, error.code, error.message)}
              actions={
                <Button variant="secondary" onClick={onTrySample}>
                  {t.live.demoInstead}
                </Button>
              }
            />
          ) : null}

          <div className="live__actions">
            <Button type="submit" busy={busy} busyLabel={t.live.busy}>
              {t.live.submit}
            </Button>
            {busy ? (
              <Button variant="quiet" onClick={() => abortRef.current?.abort()}>
                {t.common.cancel}
              </Button>
            ) : null}
          </div>
          {busy ? (
            <p className="hint" role="status">
              {t.live.reading}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}

export function Landing({
  status,
  resumable,
  sampleBusy,
  sampleError,
  onStartSample,
  onAnalyze,
  onResume,
  onDiscard,
  onPractice,
  onOpenApp,
}: {
  status: LiveStatus;
  resumable: Session | null;
  sampleBusy: boolean;
  sampleError: ApiError | null;
  onStartSample: () => void;
  onAnalyze: (text: string, accessCode: string | undefined, signal: AbortSignal) => Promise<void>;
  onResume: () => void;
  onDiscard: () => void;
  onPractice: () => void;
  onOpenApp: () => void;
}) {
  const t = useT();
  const online = useOnline();
  const reduce = useReducedMotion();
  const [liveOpen, setLiveOpen] = useState(false);
  const liveButtonRef = useRef<HTMLButtonElement>(null);
  const resumeDone = resumable?.stage === 'complete';

  return (
    <div className="landing">
      <header className="topbar">
        <div className="topbar__inner">
          <Wordmark onDark />
          <nav className="topbar__nav" aria-label="Main">
            <a href="#how" className="navlink">
              {t.landing.how}
            </a>
            <NetworkBadge onDark />
            <InstallButton onDark />
            <LanguageSwitcher onDark />
            <Button variant="lavender" className="topbar__app" onClick={onOpenApp}>
              {t.nav.openApp}
            </Button>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <span className="hero__grid" aria-hidden="true" />
          <SpotlightLayer />
          <div className="hero__copy">
            {resumable ? (
              <div className="resume" role="region" aria-label={t.landing.resumeTitle}>
                <p className="resume__text">
                  <strong>{t.landing.resumeTitle}</strong>{' '}
                  {t.landing.resumeBody(resumable.lesson.title, t.phaseNow[phaseOf(resumable)])}
                </p>
                <div className="resume__actions">
                  <Button onClick={onResume}>{resumeDone ? t.landing.openReport : t.landing.resume}</Button>
                  <Button variant="quiet" onClick={onDiscard}>
                    {t.landing.discard}
                  </Button>
                </div>
              </div>
            ) : null}

            <motion.h1
              id="hero-title"
              className="hero__title"
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              {t.landing.title}
            </motion.h1>
            <motion.p
              className="hero__lede"
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              {t.landing.lede}
            </motion.p>
            <div className="hero__actions">
              {online ? (
                <>
                  <Button variant="lavender" onClick={onStartSample} busy={sampleBusy} busyLabel={t.landing.starting}>
                    {t.landing.ctaDemo}
                  </Button>
                  <Button
                    ref={liveButtonRef}
                    variant="on-dark"
                    aria-expanded={liveOpen}
                    onClick={() => setLiveOpen(true)}
                  >
                    {t.landing.ctaAnalyze}
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="lavender" data-offline onClick={onPractice} icon={<HardDrive size={16} aria-hidden="true" />}>
                    {t.practice.cta}
                  </Button>
                  <Button variant="on-dark" disabled aria-describedby="hero-offline-note">
                    {t.landing.ctaDemo}
                  </Button>
                </>
              )}
            </div>
            {!online ? (
              <p className="hero__note hero__note--offline" id="hero-offline-note">
                {t.net.demoNeedsNet} {t.live.offline}
              </p>
            ) : sampleError ? (
              <Notice
                title={errorText(t, sampleError.code, sampleError.message)}
                actions={<Button onClick={onStartSample}>{t.common.tryAgain}</Button>}
              />
            ) : (
              <p className="hero__note">{t.landing.note}</p>
            )}
          </div>

          <div className="hero__visual">
            <AnimatePresence mode="wait" initial={false}>
              {liveOpen ? (
                <motion.div
                  key="live"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                >
                  <LivePanel
                    status={status}
                    onAnalyze={onAnalyze}
                    onTrySample={onStartSample}
                    onClose={() => {
                      setLiveOpen(false);
                      requestAnimationFrame(() => liveButtonRef.current?.focus());
                    }}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="preview"
                  className="hero__stage"
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduce ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                    <motion.div
                      className="window__float"
                      aria-hidden="true"
                      initial={reduce ? false : { opacity: 0, scale: 0.9, y: 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <MasteryRing concepts={HERO_RING} size={76} stroke={8} label="" />
                    </motion.div>
                  <div className="window">
                    <div className="window__bar" aria-hidden="true">
                      <span className="window__title">{t.landing.windowTitle}</span>
                      <span className="window__tag">{t.landing.windowSubject}</span>
                    </div>
                    <PreviewMap />
                    <div className="window__q" aria-hidden="true">
                      <p className="window__kicker">
                        <Crosshair size={14} />
                        {t.landing.windowKicker}
                      </p>
                      <p className="window__prompt">
                        <MathText text={t.locale === 'fr' ? 'Développez 3(x + 2).' : t.locale === 'ar' ? 'انشر 3(x + 2).' : 'Expand 3(x + 2).'} />
                      </p>
                      <ul className="window__opts">
                        <li className="is-miss">
                          <span>A</span>
                          <MathText text="3x + 2" />
                        </li>
                        <li className="is-ok">
                          <span>B</span>
                          <MathText text="3x + 6" />
                        </li>
                        <li>
                          <span>C</span>
                          <MathText text="x + 6" />
                        </li>
                      </ul>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="how" id="how" aria-labelledby="how-title">
          <h2 id="how-title" className="how__title">
            {t.landing.howTitle}
          </h2>
          <ol className="steps">
            {t.landing.steps.map((step, i) => (
              <li className="step" key={step.title}>
                <span className="step__n" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="states" aria-labelledby="states-title">
            <h3 id="states-title" className="states__title">
              {t.landing.statesTitle}
            </h3>
            <ul className="states__list">
              {(['unassessed', 'learning', 'suspected_gap', 'mastered'] as ConceptStatus[]).map((st) => (
                <li key={st} className={`states__item states__item--${st}`}>
                  <span className="states__icon">
                    <StatusIcon status={st} size={18} />
                  </span>
                  <span className="states__name">{t.status[st]}</span>
                  <span className="states__hint">{t.statusHint[st]}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="offline" aria-labelledby="offline-title">
            <div className="offline__copy">
              <h3 id="offline-title" className="states__title">
                {t.practice.sectionTitle}
              </h3>
              <p>{t.practice.sectionBody}</p>
              <Button variant="secondary" data-offline onClick={onPractice} icon={<HardDrive size={16} aria-hidden="true" />}>
                {t.practice.cta}
              </Button>
            </div>
            <OfflineCapabilities />
          </div>

          <p className="how__privacy">{t.landing.privacy}</p>
        </section>
      </main>

      <footer className="footer">
        <Wordmark onDark />
        <p>{t.landing.footer}</p>
      </footer>
    </div>
  );
}
