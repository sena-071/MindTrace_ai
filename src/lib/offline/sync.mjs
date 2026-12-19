// Persist append-only runs for the two curated banks. Never upload a live lesson.
export function registerWorker() {
  if ("serviceWorker" in navigator) return navigator.serviceWorker.register("/mindtrace-sw.js", { scope: "/", updateViaCache: "none" });
  return Promise.resolve(undefined);
}
const prefix = "mindtrace.offline.v1.";
const active = prefix + "active";
export function profile() {
  return localStorage.getItem(active) || "guest";
}
export function records(owner = profile(), bank = "practice") {
  const key = prefix + owner + ".";
  const all = [];
  for (const name of Object.keys(localStorage).filter(k => k.startsWith(key))) {
    try {
      const row = JSON.parse(localStorage.getItem(name));
      if ((!bank || (row.bank || "practice") === bank) && typeof row.started === "string" && row.owner === owner && name === key + row.id && Array.isArray(row.actions)) all.push(row);
    } catch { /* Ignore corrupted records. */ }
  }
  return all.sort((a, b) => b.started.localeCompare(a.started));
}
export function write(row) {
  const name = prefix + row.owner + "." + row.id;
  const existing = JSON.parse(localStorage.getItem(name) || "null");
  if (existing && (existing.actions.length > row.actions.length ||
    existing.actions.some((item, i) => row.actions[i] !== item))) return false;
  if (existing?.saved > (row.saved || 0)) row.saved = existing.saved;
  localStorage.setItem(name, JSON.stringify(row));
  return true;
}

let running, dirty = false;
export function reconcile() {
  if (running) { dirty = true; return running; }
  running = (async () => {
    do {
      dirty = false;
      if (!await sync()) return false;
    } while (dirty);
    return true;
  })().catch(() => false).finally(() => { running = null; });
  return running;
}

async function sync() {
  if (!navigator.onLine) return false;
  const init = { cache: "no-store", credentials: "same-origin", redirect: "error" };
  const response = await fetch("/api/offline", { ...init, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return false;
  const { profile: owner } = await response.json();
  if (!owner || !/^[a-f0-9]{64}$/.test(owner)) return false;
  const previous = profile();
  if (previous === "guest") {
    // First connection on a previously unbound device. Never reassign a known profile.
    for (const row of records("guest", null)) {
      write({ ...row, owner });
      localStorage.removeItem(prefix + "guest." + row.id);
    }
  }
  if (previous !== "guest" && previous !== owner) {
    // A different signed cookie must not inherit the previous learner's local view.
    // Preserve their data alongside their queued rows for the original profile.
    for (const key of ["mindtrace.progress.v1", "mindtrace.queue.v1", "mindtrace.history.v1",
      "mindtrace.days.v1", "mindtrace.milestones.v1"]) {
      const value = localStorage.getItem(key);
      if (value !== null) localStorage.setItem(prefix + previous + ".view." + key, value);
      const restored = localStorage.getItem(prefix + owner + ".view." + key);
      if (restored === null) localStorage.removeItem(key);
      else localStorage.setItem(key, restored);
      localStorage.removeItem(prefix + owner + ".view." + key);
    }
  }
  localStorage.setItem(active, owner);
  if (previous !== "guest" && previous !== owner && typeof window !== "undefined") {
    window.location.reload();
    return false;
  }
  for (const row of records(owner, null).reverse()) {
    if (!row.actions.length || row.saved === row.actions.length) continue;
    const { id, started, language, actions, bank, base } = row;
    const result = await fetch("/api/offline", {
      ...init, method: "POST", headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000), body: JSON.stringify({ profile: owner, id, started, language, actions, bank, base }),
    });
    if (result.ok && (await result.json()).saved) {
      const latest = records(owner, null).find(r => r.id === row.id);
      if (latest && JSON.stringify(latest.actions) === JSON.stringify(actions)) {
        write({ ...latest, saved: actions.length });
        if (typeof window !== "undefined") window.dispatchEvent(new Event("mindtrace:synced"));
      } else if (latest) dirty = true;
    } else if (result.status >= 500 || result.status === 403) return false;
  }
  return true;
}

export function connect() {
  const retry = () => { if (navigator.onLine) void reconcile(); };
  window.addEventListener("storage", event => {
    if (event.key === active && event.oldValue && event.newValue !== event.oldValue) window.location.reload();
  });
  window.addEventListener("online", retry);
  window.addEventListener("pageshow", retry);
  setInterval(() => {
    try {
      if (!document.hidden && records(profile(), null).some(r => r.actions.length && r.actions.length !== r.saved)) retry();
    } catch { /* Device storage may be disabled. */ }
  }, 30000);
  retry();
}
