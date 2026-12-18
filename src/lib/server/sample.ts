import "server-only";
import { bankSchema, type Item } from "./bank.ts";

function item(prompt: string, options: string[], answer: number, explanation: string): Item {
  return { prompt, options, answer, explanation };
}

export const sample = bankSchema.parse({
  title: "Solving linear equations",
  subject: "Algebra",
  summary: "Use arithmetic, distribution and inverse operations to isolate an unknown.",
  targetConceptId: "solving",
  edges: [
    { from: "arithmetic", to: "distribution" },
    { from: "arithmetic", to: "inverse" },
    { from: "distribution", to: "solving" },
    { from: "inverse", to: "solving" },
  ],
  concepts: [
    {
      id: "arithmetic", label: "Arithmetic", description: "Multiply and divide whole numbers.",
      questions: [
        item("Calculate 6 × 4.", ["10", "20", "24", "28"], 2, "Six groups of four make 24."),
        item("Calculate 35 ÷ 5.", ["7", "6", "8", "30"], 0, "5 × 7 = 35, so there are seven groups."),
        item("Calculate 8 × 3.", ["11", "18", "21", "24"], 3, "8 + 8 + 8 = 24."),
        item("Calculate 54 ÷ 6.", ["8", "9", "10", "48"], 1, "6 × 9 = 54."),
      ],
      remediation: {
        title: "Count equal groups", explanation: "Multiplication counts equal groups. Division finds the number of groups or the size of each.",
        workedExample: "4 × 7 = 28 because 7 + 7 + 7 + 7 = 28. So 28 ÷ 4 = 7.",
        takeaway: "Check a quotient by multiplying it by the divisor.",
      },
    },
    {
      id: "distribution", label: "Distribution", description: "Rewrite a product that contains a sum.",
      questions: [
        item("Expand 3(x + 2).", ["3x + 2", "3x + 6", "x + 6", "6x"], 1, "Multiply each term by 3. That gives 3x + 3 × 2 = 3x + 6."),
        item("Expand 4(x + 3).", ["4x + 3", "x + 12", "4x + 12", "7x"], 2, "4 × x = 4x and 4 × 3 = 12, giving 4x + 12."),
        item("Expand 5(x + 2).", ["5x + 10", "5x + 2", "x + 10", "10x"], 0, "Multiplying both terms by 5 gives 5x + 10."),
        item("Expand 2(x + 7).", ["2x + 7", "x + 14", "9x", "2x + 14"], 3, "Double x and double 7 to get 2x + 14."),
        item("Expand 6(x + 3).", ["6x + 3", "6x + 18", "x + 18", "9x"], 1, "Six copies of x + 3 give 6x + 18."),
      ],
      remediation: {
        title: "Multiply every term", explanation: "The factor outside the parentheses multiplies each term inside. Apply it to the variable and to the constant.",
        workedExample: "2(x + 5) = 2 × x + 2 × 5 = 2x + 10",
        takeaway: "Check that every term received the outside factor.",
      },
    },
    {
      id: "inverse", label: "Inverse operations", description: "Undo operations while keeping an equation balanced.",
      questions: [
        item("Solve x + 6 = 14.", ["x = 20", "x = 6", "x = 8", "x = 14"], 2, "Subtract 6 from both sides. 14 − 6 = 8."),
        item("Solve 5x = 35.", ["x = 7", "x = 30", "x = 40", "x = 5"], 0, "Divide both sides by 5 to get x = 7."),
        item("Solve x − 3 = 9.", ["x = 6", "x = 3", "x = 27", "x = 12"], 3, "Add 3 to both sides. 9 + 3 = 12."),
        item("Solve 4x = 24.", ["x = 20", "x = 6", "x = 28", "x = 4"], 1, "Divide both sides by 4. 24 ÷ 4 = 6."),
      ],
      remediation: {
        title: "Keep both sides balanced", explanation: "Undo addition with subtraction and multiplication with division. Do the same thing to each side.",
        workedExample: "For x + 4 = 13, subtract 4 from each side to get x = 9.",
        takeaway: "Substitute your result to check the equality.",
      },
    },
    {
      id: "solving", label: "Solving equations", description: "Combine several operations to find the value of x.",
      questions: [
        item("Solve 3(x + 2) = 18.", ["x = 16", "x = 6", "x = 4", "x = 8"], 2, "Divide both sides by 3 to get x + 2 = 6. Subtract 2 to get x = 4."),
        item("Solve 2(x + 5) = 18.", ["x = 9", "x = 4", "x = 13", "x = 14"], 1, "Divide by 2 to get x + 5 = 9. Subtract 5 to get x = 4."),
        item("Solve 4(x + 1) = 28.", ["x = 6", "x = 7", "x = 8", "x = 27"], 0, "Divide by 4 to get x + 1 = 7. Subtract 1 to get x = 6."),
        item("Solve 5(x + 3) = 25.", ["x = 5", "x = 22", "x = 8", "x = 2"], 3, "Divide by 5 and subtract 3. This gives x = 2."),
        item("Solve 3(x + 4) = 33.", ["x = 11", "x = 7", "x = 29", "x = 15"], 1, "Divide by 3 and subtract 4 to get x = 7."),
      ],
      remediation: {
        title: "Undo one layer at a time", explanation: "First divide both sides by the factor outside the parentheses. Then undo the addition inside.",
        workedExample: "For 2(x + 4) = 14, divide by 2 to get x + 4 = 7. Subtract 4 to get x = 3.",
        takeaway: "Check by putting your value for x back into the original equation.",
      },
    },
  ],
});
