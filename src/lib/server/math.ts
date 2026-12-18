import "server-only";
import type { Item } from "./bank.ts";

const normalize = (value: string) => value.normalize("NFKC").replace(/−/g, "-").trim();

// Deliberately narrow. Only evaluate recognized complete forms, never arbitrary expressions.
function expectedValue(prompt: string) {
  const text = normalize(prompt)
    .replace(/^(?:solve(?: for [a-z])?|calculate|find [a-z]|what is|evaluate)\s*:?\s*/i, "")
    .replace(/[?.]$/, "").replace(/\s/g, "");
  let match = /^([a-z])([+-])(\d+)=(-?\d+)$/i.exec(text);
  if (match) return Number(match[4]) - (match[2] === "+" ? 1 : -1) * Number(match[3]);
  match = /^(\d+)[a-z]=(-?\d+)$/i.exec(text);
  if (match) return Number(match[2]) / Number(match[1]);
  match = /^(\d+)\([a-z]([+-])(\d+)\)=(-?\d+)$/i.exec(text);
  if (match) return Number(match[4]) / Number(match[1]) - (match[2] === "+" ? 1 : -1) * Number(match[3]);
  match = /^(-?\d+)([+×*/÷-])(-?\d+)$/.exec(text);
  if (!match) return undefined;
  const left = Number(match[1]), right = Number(match[3]);
  switch (match[2]) {
    case "+": return left + right;
    case "-": return left - right;
    case "×": case "*": return left * right;
    default: return left / right;
  }
}

export function consistentMath(item: Item) {
  const expected = expectedValue(item.prompt);
  if (expected === undefined) return true;
  const values = item.options.map(option => normalize(option).replace(/^[a-z]\s*=\s*/i, ""));
  if (!values.every(value => /^-?\d+(\.\d+)?$/.test(value))) return true;
  const numbers = values.map(Number);
  return Number.isFinite(expected) && new Set(numbers).size === 4 && numbers[item.answer] === expected;
}
