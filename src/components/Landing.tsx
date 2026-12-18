'use client';

import { FileText, KeyRound, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useId, useRef, useState } from 'react';
import { ApiError, type StatusResponse } from '@/lib/client/api';
import type { Session } from '@/lib/client/types';
import { phaseLabel } from '@/lib/client/vocabulary';
import { Wordmark } from './BrandMark';
import { PreviewMap } from './PreviewMap';
import { Button, Notice, Spinner } from './ui';

export type LiveStatus = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ok'; data: StatusResponse };

const MIN_CHARS = 10;
const MAX_CHARS = 6000;

const EXAMPLE_PASSAGE = `Adding fractions with unlike denominators

To add 1/3 + 1/4, the pieces have to be the same size first. Find a common denominator: a number that both 3 and 4 divide into, such as 12.

Rewrite each fraction as an equivalent fraction. 1/3 = 4/12 because the top and bottom were both multiplied by 4. 1/4 = 3/12 because both were multiplied by 3. Equivalent fractions name the same amount.

Now the pieces match, so add the numerators: 4/12 + 3/12 = 7/12. The denominator stays 12, because the size of each piece has not changed.

A common mistake is adding straight across, as in 1/3 + 1/4 = 2/7. It usually means the idea that the denominator describes the size of the pieces is not yet secure.`;

function LivePanel({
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
      setFieldError(`Paste at least ${MIN_CHARS} characters of lesson text.`);
      textRef.current?.focus();
      return;
    }
    if (count > MAX_CHARS) {
      setFieldError(`Shorten the text to ${MAX_CHARS.toLocaleString('en-US')} characters or fewer.`);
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
      const err = e instanceof ApiError ? e : new ApiError('UNKNOWN', 'Something went wrong. Try again.');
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
        <Spinner /> Checking whether live analysis is available…
      </div>
    );
  }

  const unavailable = status.kind === 'error' || (status.kind === 'ok' && !status.data.liveAvailable);

  return (
    <section className="live" aria-labelledby={`${ids}-title`}>
      <div className="live__head">
        <h2 id={`${ids}-title`} className="live__title">
          Analyze my lesson
        </h2>
        <button type="button" className="iconbtn" onClick={onClose} aria-label="Close and show the example map">
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {unavailable ? (
        <Notice
          tone="info"
          title={
            status.kind === 'error'
              ? "Couldn't check live analysis on the server."
              : 'Live analysis isn’t set up on this server right now.'
          }
          actions={<Button onClick={onTrySample}>Try the algebra demo</Button>}
        >
          {status.kind === 'error' ? status.message : null} The algebra sample runs the full map, diagnosis
          and mini-lesson on a prebuilt lesson.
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
                Lesson text
              </label>
              <button
                type="button"
                className="textbtn"
                onClick={() => {
                  setText(EXAMPLE_PASSAGE);
                  setFieldError(null);
                  textRef.current?.focus();
                }}
                disabled={busy}
              >
                <FileText size={15} aria-hidden="true" />
                Use an example passage
              </button>
            </div>
            <textarea
              id={`${ids}-text`}
              ref={textRef}
              className="textarea"
              rows={8}
              value={text}
              maxLength={MAX_CHARS + 500}
              disabled={busy}
              onChange={(e) => {
                setText(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="Paste notes, a textbook section or a worked solution you are studying."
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
                {count.toLocaleString('en-US')} / {MAX_CHARS.toLocaleString('en-US')}
              </p>
            </div>
          </div>

          {requiresCode ? (
            <div className="field">
              <label htmlFor={`${ids}-code`} className="field__label">
                <KeyRound size={15} aria-hidden="true" />
                Access code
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
                Live analysis on this demo needs the code from the organizers. It is sent once and not stored.
              </p>
            </div>
          ) : null}

          <p id={`${ids}-privacy`} className="live__privacy">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Your text is sent to Groq to build the concept map. Don’t paste personal or sensitive
              information. The text isn’t saved on this device.
            </span>
          </p>

          {error ? (
            <Notice
              title={error.message}
              actions={
                <Button variant="secondary" onClick={onTrySample}>
                  Try the algebra demo instead
                </Button>
              }
            >
              {/ACCESS_CODE/i.test(error.code) ? 'Enter the access code and try again.' : null}
            </Notice>
          ) : null}

          <div className="live__actions">
            <Button type="submit" busy={busy} busyLabel="Building your concept map…">
              Analyze lesson
            </Button>
            {busy ? (
              <Button variant="quiet" onClick={() => abortRef.current?.abort()}>
                Cancel
              </Button>
            ) : null}
          </div>
          {busy ? (
            <p className="hint" role="status">
              Groq is reading the text. This usually takes a few seconds.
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
  openLiveInitially,
  sampleBusy,
  sampleError,
  onStartSample,
  onAnalyze,
  onResume,
  onDiscard,
}: {
  status: LiveStatus;
  resumable: Session | null;
  openLiveInitially: boolean;
  sampleBusy: boolean;
  sampleError: ApiError | null;
  onStartSample: () => void;
  onAnalyze: (text: string, accessCode: string | undefined, signal: AbortSignal) => Promise<void>;
  onResume: () => void;
  onDiscard: () => void;
}) {
  const reduce = useReducedMotion();
  const [liveOpen, setLiveOpen] = useState(openLiveInitially);
  const liveButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="landing">
      <header className="topbar">
        <div className="topbar__inner">
          <Wordmark />
          <nav className="topbar__nav" aria-label="Main">
            <a href="#how" className="navlink">
              How it works
            </a>
            <Button variant="secondary" onClick={onStartSample} disabled={sampleBusy}>
              Try sample
            </Button>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            {resumable ? (
              <div className="resume" role="region" aria-label="Lesson in progress">
                <p className="resume__text">
                  <strong>Pick up where you left off.</strong> {resumable.lesson.title},{' '}
                  {phaseLabel(resumable).toLowerCase()}.
                </p>
                <div className="resume__actions">
                  <Button onClick={onResume}>Resume</Button>
                  <Button variant="quiet" onClick={onDiscard}>
                    Discard
                  </Button>
                </div>
              </div>
            ) : null}

            <h1 id="hero-title" className="hero__title">
              Discover why you get stuck.
            </h1>
            <p className="hero__lede">
              A wrong answer often starts in an earlier idea. MindTrace maps how a lesson’s concepts
              depend on each other, checks the prerequisite your mistake points to, and teaches just that
              piece.
            </p>
            <div className="hero__actions">
              <Button onClick={onStartSample} busy={sampleBusy} busyLabel="Starting the demo">
                Try the algebra demo
              </Button>
              <Button
                ref={liveButtonRef}
                variant="secondary"
                aria-expanded={liveOpen}
                onClick={() => setLiveOpen(true)}
              >
                Analyze my lesson
              </Button>
            </div>
            {sampleError ? (
              <Notice title={sampleError.message} actions={<Button onClick={onStartSample}>Try again</Button>} />
            ) : (
              <p className="hero__note">No account needed. Progress stays in this browser.</p>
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
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={reduce ? undefined : { opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <PreviewMap />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        <section className="how" id="how" aria-labelledby="how-title">
          <h2 id="how-title" className="how__title">
            How it works
          </h2>
          <ol className="steps">
            <li className="step">
              <span className="step__n" aria-hidden="true">1</span>
              <h3>Map</h3>
              <p>See the concepts in a lesson and which earlier ideas each one depends on.</p>
            </li>
            <li className="step">
              <span className="step__n" aria-hidden="true">2</span>
              <h3>Diagnose</h3>
              <p>
                When an answer goes wrong, MindTrace checks the prerequisite underneath before drawing any
                conclusion.
              </p>
            </li>
            <li className="step">
              <span className="step__n" aria-hidden="true">3</span>
              <h3>Relearn</h3>
              <p>A short lesson on that one idea, then new questions to see whether it holds.</p>
            </li>
          </ol>
          <p className="how__privacy">
            No login and no cloud database. Progress is kept only in this browser, and starting a new lesson
            clears it. Pasted text is sent to Groq to build the map and is never stored here.
          </p>
        </section>
      </main>

      <footer className="footer">
        <Wordmark />
        <p>Built for Ryze Hacks 2026, AI in Education track.</p>
      </footer>
    </div>
  );
}
