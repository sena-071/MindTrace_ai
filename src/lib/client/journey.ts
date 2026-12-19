import { useMemo } from 'react';
import { useHistory } from './history';
import { earnedMilestones, streakDays, useProgressTick } from './milestones';
import { allRuns } from './practice-run';
import type { Session } from './types';

/** Everything the dashboard shows about your progress, from recorded answers only. */
export function useJourney(session: Session | null) {
  const history = useHistory();
  const tick = useProgressTick();
  // Practice runs and streak days live in device storage; the tick says when they changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const runs = useMemo(() => allRuns(), [tick]);
  const earned = useMemo(() => earnedMilestones(session, history.lessons, runs), [session, history.lessons, runs]);
  const streak = useMemo(
    () => streakDays([...history.lessons.filter(h => h.attempts.length).map((h) => h.updatedAt)]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [history.lessons, tick],
  );
  return { history, runs, earned, streak };
}
