import "server-only";
import type { Item } from "./bank.ts";

const normalize = (value: string) => value.normalize("NFKC").replace(/−/g, "-").trim();

// Deliberately narrow. Only evaluate recognized complete forms, never arbitrary expressions.
function expectedValue(prompt: string) {
  const text = normalize(prompt)
    .replace(/^(?:solve(?: for [a-z])?|compute|calculate|find [a-z](?: if)?|what is|evaluate)\s*:?\s*/i, "")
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
  const prompt = normalize(item.prompt).replace(/\s/g, "").replace(/[.?]$/, "");
  const expansion = /^expand:?(\d+)\(x([+-]\d+)\)$/i.exec(prompt);
  if (expansion) {
    const coefficient = Number(expansion[1]);
    const constant = coefficient * Number(expansion[2]);
    const forms = item.options.map(option => {
      const match = /^(\d*)x([+-]\d+)?$/i.exec(normalize(option).replace(/\s/g, ""));
      return match ? [Number(match[1] || 1), Number(match[2] || 0)].join(",") : null;
    });
    return !forms.includes(null) && new Set(forms).size === 4 && forms[item.answer] === [coefficient, constant].join(",");
  }
  const expected = expectedValue(item.prompt);
  if (expected === undefined) return true;
  const values = item.options.map(option => normalize(option).replace(/^[a-z]\s*=\s*/i, ""));
  if (!values.every(value => /^-?\d+(\.\d+)?$/.test(value))) return false;
  const conclusion = /(?:=|equals|is)\s*(-?\d+(?:\.\d+)?)\s*[.!]?$/.exec(normalize(item.explanation));
  if (conclusion && Number(conclusion[1]) !== expected && !/[×*÷/]/.test(item.explanation)) return false;
  const numbers = values.map(Number);
  return Number.isFinite(expected) && new Set(numbers).size === 4 && numbers[item.answer] === expected;
}
