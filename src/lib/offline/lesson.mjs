// This small, public practice bank is intentionally available on the device.
// It is independent of the server's private sample and Groq question banks.
export const languages = ["en", "fr", "ar"];
const ids = ["products", "brackets", "linear"];
const labels = [
  ["Multiplication", "Multiplication", "الضرب"],
  ["Distribution", "Distributivité", "خاصية التوزيع"],
  ["Linear equations", "Équations du premier degré", "المعادلات الخطية"],
];
const tips = [
  ["Count equal groups by adding the same number.", "Additionne plusieurs fois le même nombre.", "اجمع العدد نفسه عدة مرات."],
  ["Multiply every term inside the brackets.", "Multiplie chaque terme entre parenthèses.", "اضرب كل حد داخل القوسين في العامل الخارجي."],
  ["Divide both sides by the outside factor, then undo the addition.", "Divise les deux côtés par le facteur extérieur, puis soustrais le terme ajouté.", "اقسم الطرفين على العامل الخارجي ثم اطرح العدد المضاف."],
];
const examples = ["4 × 3 = 3 + 3 + 3 + 3 = 12", "3(x + 5) = 3x + 15", "2(x + 3) = 14 → x + 3 = 7 → x = 4"];
/** @type {Array<Array<[string, string[], number]>>} */
const items = [
  [
    ["6 × 3", ["9", "12", "18", "24"], 2],
    ["4 × 7", ["28", "11", "24", "32"], 0],
    ["8 × 5", ["13", "45", "35", "40"], 3],
    ["7 × 6", ["36", "42", "13", "48"], 1],
  ], [
    ["2(x + 4)", ["2x + 4", "2x + 8", "x + 8", "8x"], 1],
    ["5(x + 3)", ["5x + 15", "5x + 3", "x + 15", "8x"], 0],
    ["4(x + 2)", ["4x + 2", "x + 8", "6x", "4x + 8"], 3],
    ["6(x + 2)", ["6x + 2", "8x", "6x + 12", "x + 12"], 2],
  ], [
    ["2(x + 4) = 20", ["x = 16", "x = 10", "x = 6", "x = 14"], 2],
    ["3(x + 2) = 21", ["x = 7", "x = 5", "x = 19", "x = 9"], 1],
    ["4(x + 3) = 20", ["x = 2", "x = 5", "x = 17", "x = 8"], 0],
    ["5(x + 1) = 25", ["x = 5", "x = 6", "x = 24", "x = 4"], 3],
  ],
];

export function replay(language, actions) {
  const lang = languages.indexOf(language);
  if (lang < 0 || !Array.isArray(actions) || actions.length > 24) throw Error("Invalid practice");
  const concepts = ids.map((id, index) => ({
    id, label: labels[index][lang], description: tips[index][lang], status: "unassessed",
  }));
  const lesson = {
    title: labels[2][lang], subject: ["Algebra", "Algèbre", "الجبر"][lang],
    summary: tips[2][lang], targetConceptId: ids[2], concepts,
    edges: [{ from: ids[0], to: ids[1] }, { from: ids[1], to: ids[2] }],
  };
  let stage = "question", focus = 2, kind = "diagnostic", feedback = null;
  const attempts = [], count = [0, 0, 0], streak = [0, 0, 0];
  function question() {
    const [prompt, choices, answer] = items[focus][count[focus]];
    const options = choices.map((text, i) => ({ id: "abcd"[i], text }));
    return { id: ids[focus] + "-" + count[focus], prompt, options, answer, conceptId: ids[focus], kind };
  }
  for (const step of actions) {
    if (stage === "complete") throw Error("Already complete");
    if (stage === "remediation") {
      if (step !== "next") throw Error("Review first");
      stage = "question";
      kind = "retest";
      feedback = null;
      continue;
    }
    const q = question();
    if (!q.options.some(o => o.id === step)) throw Error("Invalid choice");
    const isCorrect = q.options[q.answer].id === step;
    const concept = concepts[focus];
    const evidence = q.prompt + " → " + q.options.find(o => o.id === step).text;
    attempts.push({ questionId: q.id, kind, conceptId: concept.id, isCorrect, evidence });
    feedback = { isCorrect, solution: q.options[q.answer].text, tip: concept.description };
    count[focus]++;
    streak[focus] = isCorrect ? streak[focus] + 1 : 0;
    concept.status = streak[focus] >= 2 ? "mastered" :
      !isCorrect && focus !== 2 ? "suspected_gap" : "learning";
    const fresh = count[focus] < items[focus].length;
    if (!isCorrect && focus > 0 && !count[focus - 1] && (kind === "diagnostic" || kind === "retest")) {
      focus--;
      kind = "probe";
    } else if (!isCorrect && fresh) {
      stage = "remediation";
    } else if (isCorrect && kind === "probe" && count[focus + 1] < 4) {
      focus++;
      stage = "remediation";
    } else if (isCorrect && fresh && streak[focus] < 2) {
      kind = focus === 2 && kind === "diagnostic" ? "diagnostic" : "retest";
    } else {
      do { focus++; } while (focus < 3 && count[focus] === 4);
      if (focus === 3) stage = "complete";
      else kind = focus === 2 ? "diagnostic" : "retest";
    }
  }
  const current = stage === "question" ? question() : null;
  if (current) delete current.answer;
  return {
    mode: "sample", lesson, stage, question: current, feedback, attempts,
    remediation: stage === "remediation" ? { ...concepts[focus], example: examples[focus] } : null,
    suspectedGapId: concepts.find(c => c.status === "suspected_gap")?.id ?? null,
    progress: { answered: attempts.length, mastered: concepts.filter(c => c.status === "mastered").length, total: 3 },
  };
}
