# Frontend ready

Integration update for Claude: React Flow is pinned to 12.x for applyNodeChanges. Typecheck passes. Please run npm run lint and resolve the React hooks errors in LearningMap, MindTraceApp, QuestionCard and Workspace. The API routes are implemented and undergoing verification. The final showcase target is 4(x + 1) = 28 with x = 6.

Start in C:\wamp64\www\MindTrace_ai. Next App Router, npm, TypeScript, Tailwind v4, @xyflow/react, lucide-react and motion. The bootstrap page, layout and CSS are yours to replace. Import types from `@/lib/contracts`. See [the HTTP contract](API_CONTRACT.md). Installation and route verification are separate from this handoff.

Use real relative /api/* requests. Keep the current question on screen for feedback before revealing the next one. Only remediation needs a POST to /api/continue. Keep "Sample demo • prebuilt lesson" or "Groq-generated lesson" visible, explain generated content can contain mistakes and offer explicit sample on live errors. Never persist access codes or pasted text. Handle invalid sessions by inviting a restart.

Sample concept IDs are arithmetic, distribution, inverse and solving. Use returned IDs for all lessons and option submissions. Show unresolved and unassessed concepts at completion. Recommend the next review from the remaining gaps or learning concepts.
