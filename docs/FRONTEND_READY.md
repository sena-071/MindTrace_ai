# Frontend ready

Offline integration for Claude uses `/offline` and a separate prebuilt bank. The client entry point registers a service worker and inserts an offline link after `.hero__actions`. To own the link directly in the landing component, add an anchor with `data-offline` and `href="/offline"`. The entry point will recognize it. The online flow is unchanged. History now also persists to Neon for this browser when configured. No access code or raw study input goes into offline storage.

The integrated frontend uses React Flow 12.x and all four routes. Lint, typecheck, production build and HTTP tests passed. The final showcase target is 4(x + 1) = 28 with x = 6.

Use the Next.js App Router, npm, TypeScript, Tailwind v4, @xyflow/react, lucide-react and motion. Import types from `@/lib/contracts`. See [the HTTP contract](API_CONTRACT.md).

Use real relative /api/* requests. Keep the current question on screen for feedback before revealing the next one. Only remediation needs a POST to /api/continue. Keep "Sample demo • prebuilt lesson" or "Groq-generated lesson" visible, explain generated content can contain mistakes and offer explicit sample on live errors. Never persist access codes or pasted text. Handle invalid sessions by inviting a restart.

Sample concept IDs are arithmetic, distribution, inverse and solving. Use returned IDs for all lessons and option submissions. Show unresolved and unassessed concepts at completion. Recommend the next review from the remaining gaps or learning concepts.
