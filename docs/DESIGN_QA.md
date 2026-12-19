# Design QA log: MindTrace AI frontend

Owner: Claude Code (frontend). Scope: `src/app/page.tsx`, `layout.tsx`, `globals.css`, `icon.svg`,
`src/components/**`, `src/lib/client/**`, `docs/DEMO_SCRIPT.md`, `docs/SUBMISSION.md`, this file.

## Skills that actually ran

| Skill (installed name) | How it was used | What it changed |
|---|---|---|
| `frontend-design` | Loaded first; design plan (palette, type, layout, principles) reviewed against its list of generated-page defaults before coding. | Dropped tracked ALL-CAPS eyebrows, "A · B" meta strings (kept only the brief's mandated "Sample demo · prebuilt lesson"), the arrow appended to Continue, and a stat-tile row. The map was made the single bold element; everything else is kept quiet. Math expressions are set in a math face as the one typographic signature tied to the subject. |
| `ui-ux-pro-max` | Ran `search.py --design-system` ("education learning diagnostic tool") and a UX-domain query. | Its suggested style (claymorphism, indigo/orange, Baloo + Comic Neue) targets children's apps and conflicts with the brief's fixed palette and system fonts, so it was **rejected**. Its pre-delivery checklist was applied: SVG icons only, 44px targets, 4.5:1 text contrast, visible focus, reduced motion, checks at 375/768/1024/1440. |
| `ux-designer` | Workflow for building and reviewing; reference values (targets, contrast, timing). | Every state designed (loading, error, disabled-with-reason, empty, session lost, storage unavailable). Disabled Submit shows "Choose an answer to submit." Focus moves to feedback, then to the next question heading. Wrong answers use amber "Not quite.", not red. Native `<dialog>` for the New lesson confirmation. |
| `design-taste-frontend` (references and `copy-lint.mjs`) | Read `copy-tells.md`; ran `copy-lint.mjs` on the DOM Chrome rendered for the landing, feedback and mini-lesson screens. | 0 FAIL. Its two warnings are explained under "Copy check" below. |
| `unslop` | Audit of the rendered screens against its signs list. Verdict: light slop, so polish mode (no new direction, no new visuals). | Off-grid paddings (11/13/14/18/22px) moved onto the 4px grid; small headings 700 → 600 with no negative tracking; feedback titles lost their trailing period. |

Browser QA: `playwright-core` 1.66 driving the locally installed Chrome, plus `axe-core` 4.14
(WCAG 2.0/2.1/2.2 A and AA rules). Both were installed in a scratch folder outside the project; no project
dependency was added.

## Design system (in code)

- **Tokens** (`src/app/globals.css` `:root`): paper `#F7F8F4`, ink `#152820`, moss `#287A60` primary,
  forest `#10291F` editorial accent, amber (suspected gap), blue (learning), grey (not checked yet),
  red only for system errors. Radii 8–22px by hierarchy, two shadows, motion durations 140/240/320ms
  with one ease-out curve.
- **Type:** system UI stack (`Segoe UI Variable` / SF / Roboto) with tight display tracking; math runs set in
  `Cambria Math` / STIX via `MathText`. No web fonts, so nothing depends on font loading.
- **State language:** every concept state has its own icon shape and text label: dashed circle (not
  checked yet), half-filled circle (learning), triangle (suspected gap), check circle (mastered). It is
  used identically in map nodes, chips, the legend, the concept list and the report.
- **Primitives:** `Button` (primary / secondary / quiet, busy and disabled states), `StatusChip`,
  `StatusIcon`, `Notice` (error/info with actions), fields with count and inline error, the option tile,
  feedback block and concept node.

## How the screens were checked

Every run used the production build (`npm run build`, then `next start` on port 3100) against Codex's real
API routes, driven by scripts in a scratch folder:

- `qa.js` plays the whole sample lesson by clicking, at each viewport, takes screenshots at every step,
  runs axe on landing, workspace, feedback, mini-lesson and report, checks horizontal overflow, then
  reloads on the report to test restore.
- `qa-extra.js` covers edge states: live panel unavailable, live form validation, busy state, access-code
  error, network failure and retry, reload with feedback pending, resume card, confirm dialog, session
  lost, corrupt storage, keyboard-only answering.
- Browser: the installed Google Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`),
  not Playwright's bundled headless shell. The scripts fall back to the installed Microsoft Edge if
  Chrome will not start.

## Paths played (real backend, sample lesson)

**Path A: misconception first (the demo path)**, at 1440×900, 768×1024 and 390×844:

| Question | Chosen | Result | Button shown |
|---|---|---|---|
| Solve 3(x + 2) = 18 | x = 16 | Not quite | Check the prerequisite |
| Expand 3(x + 2) | 3x + 2 | Not quite | Open the mini-lesson |
| Mini-lesson: Let's strengthen Distribution | | | Try a new question |
| Expand 4(x + 3) | 4x + 12 | That's right | Next question |
| Expand 5(x + 2) | 5x + 10 | That's right | Next question |
| Solve 2(x + 5) = 18 | x = 4 | That's right | Next question |
| Solve 4(x + 1) = 28 | x = 6 | That's right | See your learning trace |

Report: 6 answered, 2 of 4 mastered (Distribution, Solving equations); Arithmetic and Inverse operations
listed under "Still unassessed".

**Path B: right first, then struggling** (first option every time), at 390×844 and 1440×900: 12 answers
across all four concepts and four mini-lessons (after misses on Distribution, Arithmetic twice and Inverse
operations). The report shows 0 of 4 mastered, and its next step names Arithmetic and Distribution. This
path exercises probes deeper in the graph, a correct retest that is not yet mastery, and the "Learning"
state on the goal.

## Results

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` (frontend files) | Pass |
| `npm run build` | Pass. Routes: `/` static; the four API routes dynamic. |
| axe-core, WCAG 2.0/2.1/2.2 A + AA | 0 violations on landing, workspace, feedback, mini-lesson, report (1440) |
| Horizontal overflow | None at 1440, 768 or 390 |
| Refresh restore | Restores at every viewport, including with feedback still on screen |
| Storage | localStorage holds only the session and the pending feedback; no access code, no passage text |
| Keyboard | Arrow keys choose options; focus moves to the feedback title after Submit; Tab reaches Continue |

Expected console lines during `qa-extra.js`: 403 (mocked access-code error), `ERR_INTERNET_DISCONNECTED`
(network cut on purpose) and 400 (tampered session token). Each one rendered its intended notice.

## Issues found in the browser and fixed

| Seen on | Problem | Fix |
|---|---|---|
| 1440, workspace | Map text rendered at about 10px: the LR layout fit a wide graph into a short canvas. | `chooseLayout` picks left-to-right or top-to-bottom by whichever gives the larger zoom; canvas height follows the graph. |
| 390, map | Zoom controls covered the bottom node. | Controls moved to a horizontal strip at bottom left, with height slack below the graph. |
| axe, landing | `aria-hidden-focus` on the preview map. | Preview canvas is `inert` as well as `aria-hidden`. |
| axe, workspace | React Flow attribution link under 24×24px (2.5.8). | Link given a 24px minimum height. |
| 768, landing | Opening the live panel made the hero jump. | Hero columns top-aligned. |
| 390, header | Two sample buttons on one screen. | Header "Try sample" hidden under 560px; the hero CTA remains. |
| x390, session lost | The unanswerable question stayed active under the error. | Card hidden; the notice offers "Start a new lesson". |
| x390, access code | The error was stated twice. | One message, next to the field. |
| 390, confirm dialog | The dialog sat in the top-left corner: Tailwind's preflight zeroes the margin a modal `<dialog>` uses to centre itself. | `margin: auto` on `.dialog`; verified centred at 390 and 1440. |
| all, feedback | The backend's evidence line ("Incorrect on Distribution (probe) — Expand 3(x + 2).") showed the internal word "probe" and repeated what was already on screen. | The feedback now says what the server marks the concept as ("Distribution is now marked as a suspected gap on your map."). The lists show the concept and the question separately. The engine's wording is only trimmed when it matches the engine's exact format, and anything else is shown unchanged. |
| all, progress row | The phase label repeated the question kind already on the card. | Shows the journey stage instead: Diagnosing, Relearning, Learning trace. |

## Copy check (`copy-lint.mjs` on the rendered DOM)

- Landing: 0 FAIL, 1 WARN for the footer line "Built for Ryze Hacks 2026, AI in Education track." It
  was kept, because it is the hackathon entry's factual credit.
- Feedback: 0 FAIL, 0 WARN.
- Mini-lesson: 0 FAIL, 1 WARN (em dashes). All three came from the backend's evidence strings, and the
  evidence change above removes them.

## Screenshots

Committed in `docs/qa-screenshots/` (production build, final run):

- `desktop-1440-landing.png`, `desktop-1440-workspace.png`, `desktop-1440-suspected-gap.png`,
  `desktop-1440-mini-lesson.png`, `desktop-1440-report.png`
- `mobile-390-question.png`, `mobile-390-suspected-gap.png`, `mobile-390-live-error.png`,
  `mobile-390-confirm-dialog.png`

The full runs (44 shots per path plus edge states) stay outside the repository, in the session scratch
folder.

## Not verified

- **Live Groq lessons.** The frontend clone has no secrets, so `/api/status` reports
  `liveAvailable: false`. The live panel's states were tested with a mocked status and mocked errors.
  A real generated lesson has not been played end to end.
- **Screen readers.** Semantics were checked with axe and by keyboard only. No NVDA or VoiceOver pass
  was run.
- **Browsers.** Only Chromium-based browsers were tested (installed Chrome, with Edge as fallback).
  Safari and Firefox were not.

## Final design sprint: handoff (Claude → Codex)

**Map (`LearningMap.tsx`, `PreviewMap.tsx`)**
- One status per node, read by border, icon and text. The goal is a separate round target mark, no longer a stacked badge.
- Causal path: the concept being checked, its prerequisites and its path to the goal stay full strength. Other nodes and edges are dimmed.
- Animations are one-shot and event-driven. No loops.
  - A missed goal that moves the focus to a prerequisite → a cyan reverse trace along the real path (0.6 s per edge, staggered).
  - Suspected gap → an amber ring flash. Learning → a cyan flash.
  - Mastered → a green forward trace toward the goal.
  - Reduced motion turns all of this off.
- Fullscreen button added to the map controls, alongside zoom and fit.
- The landing map is now a labeled five-step sample story. It plays once, has Replay, and with reduced motion shows the final step.

**Diagnostic**
- The striped mastery strip is removed. The phase steps and the Answered / Mastered counts stay.
- "Saved on this device" is removed from the header in all languages. Only a real save failure is shown.
- Feedback shows the correct answer plainly, plus "On the map: X is now <status>", the next step and one button.
- The mini-lesson draws the factor reaching both terms when the worked example is `a(x + b) = a × x + a × b`.

**Report**
- New: a before/after table, an outcome block for the goal (mastered, in progress, missed, or not retested), and an evidence timeline with a type tag per answer and the mini-lesson marked.

**Honesty fixes**
- The "Gap closed" milestone now needs a missed prerequisite that is now mastered (two correct answers in a row), not the first correct retest.
- The milestone note moved into the sidebar, so it never covers the page. The connection toast is screen-reader-only; the badge is the one visible indicator.

**Language**
- The built-in sample is localized on the client by its English source text (`src/lib/client/sample-l10n.ts`): lesson, questions, options, explanations, mini-lessons and evidence, in FR and AR.
- Live AI lessons stay in their generated language, and the page says so.
- No server or API change.

**Privacy text**
- It now says: anonymous cookie; the map and answers are stored on the MindTrace server when saved history is on; pasted text and access codes are never stored; text goes to Groq only to build the map.
- **Codex:** please confirm this matches production (DATABASE_URL set).

**Not changed**
- Service worker (`public/mindtrace-sw.js`, v2 from Codex), `sync.mjs`, `next.config.ts`, `package.json`, API, DB.

**Checks run on the production build**
- `tsc`, `eslint` and `next build` are clean.
- Browser runs in installed Chrome:
  - EN at 1440 and 1280×720; FR and AR at 390 and 1440.
  - axe and overflow checks on every screen.
  - Practice reaches its report.
  - The diagnostic flow: wrong goal → probe traced → gap → mini-lesson → two retests → mastery → back to the goal → report.
  - Switching to FR mid-lesson translates the question, and a reload keeps it.
  - Reduced motion.
  - The service worker controls the page, and an offline reload opens Practice (browser offline simulation).
  - All passed.

**Open**
- Sync after reconnect could not be verified locally: `/api/offline` returns `{"profile":null}` without a database. Verify on the deployed preview.
