'use client';

/**
 * Offline support on the client: connection status, the install prompt and the
 * service worker. The worker (public/mindtrace-sw.js) caches the app shell, static
 * assets and the public practice bank; API requests always go to the network.
 */

import { useSyncExternalStore } from 'react';

/* ---------- Connection status ---------- */

function subscribeOnline(f: () => void) {
  window.addEventListener('online', f);
  window.addEventListener('offline', f);
  return () => {
    window.removeEventListener('online', f);
    window.removeEventListener('offline', f);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/* ---------- Install prompt (Chromium browsers) ---------- */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallEvent | null = null;
const installListeners = new Set<() => void>();
const notifyInstall = () => installListeners.forEach((f) => f());

export function useInstallPrompt(): { canInstall: boolean; install: () => Promise<void> } {
  const canInstall = useSyncExternalStore(
    (f) => {
      installListeners.add(f);
      return () => installListeners.delete(f);
    },
    () => deferred !== null,
    () => false,
  );
  return {
    canInstall,
    install: async () => {
      const e = deferred;
      if (!e) return;
      deferred = null;
      notifyInstall();
      await e.prompt();
    },
  };
}

/* ---------- Service worker ---------- */

let started = false;

/** Registers the service worker once, in production builds only. */
export function startPwa() {
  if (started || typeof window === 'undefined') return;
  started = true;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    notifyInstall();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notifyInstall();
  });

  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;

  // Same URL the client entry point registers, so the app never runs two workers.
  navigator.serviceWorker
    .register('/mindtrace-sw.js', { scope: '/' })
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => {
      // The first visit loads its scripts before the worker is in control, so hand it
      // the list of assets this page already uses; the app then opens offline next time.
      const urls = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .filter((u) => u.startsWith(location.origin) && new URL(u).pathname.startsWith('/_next/static/'));
      reg.active?.postMessage({ type: 'CACHE_URLS', urls: [...new Set([...urls, `${location.origin}/`])] });
    })
    .catch(() => {
      /* No service worker: the app still works online. */
    });
}

/** True once a service worker controls this page, i.e. the app can open offline. */
export function useOfflineReady(): boolean {
  return useSyncExternalStore(
    (f) => {
      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {};
      navigator.serviceWorker.addEventListener('controllerchange', f);
      return () => navigator.serviceWorker.removeEventListener('controllerchange', f);
    },
    () => typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !!navigator.serviceWorker.controller,
    () => false,
  );
}
