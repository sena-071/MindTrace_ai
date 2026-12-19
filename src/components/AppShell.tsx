'use client';

import {
  ArrowLeft,
  BookOpen,
  ChartNoAxesColumn,
  Dumbbell,
  LayoutDashboard,
  Menu,
  Network,
  ScanSearch,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useT } from '@/lib/client/i18n';
import { useJourney } from '@/lib/client/journey';
import { useOnline } from '@/lib/client/pwa';
import { APP_ROUTES, hrefFor, type Route } from '@/lib/client/route';
import type { Session } from '@/lib/client/types';
import { Wordmark } from './BrandMark';
import { InstallButton, LanguageSwitcher, NetworkBadge } from './Chrome';
import { MasteryRing, MilestoneToast } from './fx';

type AppRoute = (typeof APP_ROUTES)[number];

const ICON: Record<AppRoute, LucideIcon> = {
  overview: LayoutDashboard,
  learning: BookOpen,
  map: Network,
  diagnostic: ScanSearch,
  practice: Dumbbell,
  progress: ChartNoAxesColumn,
  settings: Settings,
};

/** Five destinations fit a phone's tab bar; the menu holds all seven. */
const TABS: AppRoute[] = ['overview', 'diagnostic', 'map', 'practice', 'progress'];

function NavItems({
  route,
  onNavigate,
  compact = false,
  pill,
}: {
  route: Route;
  onNavigate?: () => void;
  compact?: boolean;
  /** Shared-layout id of the moving highlight; one per navigation instance. */
  pill: string;
}) {
  const t = useT();
  const list = compact ? TABS : APP_ROUTES;
  return (
    <ul className={compact ? 'tabs__list' : 'nav__list'}>
      {list.map((r) => {
        const Icon = ICON[r];
        const active = r === route;
        return (
          <li key={r}>
            <a
              href={hrefFor(r)}
              className={`${compact ? 'tabs__item' : 'nav__item'}${active ? ' is-active' : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={onNavigate}
            >
              {active ? (
                <motion.span
                  layoutId={pill}
                  className={compact ? 'tabs__pill' : 'nav__pill'}
                  transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                  aria-hidden="true"
                />
              ) : null}
              <Icon size={compact ? 20 : 18} aria-hidden="true" />
              <span>{t.nav[r]}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function ConnectionLine() {
  const t = useT();
  const online = useOnline();
  if (!online) return <NetworkBadge onDark />;
  return (
    <span className="netline">
      <span className="netline__dot" aria-hidden="true" />
      {t.net.online}
    </span>
  );
}

function LessonMini({ session }: { session: Session | null }) {
  const t = useT();
  if (!session) {
    return (
      <div className="side__lesson">
        <p className="side__lesson-label">{t.nav.currentLesson}</p>
        <p className="side__lesson-empty">{t.nav.noLesson}</p>
      </div>
    );
  }
  return (
    <a className="side__lesson side__lesson--link" href={hrefFor('diagnostic')}>
      <MasteryRing concepts={session.lesson.concepts} size={52} stroke={6} label="" onDark />
      <span className="side__lesson-text">
        <span className="side__lesson-label">{t.nav.currentLesson}</span>
        <span className="side__lesson-title" dir="auto">
          {session.lesson.title}
        </span>
      </span>
    </a>
  );
}

export function AppShell({ route, session, children }: { route: Route; session: Session | null; children: ReactNode }) {
  const t = useT();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const { earned } = useJourney(session);

  // A route change closes the phone menu.
  useEffect(() => {
    if (drawerRef.current?.open) drawerRef.current.close();
  }, [route]);

  return (
    <div className="app">
      <aside className="side" aria-label={t.nav.label}>
        <a className="side__brand" href={hrefFor('overview')} aria-label={t.nav.overview}>
          <Wordmark onDark />
        </a>
        <nav className="nav" aria-label={t.nav.label}>
          <NavItems route={route} pill="side-pill" />
        </nav>
        <LessonMini session={session} />
        <MilestoneToast earned={earned} />
        <div className="side__foot">
          <div className="side__row">
            <ConnectionLine />
            <InstallButton onDark />
          </div>
          <LanguageSwitcher onDark />
          <a className="side__site" href={hrefFor('landing')}>
            <ArrowLeft size={15} aria-hidden="true" className="flip-rtl" />
            {t.nav.site}
          </a>
        </div>
      </aside>

      <header className="mbar">
        <a className="mbar__brand" href={hrefFor('overview')} aria-label={t.nav.overview}>
          <Wordmark onDark />
        </a>
        <div className="mbar__tools">
          <NetworkBadge onDark />
          <button
            type="button"
            className="mbar__menu"
            aria-label={t.nav.menu}
            aria-haspopup="dialog"
            onClick={() => drawerRef.current?.showModal()}
          >
            <Menu size={22} aria-hidden="true" />
          </button>
        </div>
      </header>

      <dialog
        ref={drawerRef}
        className="drawer"
        aria-label={t.nav.label}
        onClick={(e) => {
          if (e.target === drawerRef.current) drawerRef.current?.close();
        }}
      >
        <div className="drawer__panel">
          <div className="drawer__head">
            <Wordmark onDark />
            <button
              type="button"
              className="mbar__menu"
              aria-label={t.nav.close}
              onClick={() => drawerRef.current?.close()}
            >
              <X size={22} aria-hidden="true" />
            </button>
          </div>
          <nav className="nav" aria-label={t.nav.label}>
            <NavItems route={route} pill="drawer-pill" onNavigate={() => drawerRef.current?.close()} />
          </nav>
          <LessonMini session={session} />
          <div className="side__foot">
            <div className="side__row">
              <ConnectionLine />
              <InstallButton onDark />
            </div>
            <LanguageSwitcher onDark />
            <a className="side__site" href={hrefFor('landing')} onClick={() => drawerRef.current?.close()}>
              <ArrowLeft size={15} aria-hidden="true" className="flip-rtl" />
              {t.nav.site}
            </a>
          </div>
        </div>
      </dialog>

      <main id="main" className="app__main" tabIndex={-1}>
        {children}
      </main>

      <nav className="tabs" aria-label={t.nav.label}>
        <NavItems route={route} pill="tab-pill" compact />
      </nav>
    </div>
  );
}

/** Page heading used by every section: one h1, an optional line of context and actions. */
export function PageHead({
  title,
  lede,
  meta,
  actions,
}: {
  title: string;
  lede?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="phead">
      <div className="phead__text">
        <h1 className="phead__title" dir="auto">
          {title}
        </h1>
        {meta ? <div className="phead__meta">{meta}</div> : null}
        {lede ? <p className="phead__lede">{lede}</p> : null}
      </div>
      {actions ? <div className="phead__actions">{actions}</div> : null}
    </header>
  );
}
