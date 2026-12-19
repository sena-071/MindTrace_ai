import { algebra } from '../curated.ts';
import type { Session } from '../contracts.ts';
import { replayDemo, start, type State } from '../server/engine.ts';
import { profile, records, reconcile, write } from '../offline/sync.mjs';
import type { HistoryLesson } from './history';

const bank = 'algebra-v1';
type Seed = Pick<State, 'attempts' | 'focus' | 'kind' | 'stage'>;
type Row = {
  bank: string; id: string; owner: string; started: string; language: string; actions: string[];
  base?: string; seed?: Seed; updated?: string; saved?: number;
};
type LocalSession = Session & { demo?: Row };

function owner() {
  try { return profile(); } catch { return 'guest'; }
}

function create(language: string): Row {
  return { bank, owner: owner(), language, id: crypto.randomUUID(), started: new Date().toISOString(), actions: [] };
}

function project(row: Row): LocalSession {
  const state = start('sample', algebra);
  if (row.seed) Object.assign(state, row.seed, { attempts: [...row.seed.attempts] });
  return { ...replayDemo(state, row.actions, 'demo:' + row.id), demo: row };
}

export function startDemo(language: string) {
  return project(create(language));
}

export function stepDemo(current: LocalSession, action: string, language: string) {
  // An existing server sample keeps its signed starting point for Neon replay.
  // No keys or tokens from Groq lessons are accepted here.
  if (current.mode !== 'sample' || !current.focusConceptId) throw Error('No active demo');
  const row = current.demo ?? {
    ...create(language), base: current.sessionToken,
    seed: { attempts: current.attempts, stage: current.stage, focus: current.focusConceptId,
      kind: current.question?.kind ?? 'retest' },
  };
  const me = owner();
  if (row.owner !== 'guest' && row.owner !== me) throw Error('Profile changed');
  const before = project(row);
  if (before.question?.id !== current.question?.id || before.stage !== current.stage) throw Error('Stale step');
  const next = { ...row, owner: me, updated: new Date().toISOString(), actions: [...row.actions, action] };
  const session = project(next);
  let written;
  try { written = write(next); } catch { return { session, stored: false }; }
  if (!written) throw Error('Another tab has advanced this lesson');
  if (navigator.onLine) void reconcile();
  return { session, stored: true };
}

export function localHistory(): HistoryLesson[] {
  try {
    return (records(profile(), bank) as Row[]).slice(0, 25).flatMap(row => {
      try {
        if (row.base && row.saved === row.actions.length) return [];
        const { lesson, stage, attempts, progress, suspectedGapId } = project(row);
        return [{ id: row.id, mode: 'sample' as const, startedAt: row.started, updatedAt: row.updated ?? row.started,
          lesson, stage, attempts, progress, suspectedGapId, localOnly: row.saved !== row.actions.length }];
      } catch { return []; }
    });
  } catch { return []; }
}
