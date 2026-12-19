import { useSyncExternalStore } from 'react';

/** App sections, addressed by the URL hash so refresh, back and offline keep your place. */
export type Route = 'landing' | 'overview' | 'learning' | 'map' | 'diagnostic' | 'practice' | 'progress' | 'settings';

export const APP_ROUTES: Exclude<Route, 'landing'>[] = [
  'overview',
  'learning',
  'map',
  'diagnostic',
  'practice',
  'progress',
  'settings',
];

function parse(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split(/[/?]/)[0];
  return (APP_ROUTES as string[]).includes(name) ? (name as Route) : 'landing';
}

function subscribe(f: () => void) {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
}

export function useRoute(): Route {
  return useSyncExternalStore(
    subscribe,
    () => parse(window.location.hash),
    () => 'landing',
  );
}

export function hrefFor(route: Route): string {
  return route === 'landing' ? '#/' : `#/${route}`;
}

export function navigate(route: Route) {
  const target = hrefFor(route);
  if (window.location.hash !== target) window.location.hash = target;
  window.scrollTo({ top: 0 });
}

export function currentRoute(): Route {
  return typeof window === 'undefined' ? 'landing' : parse(window.location.hash);
}
