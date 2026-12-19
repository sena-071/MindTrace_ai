'use client';

import {
  ArrowRight,
  BookOpen,
  CloudCheck,
  CloudOff,
  Crosshair,
  Dumbbell,
  Flame,
  HardDrive,
  Network,
  Plus,
  ScanSearch,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ApiError } from '@/lib/client/api';
import { historySession, refreshHistory, useHistory, type HistoryLesson } from '@/lib/client/history';
import { errorText, useT, type Translator } from '@/lib/client/i18n';
import { allRuns, latestRow, practiceSession, syncNow, type RunSummary } from '@/lib/client/practice-run';
import { useOfflineReady, useOnline } from '@/lib/client/pwa';
import { hrefFor, navigate } from '@/lib/client/route';
import type { PendingFeedback } from '@/lib/client/storage';
import type { ConceptStatus, Session } from '@/lib/client/types';
import { phaseOf } from '@/lib/client/vocabulary';
import { useJourney } from '@/lib/client/journey';
import { useProgressTick } from '@/lib/client/milestones';
import { MasteryRing, MilestoneTrack, NumberTicker } from './fx';
import { PageHead } from './AppShell';
import { InstallButton, LanguageSwitcher, OfflineCapabilities } from './Chrome';
import { ConfirmDialog } from './ConfirmDialog';
import { LivePanel, type LiveStatus } from './Landing';
import { ConceptDetails, ConceptList, LearningMap } from './LearningMap';
import { PreviewMap } from './PreviewMap';
import { Button, Notice, StatusIcon } from './ui';
import { Workspace, type ActionError, type Retry } from './Workspace';

/** Everything the sections read from and send to the app container. */
export type AppApi = {
  session: Session | null;
  pending: PendingFeedback | null;
  saved: boolean | null;
  busy: boolean;
  actionError: ActionError | null;
  queued: Retry | null;
  sampleBusy: boolean;
  sampleError: ApiError | null;
  live: LiveStatus;
  openLive: boolean;
  startSample: () => void;
  analyzeLive: (text: string, accessCode: string | undefined, signal: AbortSignal) => Promise<void>;
  submitAnswer: (optionId: string) => void;
  continueAfterFeedback: () => void;
  startRetest: () => void;
  retry: (r: Retry) => void;
  dismissError: () => void;
  newLesson: (opts?: { openLive?: boolean }) => void;
  clearDevice: () => void;
};

const STATES: ConceptStatus[] = ['mastered', 'learning', 'suspected_gap', 'unassessed'];

function formatDate(t: Translator, iso: string) {
  try {
    return new Intl.DateTimeFormat(t.locale === 'ar' ? 'ar-u-nu-latn' : t.locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function MasteryBar({ session, className = '' }: { session: Pick<Session, 'lesson'>; className?: string }) {
  const t = useT();
  return (
    <span className={`mbar-seg ${className}`} aria-hidden="true">
      {session.lesson.concepts.map((c) => (
        <span key={c.id} className={`mastery__seg mastery__seg--${c.status}`} title={`${c.label}: ${t.status[c.status]}`} />
      ))}
    </span>
  );
}

function Tally({ session }: { session: Pick<Session, 'lesson'> }) {
  const t = useT();
  return (
    <ul className="tally">
      {STATES.map((st) => {
        const n = session.lesson.concepts.filter((c) => c.status === st).length;
        return (
          <li key={st} className={`tally__item tally__item--${st}`}>
            <StatusIcon status={st} size={15} />
            {t.status[st]}
            <strong>{t.num(n)}</strong>
          </li>
        );
      })}
    </ul>
  );
}

function NeedsNet() {
  const t = useT();
  return (
    <span className="needsnet">
      <Wifi size={14} aria-hidden="true" />
      {t.app.needsNet}
    </span>
  );
}

function WorksOffline() {
  const t = useT();
  return (
    <span className="worksoff">
      <HardDrive size={14} aria-hidden="true" />
      {t.net.worksOffline}
    </span>
  );
}

/** A map that can be explored but not answered, used on the dashboard and for saved lessons. */
function ReadOnlyMap({ session, withDetails = false }: { session: Session; withDetails?: boolean }) {
  const [selected, setSelected] = useState<string | null>(session.suspectedGapId ?? session.lesson.targetConceptId ?? null);
  return (
    <div className="romap">
      <LearningMap session={session} focusId={null} selectedId={selected} onSelect={setSelected} />
      {withDetails ? (
        <>
          <ConceptDetails session={session} conceptId={selected} focusId={null} onSelect={setSelected} />
          <ConceptList session={session} focusId={null} selectedId={selected} onSelect={setSelected} />
        </>
      ) : null}
    </div>
  );
}

function usePracticeRuns() {
  const tick = useProgressTick();
  // Practice runs live in device storage, written by the practice section in this tab or another.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => allRuns(), [tick]);
}

/* ------------------------------------------------------------------ Overview */

export function OverviewView({ app }: { app: AppApi }) {
  const t = useT();
  const online = useOnline();
  const { session } = app;
  const { history, runs, earned, streak } = useJourney(session);
  const practiceRow = useMemo(() => latestRow(t.locale), [t.locale]);
  const practice = useMemo(() => practiceSession(practiceRow), [practiceRow]);
  const practiceAnswers = runs.reduce((n, r) => n + r.session.progress.answered, 0);
  const gap = session?.lesson.concepts.find((c) => c.id === session.suspectedGapId) ?? null;
  const complete = session?.stage === 'complete';

  useEffect(() => {
    void refreshHistory();
  }, []);

  return (
    <div className="page">
      <PageHead title={t.nav.overview} lede={t.app.overviewLede} />

      <div className="dash">
        <section className="card card--feature dash__lead" aria-labelledby="ov-lead">
          {session ? (
            <>
              <div className="lead__grid">
                <div className="lead__text">
                  <p className="card__kicker">{t.app.continueTitle}</p>
                  <h2 id="ov-lead" className="card__title" dir="auto">
                    {session.lesson.title}
                  </h2>
                  <p className="card__meta">
                    <span className={`modetag modetag--${session.mode}`}>{t.app.modeShort[session.mode]}</span>
                    <span>{t.phaseNow[phaseOf(session)]}</span>
                  </p>
                  <p className="card__line">{t.app.answers(session.progress.answered)}</p>
                </div>
                <MasteryRing concepts={session.lesson.concepts} onDark />
              </div>
              <p className="focusline">
                <Crosshair size={16} aria-hidden="true" />
                <span>
                  <strong>{t.app.focusNow}: </strong>
                  {gap ? <bdi>{gap.label}</bdi> : t.app.focusNone}
                </span>
              </p>
              <div className="card__actions">
                <Button variant="lavender" onClick={() => navigate('diagnostic')}>
                  {complete ? t.app.openReport : t.app.resumeLesson}
                </Button>
                <Button variant="on-dark" onClick={() => navigate('map')} icon={<Network size={16} aria-hidden="true" />}>
                  {t.app.openMap}
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="card__kicker">{t.nav.diagnostic}</p>
              <h2 id="ov-lead" className="card__title">
                {t.app.startTitle}
              </h2>
              <p className="card__body">{t.app.startBody}</p>
              <div className="card__actions">
                <Button
                  variant="lavender"
                  onClick={app.startSample}
                  busy={app.sampleBusy}
                  busyLabel={t.landing.starting}
                  disabled={!online}
                  aria-describedby={!online ? 'ov-net' : undefined}
                >
                  {t.app.startDemo}
                </Button>
                <Button variant="on-dark" onClick={() => app.newLesson({ openLive: true })} disabled={!online}>
                  {t.app.analyzeOwn}
                </Button>
              </div>
              {!online ? (
                <p className="card__note" id="ov-net">
                  {t.app.offlineCardBody}
                </p>
              ) : null}
              {app.sampleError ? (
                <Notice title={errorText(t, app.sampleError.code, app.sampleError.message)} />
              ) : null}
            </>
          )}
        </section>

        <section className="card dash__map" aria-labelledby="ov-map">
          <div className="card__head">
            <h2 id="ov-map" className="card__h">
              {t.nav.map}
            </h2>
            {session ? (
              <a className="textlink" href={hrefFor('map')}>
                {t.app.openMap}
                <ArrowRight size={15} aria-hidden="true" className="flip-rtl" />
              </a>
            ) : null}
          </div>
          {session ? <ReadOnlyMap session={session} /> : <PreviewMap />}
        </section>

        <dl className="stats dash__stats">
          <div className="stat">
            <dt>{t.app.statMastered}</dt>
            <dd>
              {session ? <NumberTicker value={session.progress.mastered} /> : '–'}
              {session ? <span className="stat__of"> / {t.num(session.progress.total)}</span> : null}
            </dd>
          </div>
          <div className="stat">
            <dt>{t.app.statAnswered}</dt>
            <dd>{session ? <NumberTicker value={session.progress.answered} /> : '–'}</dd>
          </div>
          <div className="stat">
            <dt>{t.app.statPractice}</dt>
            <dd>
              <NumberTicker value={practiceAnswers} />
            </dd>
          </div>
          <div className={`stat stat--streak${streak > 0 ? ' is-on' : ''}`} title={t.journey.streakHint}>
            <dt>{t.journey.streakLabel}</dt>
            <dd>
              <Flame size={20} aria-hidden="true" className="stat__flame" />
              <NumberTicker value={streak} />
              <span className="sr-only">{t.journey.streak(streak)}</span>
            </dd>
          </div>
        </dl>

        <section className="card dash__journey" aria-labelledby="ov-journey">
          <div className="card__head">
            <h2 id="ov-journey" className="card__h">
              {t.journey.title}
            </h2>
            <a className="textlink" href={hrefFor('progress')}>
              {t.nav.progress}
              <ArrowRight size={15} aria-hidden="true" className="flip-rtl" />
            </a>
          </div>
          <MilestoneTrack earned={earned} compact />
        </section>

        <section className="card dash__practice" aria-labelledby="ov-practice">
          <div className="card__head">
            <h2 id="ov-practice" className="card__h">
              <Dumbbell size={18} aria-hidden="true" />
              {t.nav.practice}
            </h2>
            <WorksOffline />
          </div>
          <p className="card__body card__body--ink" dir="auto">
            {practice.lesson.title}
          </p>
          <p className="card__muted">{t.app.practiceCardBody}</p>
          <MasteryBar session={practice} />
          <p className="card__line">
            {t.app.masteredOf(practice.progress.mastered, practice.progress.total)} ·{' '}
            {t.app.answers(practice.progress.answered)}
          </p>
          <div className="card__actions">
            <Button variant="secondary" onClick={() => navigate('practice')}>
              {practiceRow.actions.length ? t.app.practiceContinue : t.app.practiceStart}
            </Button>
          </div>
        </section>

        <section className="card dash__recent" aria-labelledby="ov-recent">
          <div className="card__head">
            <h2 id="ov-recent" className="card__h">
              {t.app.recent}
            </h2>
            <a className="textlink" href={hrefFor('learning')}>
              {t.app.seeAll}
              <ArrowRight size={15} aria-hidden="true" className="flip-rtl" />
            </a>
          </div>
          {history.lessons.length ? (
            <ul className="rows">
              {history.lessons.slice(0, 3).map((h) => (
                <li key={h.id} className="row">
                  <span className="row__main">
                    <span className="row__title" dir="auto">
                      {h.lesson.title}
                    </span>
                    <span className="row__meta">
                      {t.app.modeShort[h.mode] ?? h.mode} · {formatDate(t, h.updatedAt)}
                    </span>
                  </span>
                  <span className="row__side">{t.app.masteredOf(h.progress.mastered, h.progress.total)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="card__muted">{history.status === 'loading' ? t.app.loading : t.app.recentEmpty}</p>
          )}
        </section>

        <section className="card dash__net" aria-labelledby="ov-net-title">
          <div className="card__head">
            <h2 id="ov-net-title" className="card__h">
              {online ? <Wifi size={18} aria-hidden="true" /> : <CloudOff size={18} aria-hidden="true" />}
              {online ? t.net.online : t.net.offlineTitle}
            </h2>
          </div>
          <OfflineCapabilities />
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ My Learning */

function HistoryRow({ h }: { h: HistoryLesson }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const s = useMemo(() => historySession(h), [h]);
  const id = `hist-${h.id}`;
  return (
    <li className="lrow">
      <div className="lrow__top">
        <span className="lrow__icon" aria-hidden="true">
          {h.mode === 'live' ? <Sparkles size={18} /> : <BookOpen size={18} />}
        </span>
        <span className="row__main">
          <span className="row__title" dir="auto">
            {h.lesson.title}
          </span>
          <span className="row__meta">
            <span className={`modetag modetag--${h.mode}`}>{t.app.modeShort[h.mode] ?? h.mode}</span>
            <span>{t.app.stage[h.stage] ?? h.stage}</span>
            <span>{t.app.updated(formatDate(t, h.updatedAt))}</span>
          </span>
        </span>
        <span className="lrow__stats">
          <MasteryBar session={s} />
          <span className="row__side">
            {t.app.masteredOf(h.progress.mastered, h.progress.total)} · {t.app.answers(h.progress.answered)}
          </span>
        </span>
        <Button variant="quiet" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {open ? t.app.hide : t.app.view}
        </Button>
      </div>
      {open ? (
        <div id={id} className="lrow__map">
          <ReadOnlyMap session={s} withDetails />
        </div>
      ) : null}
    </li>
  );
}

function RunRow({ run, current }: { run: RunSummary; current: boolean }) {
  const t = useT();
  return (
    <li className="lrow">
      <div className="lrow__top">
        <span className="lrow__icon" aria-hidden="true">
          <Dumbbell size={18} />
        </span>
        <span className="row__main">
          <span className="row__title" dir="auto">
            {run.session.lesson.title}
          </span>
          <span className="row__meta">
            <span className="modetag modetag--practice">{t.app.modeShort.practice}</span>
            <span>{t.practice.runLabel(formatDate(t, run.row.started))}</span>
            <span className={`syncstate${run.synced ? ' is-synced' : ''}`}>
              {run.synced ? <CloudCheck size={14} aria-hidden="true" /> : <HardDrive size={14} aria-hidden="true" />}
              {run.synced ? t.app.synced : t.app.waitingSync}
            </span>
          </span>
        </span>
        <span className="lrow__stats">
          <MasteryBar session={run.session} />
          <span className="row__side">
            {t.app.masteredOf(run.session.progress.mastered, run.session.progress.total)} ·{' '}
            {t.app.answers(run.session.progress.answered)}
          </span>
        </span>
        {current ? (
          <Button variant="quiet" onClick={() => navigate('practice')}>
            {t.app.practiceContinue}
          </Button>
        ) : (
          <span />
        )}
      </div>
    </li>
  );
}

function HistoryStatus() {
  const t = useT();
  const history = useHistory();
  if (history.status === 'loading' && !history.lessons.length) return <p className="card__muted">{t.app.loading}</p>;
  if (history.status === 'cached') return <p className="card__muted">{t.app.historyOffline}</p>;
  if (history.status === 'unavailable')
    return <p className="card__muted">{history.lessons.length ? t.app.historyOffline : t.app.historyUnavailable}</p>;
  if (!history.lessons.length && history.status === 'ok') return <p className="card__muted">{t.app.historyEmpty}</p>;
  return null;
}

export function LearningView({ app }: { app: AppApi }) {
  const t = useT();
  const history = useHistory();
  const runs = usePracticeRuns();
  const { session } = app;
  const currentRunId = useMemo(() => latestRow(t.locale).id, [t.locale]);

  useEffect(() => {
    void refreshHistory();
  }, []);

  return (
    <div className="page">
      <PageHead
        title={t.nav.learning}
        lede={t.app.learningLede}
        actions={
          <Button variant="secondary" onClick={() => navigate('diagnostic')} icon={<Plus size={16} aria-hidden="true" />}>
            {t.ws.newLesson}
          </Button>
        }
      />

      <section className="card" aria-labelledby="lr-device">
        <div className="card__head">
          <h2 id="lr-device" className="card__h">
            <HardDrive size={18} aria-hidden="true" />
            {t.app.inProgress}
          </h2>
          <WorksOffline />
        </div>
        <ul className="lrows">
          {session ? (
            <li className="lrow lrow--current">
              <div className="lrow__top">
                <span className="lrow__icon" aria-hidden="true">
                  <ScanSearch size={18} />
                </span>
                <span className="row__main">
                  <span className="row__title" dir="auto">
                    {session.lesson.title}
                  </span>
                  <span className="row__meta">
                    <span className={`modetag modetag--${session.mode}`}>{t.app.modeShort[session.mode]}</span>
                    <span>{t.phaseNow[phaseOf(session)]}</span>
                  </span>
                </span>
                <span className="lrow__stats">
                  <MasteryBar session={session} />
                  <span className="row__side">
                    {t.app.masteredOf(session.progress.mastered, session.progress.total)} ·{' '}
                    {t.app.answers(session.progress.answered)}
                  </span>
                </span>
                <Button variant="primary" onClick={() => navigate('diagnostic')}>
                  {session.stage === 'complete' ? t.app.openReport : t.app.resumeLesson}
                </Button>
              </div>
            </li>
          ) : null}
          {runs.map((run) => (
            <RunRow key={run.row.id} run={run} current={run.row.id === currentRunId} />
          ))}
        </ul>
        {!session && !runs.length ? (
          <div className="card__actions">
            <Button onClick={() => navigate('diagnostic')}>{t.app.startTitle}</Button>
            <Button variant="secondary" onClick={() => navigate('practice')}>
              {t.app.practiceStart}
            </Button>
          </div>
        ) : null}
      </section>

      <section className="card" aria-labelledby="lr-history">
        <div className="card__head">
          <h2 id="lr-history" className="card__h">
            <BookOpen size={18} aria-hidden="true" />
            {t.app.history}
          </h2>
        </div>
        <HistoryStatus />
        {history.lessons.length ? (
          <ul className="lrows">
            {history.lessons.map((h) => (
              <HistoryRow key={h.id} h={h} />
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Knowledge Map */

export function MapView({ app }: { app: AppApi }) {
  const t = useT();
  const { session } = app;
  const practiceRow = useMemo(() => latestRow(t.locale), [t.locale]);
  const hasPractice = practiceRow.actions.length > 0;
  const [source, setSource] = useState<'lesson' | 'practice'>(session ? 'lesson' : 'practice');
  const shown = source === 'lesson' && session ? session : hasPractice ? practiceSession(practiceRow) : null;
  const choices = [
    ...(session ? [{ id: 'lesson' as const, label: t.nav.currentLesson }] : []),
    ...(hasPractice ? [{ id: 'practice' as const, label: t.nav.practice }] : []),
  ];

  return (
    <div className="page">
      <PageHead
        title={t.nav.map}
        lede={t.app.mapLede}
        meta={
          choices.length > 1 ? (
            <div className="seg" role="group" aria-label={t.app.mapSource}>
              {choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`seg__btn${source === c.id ? ' is-active' : ''}`}
                  aria-pressed={source === c.id}
                  onClick={() => setSource(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          ) : null
        }
      />
      {shown ? (
        <section className="card mapview" aria-label={shown.lesson.title}>
          <div className="mapview__head">
            <h2 className="card__h" dir="auto">
              {shown.lesson.title}
            </h2>
            <MasteryBar session={shown} />
          </div>
          <MapExplorer key={`${source}-${shown.sessionToken}`} session={shown} />
        </section>
      ) : (
        <section className="card empty" aria-labelledby="map-empty">
          <Network size={28} aria-hidden="true" className="empty__icon" />
          <h2 id="map-empty" className="card__h">
            {t.app.mapEmptyTitle}
          </h2>
          <p className="card__muted">{t.app.mapEmptyBody}</p>
          <div className="card__actions">
            <Button onClick={() => navigate('diagnostic')}>{t.app.startTitle}</Button>
            <Button variant="secondary" onClick={() => navigate('practice')}>
              {t.app.practiceStart}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function MapExplorer({ session }: { session: Session }) {
  const focus =
    session.stage === 'question'
      ? (session.question?.conceptId ?? null)
      : session.stage === 'remediation'
        ? (session.remediation?.conceptId ?? null)
        : null;
  const [selected, setSelected] = useState<string | null>(focus ?? session.lesson.targetConceptId ?? null);
  return (
    <div className="mapview__grid">
      <div className="mapview__canvas">
        <LearningMap session={session} focusId={focus} selectedId={selected} onSelect={setSelected} />
      </div>
      <div className="mapview__side">
        <ConceptDetails session={session} conceptId={selected} focusId={focus} onSelect={setSelected} />
        <ConceptList session={session} focusId={focus} selectedId={selected} onSelect={setSelected} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ AI Diagnostic */

export function DiagnosticView({ app }: { app: AppApi }) {
  const t = useT();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { session } = app;

  if (!session) return <DiagnosticStart app={app} />;

  const requestNew = () => {
    if (session.stage === 'complete') app.newLesson();
    else setConfirmOpen(true);
  };

  return (
    <>
      <Workspace
        session={session}
        pending={app.pending}
        busy={app.busy}
        actionError={app.actionError}
        queued={app.queued}
        head={
          <PageHead
            title={session.lesson.title}
            meta={
              <>
                <span className={`modetag modetag--${session.mode}`}>{t.mode[session.mode]}</span>
                {session.lesson.subject ? <span dir="auto">{session.lesson.subject}</span> : null}
                <span className={`savestate ${app.saved ? 'is-saved' : 'is-unsaved'}`} role="status">
                  {app.saved ? (
                    <>
                      <HardDrive size={15} aria-hidden="true" />
                      {t.ws.saved}
                    </>
                  ) : app.saved === false ? (
                    <>
                      <CloudOff size={15} aria-hidden="true" />
                      {t.ws.notSaved}
                    </>
                  ) : null}
                </span>
              </>
            }
            actions={
              <Button variant="secondary" onClick={requestNew} icon={<Plus size={16} aria-hidden="true" />}>
                {t.ws.newLesson}
              </Button>
            }
          />
        }
        onSubmitAnswer={app.submitAnswer}
        onContinue={app.continueAfterFeedback}
        onStartRetest={app.startRetest}
        onPracticeAgain={session.mode === 'sample' ? app.startSample : null}
        onNewLesson={app.newLesson}
        onRetry={app.retry}
        onDismissError={app.dismissError}
      />
      <ConfirmDialog
        open={confirmOpen}
        title={t.ws.leaveTitle}
        body={t.ws.leaveBody}
        confirmLabel={t.ws.startNew}
        cancelLabel={t.ws.keepGoing}
        onConfirm={() => {
          setConfirmOpen(false);
          app.newLesson();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  );
}

function DiagnosticStart({ app }: { app: AppApi }) {
  const t = useT();
  const online = useOnline();
  const [liveOpen, setLiveOpen] = useState(app.openLive);

  return (
    <div className="page">
      <PageHead title={t.nav.diagnostic} lede={t.app.diagLede} />
      {!online ? (
        <Notice
          tone="info"
          title={t.net.offlineTitle}
          actions={
            <Button onClick={() => navigate('practice')} icon={<Dumbbell size={16} aria-hidden="true" />}>
              {t.practice.cta}
            </Button>
          }
        >
          {t.app.offlineCardBody}
        </Notice>
      ) : null}
      <div className="starts">
        <section className="card card--feature" aria-labelledby="ds-demo">
          <p className="card__kicker">
            <NeedsNet />
          </p>
          <h2 id="ds-demo" className="card__title">
            {t.app.demoCardTitle}
          </h2>
          <p className="card__body">{t.app.demoCardBody}</p>
          <div className="card__actions">
            <Button
              variant="lavender"
              onClick={app.startSample}
              busy={app.sampleBusy}
              busyLabel={t.landing.starting}
              disabled={!online}
            >
              {t.app.startDemo}
            </Button>
          </div>
          {app.sampleError ? (
            <Notice
              title={errorText(t, app.sampleError.code, app.sampleError.message)}
              actions={<Button onClick={app.startSample}>{t.common.tryAgain}</Button>}
            />
          ) : null}
        </section>

        <section className="card" aria-labelledby="ds-own">
          {liveOpen && online ? (
            <LivePanel
              status={app.live}
              onAnalyze={app.analyzeLive}
              onTrySample={app.startSample}
              onClose={() => setLiveOpen(false)}
            />
          ) : (
            <>
              <p className="card__kicker">
                <NeedsNet />
              </p>
              <h2 id="ds-own" className="card__h card__h--lg">
                {t.app.ownCardTitle}
              </h2>
              <p className="card__muted">{t.app.ownCardBody}</p>
              <div className="card__actions">
                <Button
                  variant="secondary"
                  onClick={() => setLiveOpen(true)}
                  disabled={!online}
                  icon={<Sparkles size={16} aria-hidden="true" />}
                >
                  {t.app.analyzeOwn}
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ My Progress */

export function ProgressView({ app }: { app: AppApi }) {
  const t = useT();
  const online = useOnline();
  const { session } = app;
  const { history, runs, earned, streak } = useJourney(session);
  const [syncing, setSyncing] = useState(false);
  const unsynced = runs.some((r) => !r.synced);

  useEffect(() => {
    void refreshHistory();
  }, []);

  const sync = async () => {
    setSyncing(true);
    await syncNow();
    setSyncing(false);
    window.dispatchEvent(new Event('storage'));
  };

  return (
    <div className="page">
      <PageHead title={t.nav.progress} lede={t.app.progressLede} />

      <section className="card card--journey" aria-labelledby="pg-journey">
        <div className="card__head">
          <h2 id="pg-journey" className="card__h">
            {t.journey.title}
          </h2>
          <span className={`streak${streak > 0 ? ' is-on' : ''}`} title={t.journey.streakHint}>
            <Flame size={16} aria-hidden="true" />
            {t.journey.streak(streak)}
          </span>
        </div>
        <p className="card__muted">{t.journey.lede}</p>
        <MilestoneTrack earned={earned} />
      </section>

      <section className="card progress-now" aria-labelledby="pg-now">
        <div className="card__head">
          <h2 id="pg-now" className="card__h">
            {t.app.currentMastery}
          </h2>
          {session?.stage === 'complete' ? (
            <a className="textlink" href={hrefFor('diagnostic')}>
              {t.app.fullReport}
              <ArrowRight size={15} aria-hidden="true" className="flip-rtl" />
            </a>
          ) : null}
        </div>
        {session ? (
          <div className="progress-now__body">
            <MasteryRing concepts={session.lesson.concepts} size={164} />
            <div className="progress-now__detail">
              <p className="row__title" dir="auto">
                {session.lesson.title}
              </p>
              <MasteryBar session={session} className="mbar-seg--lg" />
              <Tally session={session} />
            </div>
          </div>
        ) : (
          <div className="card__actions">
            <p className="card__muted">{t.nav.noLesson}</p>
            <Button onClick={() => navigate('diagnostic')}>{t.app.startTitle}</Button>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="pg-practice">
        <div className="card__head">
          <h2 id="pg-practice" className="card__h">
            <Dumbbell size={18} aria-hidden="true" />
            {t.app.practiceResults}
          </h2>
          {unsynced ? (
            <Button variant="quiet" onClick={() => void sync()} disabled={!online} busy={syncing} busyLabel={t.app.syncing}>
              {t.app.syncNow}
            </Button>
          ) : null}
        </div>
        {runs.length ? (
          <ul className="rows">
            {runs.map((r) => (
              <li key={r.row.id} className="row">
                <span className="row__main">
                  <span className="row__title" dir="auto">
                    {t.practice.runLabel(formatDate(t, r.row.started))}
                  </span>
                  <span className="row__meta">
                    <span className={`syncstate${r.synced ? ' is-synced' : ''}`}>
                      {r.synced ? <CloudCheck size={14} aria-hidden="true" /> : <HardDrive size={14} aria-hidden="true" />}
                      {r.synced ? t.app.synced : t.app.waitingSync}
                    </span>
                  </span>
                </span>
                <MasteryBar session={r.session} />
                <span className="row__side">
                  {t.app.masteredOf(r.session.progress.mastered, r.session.progress.total)} ·{' '}
                  {t.app.answers(r.session.progress.answered)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card__actions">
            <p className="card__muted">{t.app.practiceEmpty}</p>
            <Button variant="secondary" onClick={() => navigate('practice')}>
              {t.app.practiceStart}
            </Button>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="pg-history">
        <div className="card__head">
          <h2 id="pg-history" className="card__h">
            <BookOpen size={18} aria-hidden="true" />
            {t.app.history}
          </h2>
        </div>
        <HistoryStatus />
        {history.lessons.length ? (
          <ul className="rows">
            {history.lessons.map((h) => (
              <li key={h.id} className="row">
                <span className="row__main">
                  <span className="row__title" dir="auto">
                    {h.lesson.title}
                  </span>
                  <span className="row__meta">
                    {t.app.modeShort[h.mode] ?? h.mode} · {t.app.stage[h.stage] ?? h.stage} · {formatDate(t, h.updatedAt)}
                  </span>
                </span>
                <MasteryBar session={h} />
                <span className="row__side">{t.app.masteredOf(h.progress.mastered, h.progress.total)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ Settings */

export function SettingsView({ app }: { app: AppApi }) {
  const t = useT();
  const ready = useOfflineReady();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleared, setCleared] = useState(false);

  return (
    <div className="page page--narrow">
      <PageHead title={t.nav.settings} />

      <section className="card setting" aria-labelledby="st-lang">
        <div className="setting__text">
          <h2 id="st-lang" className="card__h">
            {t.common.language}
          </h2>
          <p className="card__muted">{t.app.languageBody}</p>
        </div>
        <LanguageSwitcher />
      </section>

      <section className="card" aria-labelledby="st-app">
        <h2 id="st-app" className="card__h">
          {t.app.appTitle}
        </h2>
        <p className={`readyline${ready ? ' is-ready' : ''}`} role="status">
          {ready ? <CloudCheck size={16} aria-hidden="true" /> : <CloudOff size={16} aria-hidden="true" />}
          {ready ? t.app.offlineReady : t.app.offlineNotReady}
        </p>
        <div className="setting__install">
          <p className="card__muted">{t.app.installBody}</p>
          <InstallButton />
        </div>
        <OfflineCapabilities />
      </section>

      <section className="card" aria-labelledby="st-data">
        <h2 id="st-data" className="card__h">
          {t.app.dataTitle}
        </h2>
        <p className="card__muted">{t.app.dataBody}</p>
        {cleared ? (
          <p className="readyline is-ready" role="status">
            {t.app.dataCleared}
          </p>
        ) : null}
        <div className="card__actions">
          <Button variant="secondary" onClick={() => setConfirmOpen(true)} icon={<Trash2 size={16} aria-hidden="true" />}>
            {t.app.dataClear}
          </Button>
        </div>
      </section>

      <section className="card" aria-labelledby="st-privacy">
        <h2 id="st-privacy" className="card__h">
          {t.app.privacyTitle}
        </h2>
        <p className="card__muted">{t.landing.privacy}</p>
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title={t.app.dataClearTitle}
        body={t.app.dataClearBody}
        confirmLabel={t.app.dataClear}
        cancelLabel={t.common.cancel}
        onConfirm={() => {
          setConfirmOpen(false);
          app.clearDevice();
          setCleared(true);
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
