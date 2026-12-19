'use client';

import { CloudCheck, HardDrive, Plus, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/lib/client/i18n';
import { bumpProgress } from '@/lib/client/milestones';
import {
  isSynced,
  lastFeedback,
  latestRow,
  newRow,
  practiceSession,
  step,
  syncNow,
  type PracticeRow,
} from '@/lib/client/practice-run';
import { useOnline } from '@/lib/client/pwa';
import { navigate } from '@/lib/client/route';
import type { PendingFeedback } from '@/lib/client/storage';
import { PageHead } from './AppShell';
import { Button } from './ui';
import { Workspace } from './Workspace';

/**
 * Practice is a normal section of the app. It runs the shared offline lesson on the device,
 * so it keeps working when the connection drops, and its answers sync when it returns.
 * Each language keeps its own run: switching language shows that language's run.
 */
export function PracticeView() {
  const t = useT();
  return <PracticeRun key={t.locale} />;
}

function PracticeRun() {
  const t = useT();
  const online = useOnline();
  const [row, setRow] = useState<PracticeRow>(() => latestRow(t.locale));
  const [pending, setPending] = useState<PendingFeedback | null>(null);
  const [stored, setStored] = useState(true);
  const [tick, setTick] = useState(0);
  const session = useMemo(() => practiceSession(row), [row]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const synced = useMemo(() => row.actions.length > 0 && isSynced(row), [row, tick]);

  // Sync status follows the shared sync module: on reconnect, in other tabs and while waiting.
  useEffect(() => {
    const refresh = () => setTick((n) => n + 1);
    const onOnline = () => void syncNow().then(refresh);
    window.addEventListener('online', onOnline);
    window.addEventListener('storage', refresh);
    const timer = window.setInterval(refresh, 5000);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', refresh);
      window.clearInterval(timer);
    };
  }, []);

  const apply = (action: string) => {
    const result = step(row, action);
    setRow(result.row);
    setStored(result.stored);
    setPending(action === 'next' ? null : lastFeedback(result.row));
    if (action !== 'next') bumpProgress();
    if (navigator.onLine) void syncNow().then(() => setTick((n) => n + 1));
  };

  const startOver = () => {
    setRow(newRow(t.locale));
    setPending(null);
  };

  const status = !stored ? (
    <span className="syncstate is-off">
      <TriangleAlert size={15} aria-hidden="true" />
      {t.practice.storageOff}
    </span>
  ) : synced ? (
    <span className="syncstate is-synced">
      <CloudCheck size={15} aria-hidden="true" />
      {t.practice.synced}
    </span>
  ) : (
    <span className="syncstate">
      <HardDrive size={15} aria-hidden="true" />
      {t.practice.saved}
    </span>
  );

  return (
    <Workspace
      session={session}
      pending={pending}
      busy={false}
      actionError={null}
      head={
        <PageHead
          title={t.nav.practice}
          meta={
            <>
              <span className="modetag modetag--practice">{t.practice.badge}</span>
              <span role="status">{status}</span>
              {!online ? <span className="chip-offline">{t.net.offline}</span> : null}
            </>
          }
          lede={t.practice.lede}
          actions={
            row.actions.length ? (
              <Button variant="secondary" onClick={startOver} icon={<Plus size={16} aria-hidden="true" />}>
                {t.practice.newRun}
              </Button>
            ) : null
          }
        />
      }
      onSubmitAnswer={apply}
      onContinue={() => setPending(null)}
      onStartRetest={() => apply('next')}
      onPracticeAgain={startOver}
      onNewLesson={() => navigate('diagnostic')}
      onRetry={() => {}}
      onDismissError={() => {}}
    />
  );
}
