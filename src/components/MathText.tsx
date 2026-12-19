import { Fragment } from 'react';

// Runs like "3(x+2)=18", "x = 4", "4x + 12", "2(x + 5) = 18", "-3x".
const EXPRESSION =
  /[−\-]?[0-9a-z().]+(?:\s?[=+\-−×÷*/^]\s?[−\-]?[0-9a-z().]+)+|\d+\([^)\s]{1,24}\)|\b\d+[a-z]\b/gi;

function isMath(fragment: string): boolean {
  // Needs a digit and no ordinary words (3+ letters in a row).
  return /\d/.test(fragment) && !/[a-z]{3,}/i.test(fragment);
}

/**
 * Renders plain text with math-like runs set in a math face and kept on one
 * line. No markup is interpreted: input stays plain text.
 */
export function MathText({ text }: { text: string }) {
  const parts: { text: string; math: boolean }[] = [];
  let last = 0;
  for (const match of text.matchAll(EXPRESSION)) {
    const value = match[0];
    const index = match.index ?? 0;
    if (!isMath(value)) continue;
    if (index > last) parts.push({ text: text.slice(last, index), math: false });
    parts.push({ text: value, math: true });
    last = index + value.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), math: false });

  // dir="auto": lesson text keeps its own direction inside an Arabic page.
  return (
    <span dir="auto" className="content">
      {parts.map((p, i) =>
        p.math ? (
          <span key={i} className="math" dir="ltr">
            {p.text.replace(/\*/g, '×').replace(/(?<=\s|^)-(?=\s)/g, '−')}
          </span>
        ) : (
          <Fragment key={i}>{p.text}</Fragment>
        ),
      )}
    </span>
  );
}
