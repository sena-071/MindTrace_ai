# Devpost submission draft: MindTrace AI

> Draft for Ryze Hacks 2026 (AI in Education). Replace every `[bracketed]` item. Confirm the current
> deadline, rules and eligibility on the organizer pages and Devpost before submitting. Publish only
> with the team's approval; nothing here has been posted.

## Project title

MindTrace AI

## Tagline

Find the gap. Master the concept.

## Inspiration

Students who get a problem wrong are usually told the right answer, or asked to redo the whole topic.
Often the real difficulty is one step earlier: a prerequisite idea that the problem quietly depends on.
A student who can't solve `3(x + 2) = 18` may understand equations fine and still not be secure on
distributing a multiplication over brackets. We wanted a tool that traces a mistake back to that
earlier idea, rather than another chatbot that explains the answer.

## What it does

- **Maps the lesson.** It shows the concepts in a lesson as a dependency map, with arrows from each
  prerequisite to the ideas that build on it.
- **Diagnoses with evidence.** After a wrong answer it asks a targeted question on the likely
  prerequisite before deciding anything. A concept is marked as a *suspected gap* only when the
  answers support it.
- **Teaches that one piece.** A short mini-lesson covers only the suspected gap: an explanation, a
  worked example and a takeaway.
- **Checks again.** Retest questions on the gap, then a return to the original goal, update the map.
- **Shows the learning trace.** The report lists every answer in order, what changed, which concepts
  still need practice or were never checked, and a next step based on that evidence.

Two modes:
- **Sample demo · prebuilt lesson.** A curated algebra lesson with deterministic questions, always
  available and labelled as prebuilt.
- **Groq-generated lesson.** Paste lesson text (10–6,000 characters) and GroqCloud generates the
  concept map and questions. It is labelled as generated, with a note that it can contain mistakes.

No login and no cloud database. Progress is kept only in the browser's local storage and can be
cleared at any time. Access codes and pasted text are never stored.

## How we built it

- **Next.js (App Router) + TypeScript**, one app with same-origin API routes.
- **GroqCloud** for live lesson analysis, called only from the server. Model: `[GROQ_MODEL]` (the exact model ID set in the server's `GROQ_MODEL` environment variable; copy it from the deployment config).
- **React Flow (@xyflow/react)** for the concept map. A layered layout puts every prerequisite before
  its dependents; status is shown by icon, label and colour together.
- **Motion** for small state transitions (the focus ring moving to the concept being checked, feedback
  appearing), all disabled under `prefers-reduced-motion`.
- **Tailwind CSS v4** base with a small custom token system (surfaces, semantic states, radii, motion).
- **lucide-react** icons; **zod** validation on the server.
- **localStorage** for resume-on-refresh, with a "Saved on this device" indicator that appears only
  when the write actually succeeded.

## Challenges we ran into

- Keeping the diagnosis honest: one wrong answer is not enough to call something a gap, and one right
  answer is not mastery. The server decides states from accumulated attempts, and the UI never shows
  a status the server did not return.
- Feedback ordering: the answer endpoint returns the next question at the same time as feedback for the
  current one. The client keeps the submitted question on screen until the learner presses Continue.
- Making a node graph accessible: keyboard-selectable nodes, a details panel with evidence, and a full
  text list of concepts and prerequisites as an alternative to the canvas.

## Accomplishments that we're proud of

- An end-to-end diagnostic loop (map, probe, mini-lesson, retest, report) that fits in a three-minute demo.
- Every number on screen comes from the server's session state. There are no invented scores or progress timers.
- It works on a 390px phone as well as on desktop, with keyboard and screen-reader support.

## What we learned

- Small, well-chosen prerequisite checks say more than long quizzes.
- Labelling AI output clearly (prebuilt vs generated) makes the product easier to trust.
- Accessible graph UI needs a text alternative designed alongside it, not added at the end.

## What's next for MindTrace AI

- Teacher-authored concept maps and question banks for more subjects.
- Spaced review of suspected gaps across sessions (opt-in, still local-first).
- Classroom pilots to measure whether targeted remediation shortens time-to-mastery. We have not
  measured this yet and make no claims about it.

## Built with

`nextjs` `typescript` `react` `tailwindcss` `groq` `react-flow` `motion` `zod` `lucide`

## Links

- Demo: `[DEMO_URL]`
- Code: `[PUBLIC_REPO_URL]`
- Video (≤ 3 minutes, YouTube or Vimeo): `[VIDEO_URL]`
- Ryze Submission ID: `[RYZE_SUBMISSION_ID]`

## Submission checklist

- [ ] Working demo link **or** public code repository
- [ ] Demo video, up to 3 minutes, on YouTube or Vimeo (see `docs/DEMO_SCRIPT.md`)
- [ ] Tools and models listed truthfully, including the exact Groq model ID
- [ ] Screenshots taken from the real app (no mock-ups presented as the product)
- [ ] Ryze Submission ID entered
- [ ] Deadline and eligibility confirmed on the organizer page and Devpost
- [ ] Team has approved public publication of the repo, video and Devpost page
