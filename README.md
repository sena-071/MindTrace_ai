# MindTrace AI

**Find the gap. Master the concept.**

MindTrace starts with a question about a learning goal. A missed answer leads to a prerequisite check. A missed check opens a short lesson, followed by new questions and a return to the goal. The report shows the evidence behind each status, including anything left unassessed.

## Run locally

Use Node.js 24 and npm. On a fresh checkout of the integrated branch, run these commands in PowerShell.

```powershell
Set-Location 'C:\wamp64\www\MindTrace_ai'
npm.cmd ci
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). The sample works without a database, account, or Groq key. For a production run, use `npm.cmd run build` followed by `npm.cmd start`. The build uses Next.js worker threads and in-process TypeScript checks for compatibility with restricted Windows environments.

## Try the sample

Choose **Try the algebra demo**. The prebuilt lesson uses four concepts and a private, curated bank.

1. Choose **x = 16** for the opening question. Check the prerequisite.
2. Choose **3x + 2**. Open the distribution mini-lesson.
3. Try a new question. Choose **4x + 12**, then **5x + 10**.
4. Choose **x = 4** for the transfer question and **x = 6** for the last question.
5. Open the learning trace. Six answers support two mastered concepts. Arithmetic and inverse operations remain unassessed.

A different choice can change the path. For example, a correct distribution probe leads to a check of inverse operations. A single correct retest counts as learning. Two consecutive correct answers on distinct questions support the session's mastery label.

## Live configuration

Create a private `.env.local` only if you do not have one. Use [.env.example](.env.example) for the variable names. Never commit local secrets or add a public prefix.

| Server variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | GroqCloud credential from the [Groq console](https://console.groq.com/keys) |
| `GROQ_MODEL` | Tested model ID `openai/gpt-oss-120b` |
| `SESSION_SECRET` | Stable random secret shared across instances. Use at least 32 random bytes encoded as base64url |
| `LIVE_ACCESS_CODE` | Private production access code for generating lessons |

Restart after changing settings. Development allows live generation without a code. Production requires all four settings for live generation. The status endpoint checks configuration only. A provider outage or quota limit can still interrupt a request. Rotate any credential previously exposed in a screenshot.

**Sample demo • prebuilt lesson** runs entirely on the application server. **Groq-generated lesson** sends the submitted topic or text to GroqCloud. Avoid personal or sensitive material. The server has no database or student-text logs. The browser saves progress, including the encrypted session and displayed content, on that device. Starting a new lesson clears the saved session.

## Architecture and limits

- Next.js App Router with TypeScript, Tailwind CSS and React Flow. See [API contract](docs/API_CONTRACT.md) and [shared types](src/lib/contracts.ts).
- `GET /api/status` reports availability. `POST /api/analyze` starts a sample or accepts 10–6000 characters for live generation. Requests are bounded and replies use no-store.
- Live generation uses [Groq structured output](https://console.groq.com/docs/structured-outputs) once per lesson with at most one retry for invalid output. A 48-second overall timeout bounds generation. Zod checks the graph, items and unique choices. The server inserts each correct answer into a random slot. Basic arithmetic and some simple linear equations have additional numeric checks.
- `POST /api/answer` grades the active question and returns feedback plus the next state. `POST /api/continue` starts a fresh retest after a mini-lesson. These transitions use no additional model calls. Sessions end after at most 12 answers.
- AES-256-GCM tokens contain the private bank, answer key and history. They expire after two hours and are limited to 96 KiB. Only the submitted answer key appears in feedback. Without a stable session secret, sample sessions use a process-local random key and can expire on restart or a change of instance.
- A valid older token can be replayed. Results are practice evidence, never certification. In-memory throttling is per process and resets on restart. A public deployment needs a stable secret and careful code distribution.
- Generated questions and explanations can be wrong. The checks cannot establish conceptual independence or correctness for arbitrary subjects. A failed live request leaves the sample as an explicit option.

## Verify

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd start
```

In a second terminal at the project root run `npm.cmd run test:api`. Set `TEST_URL` to the local server origin if using another port. Run the HTTP suite against a production build to exercise the access-code gate. Tests never require a paid model call.

The initial integration combined frontend `d669b59` with backend commits `7ae1d66` and `8f927a1`. Clean install, lint, typecheck, nine tests, production build, and the HTTP suite passed. The HTTP suite also ran without credentials. Windows blocked the default child-process build and test launches, so tests run in one process and the build uses worker threads.

The authenticated model list confirmed `openai/gpt-oss-120b`. The first JSON smoke response took about 1.62 seconds and supplied too few questions. One repair took about 3.66 seconds and supplied nine items, but four keys were incorrect on manual review. The final generator separates answers from distractors and checks supported math forms. Its regression tests use local fixtures. The revised prompt has not had a further paid or quota-consuming test.

## Release checklist

1. Verify the clean integrated `main` branch, sample journey, remaining gaps, expired-session handling and mobile layout. Review Git for local environment files and rotate any exposed credentials.
2. With deployment approval, [import the GitHub repository](https://vercel.com/new) in Vercel. Choose the Next.js preset, repository root, Node.js 24 and the Hobby plan for eligible personal use. Keep the default Vercel hostname.
3. Add the four private [environment variables](https://vercel.com/docs/environment-variables) to Production before deploying. For a sample-only deployment, set only `SESSION_SECRET`. Keep live credentials out of untrusted previews.
4. Open the deployed URL in a fresh browser. Check `/api/status`, finish the sample without a code and verify the live gate. Share a code privately only when permitted. Do not include it in the video or public submission.
5. Check the [organizer rules](https://ryzehacks.devpost.com/rules) before any submission. A repository push does not submit an entry.
