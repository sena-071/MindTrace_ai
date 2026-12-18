import { connect } from "./lib/offline/sync.mjs";

// Keep the online app and its private data out of the offline cache.
connect();
function linkPractice() {
  const actions = document.querySelector(".hero__actions");
  if (!actions || document.querySelector("[data-offline]")) return;
  const link = document.createElement("a");
  link.dataset.offline = "true";
  link.style.cssText = "display:inline-flex;align-items:center;min-height:44px;color:#216749;font-weight:600;text-decoration:underline";
  link.href = "/offline";
  link.textContent = "Offline practice · FR · عربي";
  actions.after(link);
}
const observer = new MutationObserver(() => {
  if (!document.querySelector("[data-offline]")) linkPractice();
});
observer.observe(document.documentElement, { childList: true, subtree: true });
linkPractice();
