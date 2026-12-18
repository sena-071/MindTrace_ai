import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const runtime = "nodejs";
const assets = new Map([
  ["index.html", "text/html"], ["lesson.mjs", "text/javascript"], ["screen.mjs", "text/javascript"],
  ["sync.mjs", "text/javascript"], ["worker.js", "text/javascript"], ["screen.css", "text/css"],
]);

export async function GET(_req: Request, context: { params: Promise<{ asset: string }> }) {
  const { asset } = await context.params;
  const mime = assets.get(asset);
  if (!mime) return new Response(null, { status: 404 });
  const file = await readFile(join(process.cwd(), "src/lib/offline", asset), "utf8");
  return new Response(file, { headers: {
    "Content-Type": mime + "; charset=utf-8", "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff", "Service-Worker-Allowed": "/",
    "Content-Security-Policy": "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  } });
}
