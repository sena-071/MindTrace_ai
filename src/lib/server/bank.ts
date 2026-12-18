import "server-only";
import { z } from "zod";
import { consistentMath } from "./math.ts";

const text = (limit: number) => z.string().trim().min(1).max(limit);
const id = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/);
const unique = (values: string[]) => new Set(values.map(value =>
  value.normalize("NFKC").toLowerCase().replace(/\s+/g, "")
)).size === values.length;

export const itemSchema = z.strictObject({
  prompt: text(300),
  options: z.array(text(140)).length(4).refine(unique),
  answer: z.number().int().min(0).max(3),
  explanation: text(420),
});
const conceptSchema = z.strictObject({
  id, label: text(80), description: text(240),
  questions: z.array(itemSchema.refine(consistentMath, "Check the arithmetic.")).min(2).max(5),
  remediation: z.strictObject({
    title: text(100), explanation: text(500), workedExample: text(450), takeaway: text(200),
  }),
});

export const bankSchema = z.strictObject({
  title: text(120), subject: text(80), summary: text(320), targetConceptId: id,
  concepts: z.array(conceptSchema).min(3).max(7),
  edges: z.array(z.strictObject({ from: id, to: id })).min(2).max(21),
}).refine(({ concepts, edges, targetConceptId }) => {
  const ids = concepts.map(c => c.id);
  if (!unique(ids) || !ids.includes(targetConceptId) || !unique(concepts.map(c => c.label))
    || !unique(concepts.flatMap(c => c.questions.map(q => q.prompt)))
    || !unique(edges.map(e => e.from + ":" + e.to))
    || edges.some(e => !ids.includes(e.from) || !ids.includes(e.to))) return false;

  // Walk backwards from the target. Every node must lead to it.
  const visiting = new Set<string>();
  const done = new Set<string>();
  function visit(node: string): boolean {
    if (visiting.has(node)) return false;
    if (done.has(node)) return true;
    visiting.add(node);
    for (const edge of edges) {
      if (edge.to === node && !visit(edge.from)) return false;
    }
    visiting.delete(node);
    done.add(node);
    return true;
  }
  return visit(targetConceptId) && done.size === ids.length;
}, "Use a connected prerequisite DAG with distinct IDs, labels, prompts and edges.");

export type Bank = z.infer<typeof bankSchema>;
export type Item = z.infer<typeof itemSchema>;
