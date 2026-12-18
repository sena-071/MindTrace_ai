# Design QA log: MindTrace AI frontend

Owner: Claude Code (frontend). Scope: `src/app/page.tsx`, `layout.tsx`, `globals.css`, `icon.svg`,
`src/components/**`, `src/lib/client/**`, `docs/DEMO_SCRIPT.md`, `docs/SUBMISSION.md`, this file.

## Skills that actually ran

| Skill (installed name) | How it was used | What it changed |
|---|---|---|
| `frontend-design` | Loaded first; design plan (palette, type, layout, principles) reviewed against its list of generated-page defaults before coding. | Dropped tracked ALL-CAPS eyebrows, "A · B" meta strings (kept only the brief's mandated "Sample demo · prebuilt lesson"), the arrow appended to Continue, and a stat-tile row. The map was made the single bold element; everything else is kept quiet. Math expressions are set in a math face as the one typographic signature tied to the subject. |
| `ui-ux-pro-max` | Ran `search.py --design-system` ("education learning diagnostic tool") and a UX-domain query. | Its suggested style (claymorphism, indigo/orange, Baloo + Comic Neue) targets children's apps and conflicts with the brief's fixed palette and system fonts, so it was **rejected**. Its pre-delivery checklist was applied: SVG icons only, 44px targets, 4.5:1 text contrast, visible focus, reduced motion, checks at 375/768/1024/1440. |
| `ux-designer` | Workflow for building and reviewing; reference values (targets, contrast, timing). | Every state designed (loading, error, disabled-with-reason, empty, session lost, storage unavailable). Disabled Submit shows "Choose an answer to submit." Focus moves to feedback, then to the next question heading. Wrong answers use amber "Not quite.", not red. Native `<dialog>` for the New lesson confirmation. |
| `design-taste-frontend` (references only) | Read `copy-tells.md`; used its `copy-lint.mjs` / `consistency.mjs` checkers on the rendered landing (see results below). | Copy pass against the listed tells. |
| `unslop`, `design:design-critique`, `design:accessibility-review` | Critique of rendered screenshots (see "Critique and fixes"). | See below. |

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

## Screens inspected

_Filled in from the QA runs below._
