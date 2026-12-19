import { replay, languages } from "./lesson.mjs";
import { registerWorker, connect, profile, records, reconcile, write } from "./sync.mjs";

const el = id => document.getElementById(id);
let language = languages.includes(navigator.language.slice(0, 2)) ? navigator.language.slice(0, 2) : "en";
let row, state, review = false, persistent = true;
const t = (en, fr, ar) => [en, fr, ar][languages.indexOf(language)];
const card = el("card");
const saved = () => t("Saved on this device", "Enregistré sur cet appareil", "محفوظ على هذا الجهاز");
const status = value => ({
  mastered: t("Mastered", "Maîtrisé", "متقن"),
  learning: t("Learning", "En cours", "قيد التعلّم"),
  unassessed: t("Unchecked", "Non évalué", "لم يُختبر"),
  suspected_gap: t("Possible gap", "Lacune possible", "فجوة محتملة"),
})[value];

function add(parent, tag, text, cls = "") {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}
function button(parent, text, fn, cls = "") {
  add(parent, "button", text, cls).onclick = fn;
}
function save() {
  try {
    if (!write(row)) return load();
    el("sync").textContent = saved();
    if (row.actions.length) void reconcile().then(updateSync);
  } catch {
    persistent = false;
    updateSync();
  }
}
function updateSync() {
  if (!persistent) {
    el("sync").textContent = t("Storage unavailable. Keep this tab open.", "Stockage indisponible. Garde cet onglet ouvert.", "التخزين غير متاح. أبقِ هذه الصفحة مفتوحة.");
    return;
  }
  if (profile() !== row.owner && row.owner !== "guest") return load();
  const current = records().find(r => r.id === row.id);
  if (current && row.owner === "guest") row.owner = current.owner;
  el("sync").textContent = current?.saved && current.saved === row.actions.length ?
    t("History synced", "Historique synchronisé", "تمت مزامنة السجل") : saved();
}

function load(fresh = false) {
  let owner = "guest", last;
  try {
    owner = profile();
    last = records(owner).find(r => r.language === language);
    localStorage.setItem("mindtrace.language", language);
  } catch { persistent = false; }
  row = !fresh && last ? last : { id: crypto.randomUUID(), started: new Date().toISOString(), owner, language, actions: [] };
  review = false;
  try { state = replay(language, row.actions); } catch { return load(true); }
  render();
  if (fresh) save();
  updateSync();
}

function perform(action) {
  if (persistent && row.owner !== profile()) {
    if (row.owner !== "guest") return load();
    row.owner = profile();
  }
  row.actions.push(action);
  state = replay(language, row.actions);
  review = action !== "next";
  save();
  render();
  card.focus();
}
function render() {
  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  el("language").value = language;
  el("badge").textContent = t("Offline practice • Prebuilt lesson", "Exercice hors ligne • Leçon préparée", "تدريب دون اتصال • درس مُعد مسبقًا");
  el("title").textContent = state.lesson.title;
  el("new").textContent = t("New practice", "Nouvel exercice", "تدريب جديد");
  el("past").textContent = t("Local practice history", "Historique sur cet appareil", "سجل التدريب على هذا الجهاز");
  el("map").replaceChildren();
  for (const concept of state.lesson.concepts) {
    const item = add(el("map"), "li", concept.label, concept.status);
    add(item, "small", status(concept.status));
  }
  card.replaceChildren();
  if (review && state.feedback) {
    const f = state.feedback;
    add(card, "h2", f.isCorrect ? t("Correct", "Bonne réponse", "إجابة صحيحة") :
      t("Let's check that step", "Vérifions cette étape", "لنراجع هذه الخطوة"));
    add(card, "p", t("Correct answer", "Réponse correcte", "الإجابة الصحيحة"));
    add(card, "p", f.solution, "math");
    add(card, "p", f.tip);
    button(card, t("Continue", "Continuer", "متابعة"), () => { review = false; render(); card.focus(); }, "next");
  } else if (state.question) {
    const q = state.question;
    const kind = {
      diagnostic: t("Solve for x", "Trouve x", "أوجد قيمة x"),
      probe: t("Prerequisite check", "Vérification des prérequis", "اختبار المتطلبات السابقة"),
      retest: t("Try a new example", "Essaie un nouvel exemple", "جرّب مثالًا جديدًا"),
    };
    const task = q.conceptId === "brackets" ? t("Expand", "Développe", "وزّع العامل") :
      q.conceptId === "products" ? t("Calculate", "Calcule", "احسب") : kind.diagnostic;
    add(card, "h2", (q.kind === "diagnostic" ? "" : kind[q.kind] + " · ") + task);
    add(card, "p", q.prompt, "math");
    const choices = add(card, "div", "", "choices");
    for (const option of q.options) button(choices, option.text, () => perform(option.id), "math");
  } else if (state.remediation) {
    const r = state.remediation;
    add(card, "h2", r.label);
    add(card, "p", r.description);
    add(card, "p", r.example, "math");
    button(card, t("Try again", "Réessayer", "حاول مجددًا"), () => perform("next"), "next");
  } else {
    add(card, "h2", t("Your learning trace", "Ton bilan", "نتيجة التدريب"));
    add(card, "p", state.progress.mastered + "/3 " + t("concepts mastered in practice", "notions maîtrisées pendant cet exercice", "مفاهيم مُتقنة في هذا التدريب"));
    const next = state.lesson.concepts.find(c => c.status === "suspected_gap") || state.lesson.concepts.find(c => c.status !== "mastered");
    if (next) add(card, "p", t("Review", "À revoir", "راجع") + " · " + next.label + ". " + next.description);
    for (const a of state.attempts) add(card, "p", (a.isCorrect ? t("Correct", "Correct", "صحيح") : t("Incorrect", "Incorrect", "غير صحيح")) + " · " + a.evidence);
  }
  el("history").replaceChildren();
  if (persistent) for (const past of records().filter(r => r.language === language).slice(0, 10)) {
    try {
      const report = replay(language, past.actions);
      add(el("history"), "p", new Date(past.started).toLocaleString(language) + " · " +
        report.progress.answered + " " + t("answers", "réponses", "إجابات") + " · " + report.progress.mastered + "/3 " + status("mastered"));
    } catch { /* Skip unreadable practice records. */ }
  }
}
el("language").onchange = () => { language = el("language").value; load(); };
el("new").onclick = () => load(true);
try {
  const last = localStorage.getItem("mindtrace.language");
  if (languages.includes(last)) language = last;
} catch { persistent = false; }
registerWorker().catch(() => {});
connect();
// Resolve the browser identity before showing stored results on a shared device.
if (navigator.onLine && persistent) {
  await Promise.race([reconcile(), new Promise(resolve => setTimeout(resolve, 1800))]);
}
load();
window.addEventListener("online", () => { void reconcile().then(updateSync); });
window.addEventListener("storage", () => { if (persistent) updateSync(); });
setInterval(() => { if (persistent && !document.hidden) updateSync(); }, 5000);
