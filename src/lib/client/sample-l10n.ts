/**
 * Display translations for the built-in algebra sample (server: src/lib/server/sample.ts).
 *
 * The server sends the sample in English. On the device, every sentence it sends is looked
 * up by its exact English text; a sentence that is not in the table (the server changed it,
 * or the lesson was generated live) is shown unchanged. Ids, option ids, answers and states
 * are never touched, and the stored session stays in the server's words.
 */
import type { Locale } from './i18n';
import type { HistoryLesson } from './history';
import type { PendingFeedback } from './storage';
import type { Attempt, Question, Session } from './types';

type Pair = [fr: string, ar: string];

const PHRASES: Record<string, Pair> = {
  // Lesson
  'Solving linear equations': ['Résoudre des équations du premier degré', 'حل المعادلات الخطية'],
  Algebra: ['Algèbre', 'الجبر'],
  'Use arithmetic, distribution and inverse operations to isolate an unknown.': [
    'Utilisez le calcul, la distributivité et les opérations inverses pour isoler une inconnue.',
    'استخدم الحساب والتوزيع والعمليات العكسية لعزل المجهول.',
  ],
  // Concepts
  Arithmetic: ['Calcul', 'الحساب'],
  'Multiply and divide whole numbers.': ['Multiplier et diviser des nombres entiers.', 'ضرب الأعداد الصحيحة وقسمتها.'],
  Distribution: ['Distributivité', 'خاصية التوزيع'],
  'Rewrite a product that contains a sum.': ['Développer un produit qui contient une somme.', 'إعادة كتابة ضرب يحتوي على مجموع.'],
  'Inverse operations': ['Opérations inverses', 'العمليات العكسية'],
  'Undo operations while keeping an equation balanced.': [
    'Annuler des opérations en gardant l’équation équilibrée.',
    'إلغاء العمليات مع الحفاظ على توازن المعادلة.',
  ],
  'Solving equations': ['Résoudre des équations', 'حل المعادلات'],
  'Combine several operations to find the value of x.': [
    'Combiner plusieurs opérations pour trouver la valeur de x.',
    'دمج عدة عمليات لإيجاد قيمة x.',
  ],
  // Explanations
  'Six groups of four make 24.': ['Six groupes de quatre font 24.', 'ست مجموعات من أربعة تساوي 24.'],
  '5 × 7 = 35, so there are seven groups.': ['5 × 7 = 35, il y a donc sept groupes.', '5 × 7 = 35، إذن هناك سبع مجموعات.'],
  'Multiply each term by 3. That gives 3x + 3 × 2 = 3x + 6.': [
    'Multipliez chaque terme par 3 : 3x + 3 × 2 = 3x + 6.',
    'اضرب كل حد في 3، فتحصل على 3x + 3 × 2 = 3x + 6.',
  ],
  '4 × x = 4x and 4 × 3 = 12, giving 4x + 12.': [
    '4 × x = 4x et 4 × 3 = 12, ce qui donne 4x + 12.',
    '4 × x = 4x و 4 × 3 = 12، فيكون الناتج 4x + 12.',
  ],
  'Multiplying both terms by 5 gives 5x + 10.': [
    'En multipliant les deux termes par 5, on obtient 5x + 10.',
    'بضرب الحدّين في 5 نحصل على 5x + 10.',
  ],
  'Double x and double 7 to get 2x + 14.': ['Doublez x et doublez 7 pour obtenir 2x + 14.', 'ضاعف x وضاعف 7 لتحصل على 2x + 14.'],
  'Six copies of x + 3 give 6x + 18.': ['Six fois x + 3 donnent 6x + 18.', 'ست نسخ من x + 3 تعطي 6x + 18.'],
  'Subtract 6 from both sides. 14 − 6 = 8.': ['Soustrayez 6 des deux côtés. 14 − 6 = 8.', 'اطرح 6 من الطرفين. 14 − 6 = 8.'],
  'Divide both sides by 5 to get x = 7.': ['Divisez les deux côtés par 5 : x = 7.', 'اقسم الطرفين على 5 لتحصل على x = 7.'],
  'Add 3 to both sides. 9 + 3 = 12.': ['Ajoutez 3 des deux côtés. 9 + 3 = 12.', 'أضف 3 إلى الطرفين. 9 + 3 = 12.'],
  'Divide both sides by 4. 24 ÷ 4 = 6.': ['Divisez les deux côtés par 4. 24 ÷ 4 = 6.', 'اقسم الطرفين على 4. 24 ÷ 4 = 6.'],
  'Divide both sides by 3 to get x + 2 = 6. Subtract 2 to get x = 4.': [
    'Divisez les deux côtés par 3 : x + 2 = 6. Soustrayez 2 : x = 4.',
    'اقسم الطرفين على 3 لتحصل على x + 2 = 6، ثم اطرح 2 لتحصل على x = 4.',
  ],
  'Divide by 2 to get x + 5 = 9. Subtract 5 to get x = 4.': [
    'Divisez par 2 : x + 5 = 9. Soustrayez 5 : x = 4.',
    'اقسم على 2 لتحصل على x + 5 = 9، ثم اطرح 5 لتحصل على x = 4.',
  ],
  'Divide by 4 to get x + 1 = 7. Subtract 1 to get x = 6.': [
    'Divisez par 4 : x + 1 = 7. Soustrayez 1 : x = 6.',
    'اقسم على 4 لتحصل على x + 1 = 7، ثم اطرح 1 لتحصل على x = 6.',
  ],
  'Divide by 5 and subtract 3. This gives x = 2.': ['Divisez par 5 puis soustrayez 3 : x = 2.', 'اقسم على 5 ثم اطرح 3، فتحصل على x = 2.'],
  'Divide by 3 and subtract 4 to get x = 7.': ['Divisez par 3 puis soustrayez 4 : x = 7.', 'اقسم على 3 ثم اطرح 4 لتحصل على x = 7.'],
  // Mini-lessons
  'Count equal groups': ['Compter des groupes égaux', 'عُدّ المجموعات المتساوية'],
  'Multiplication counts equal groups. Division finds the number of groups or the size of each.': [
    'La multiplication compte des groupes égaux. La division trouve le nombre de groupes ou la taille de chacun.',
    'الضرب يعدّ مجموعات متساوية، والقسمة تجد عدد المجموعات أو حجم كل منها.',
  ],
  '4 × 7 = 28 because 7 + 7 + 7 + 7 = 28. So 28 ÷ 4 = 7.': [
    '4 × 7 = 28 car 7 + 7 + 7 + 7 = 28. Donc 28 ÷ 4 = 7.',
    '4 × 7 = 28 لأن 7 + 7 + 7 + 7 = 28. إذن 28 ÷ 4 = 7.',
  ],
  'Check a quotient by multiplying it by the divisor.': [
    'Vérifiez un quotient en le multipliant par le diviseur.',
    'تحقّق من ناتج القسمة بضربه في المقسوم عليه.',
  ],
  'Multiply every term': ['Multiplier chaque terme', 'اضرب كل حد'],
  'The factor outside the parentheses multiplies each term inside. Apply it to the variable and to the constant.': [
    'Le facteur devant les parenthèses multiplie chaque terme à l’intérieur : la variable et la constante.',
    'العامل خارج القوسين يضرب كل حد داخلهما: المتغير والعدد الثابت.',
  ],
  'Check that every term received the outside factor.': [
    'Vérifiez que chaque terme a reçu le facteur extérieur.',
    'تأكّد أن كل حد ضُرب في العامل الخارجي.',
  ],
  'Keep both sides balanced': ['Garder les deux côtés en équilibre', 'حافظ على توازن الطرفين'],
  'Undo addition with subtraction and multiplication with division. Do the same thing to each side.': [
    'Annulez une addition par une soustraction et une multiplication par une division. Faites la même chose de chaque côté.',
    'ألغِ الجمع بالطرح والضرب بالقسمة، وطبّق العملية نفسها على الطرفين.',
  ],
  'For x + 4 = 13, subtract 4 from each side to get x = 9.': [
    'Pour x + 4 = 13, soustrayez 4 de chaque côté : x = 9.',
    'في x + 4 = 13، اطرح 4 من كل طرف لتحصل على x = 9.',
  ],
  'Substitute your result to check the equality.': [
    'Remplacez x par votre résultat pour vérifier l’égalité.',
    'عوّض بالناتج للتحقق من المساواة.',
  ],
  'Undo one layer at a time': ['Défaire une couche à la fois', 'فكّ طبقة واحدة في كل مرة'],
  'First divide both sides by the factor outside the parentheses. Then undo the addition inside.': [
    'Divisez d’abord les deux côtés par le facteur devant les parenthèses. Puis annulez l’addition à l’intérieur.',
    'اقسم الطرفين أولًا على العامل خارج القوسين، ثم ألغِ الجمع داخلهما.',
  ],
  'For 2(x + 4) = 14, divide by 2 to get x + 4 = 7. Subtract 4 to get x = 3.': [
    'Pour 2(x + 4) = 14, divisez par 2 : x + 4 = 7. Soustrayez 4 : x = 3.',
    'في 2(x + 4) = 14، اقسم على 2 لتحصل على x + 4 = 7، ثم اطرح 4 لتحصل على x = 3.',
  ],
  'Check by putting your value for x back into the original equation.': [
    'Vérifiez en remplaçant x par votre valeur dans l’équation de départ.',
    'تحقّق بتعويض قيمة x في المعادلة الأصلية.',
  ],
};

/** Question prompts are a verb and a bare expression: "Expand 3(x + 2)." */
const VERBS: Record<string, Pair> = {
  Calculate: ['Calculez', 'احسب'],
  Expand: ['Développez', 'انشر'],
  Solve: ['Résolvez', 'حلّ'],
};
const SAMPLE_IDS = ['arithmetic', 'distribution', 'inverse', 'solving'];

function phrase(text: string, locale: Locale): string {
  if (locale === 'en') return text;
  const pair = PHRASES[text];
  if (pair) return pair[locale === 'fr' ? 0 : 1];
  const m = /^(Calculate|Expand|Solve) (.+)$/.exec(text);
  if (m) return `${VERBS[m[1]][locale === 'fr' ? 0 : 1]} ${m[2]}`;
  return text;
}

export function isBuiltInSample(session: Pick<Session, 'mode' | 'lesson'>): boolean {
  return (
    session.mode === 'sample' &&
    session.lesson.concepts.length === SAMPLE_IDS.length &&
    session.lesson.concepts.every((c) => SAMPLE_IDS.includes(c.id))
  );
}

/** "Incorrect on Distribution (probe) — Expand 3(x + 2)." → the question, in the learner's language. */
function evidence(a: Attempt, locale: Locale): string {
  const m = /^(?:Correct|Incorrect) on .+? \((?:diagnostic|probe|retest)\) — (.+)$/.exec(a.evidence);
  return m ? phrase(m[1], locale) : a.evidence;
}

function question(q: Question, locale: Locale): Question {
  return { ...q, prompt: phrase(q.prompt, locale), options: q.options.map((o) => ({ ...o, text: phrase(o.text, locale) })) };
}

/** The session as the learner reads it; returns the same object when nothing needs translating. */
export function localizeSession<S extends Session | null>(session: S, locale: Locale): S {
  if (!session || locale === 'en' || !isBuiltInSample(session)) return session;
  const s = session as Session;
  return {
    ...s,
    lesson: {
      ...s.lesson,
      title: phrase(s.lesson.title, locale),
      subject: phrase(s.lesson.subject, locale),
      summary: phrase(s.lesson.summary, locale),
      concepts: s.lesson.concepts.map((c) => ({ ...c, label: phrase(c.label, locale), description: phrase(c.description, locale) })),
    },
    question: s.question ? question(s.question, locale) : null,
    feedback: s.feedback ? { ...s.feedback, explanation: phrase(s.feedback.explanation, locale), evidence: '' } : null,
    remediation: s.remediation
      ? {
          ...s.remediation,
          title: phrase(s.remediation.title, locale),
          explanation: phrase(s.remediation.explanation, locale),
          workedExample: phrase(s.remediation.workedExample, locale),
          takeaway: phrase(s.remediation.takeaway, locale),
        }
      : null,
    attempts: s.attempts.map((a) => ({ ...a, evidence: evidence(a, locale) })),
  } as S;
}

export function localizePending(
  pending: PendingFeedback | null,
  session: Session | null,
  locale: Locale,
): PendingFeedback | null {
  if (!pending || !session || locale === 'en' || !isBuiltInSample(session)) return pending;
  return {
    ...pending,
    question: question(pending.question, locale),
    feedback: {
      ...pending.feedback,
      explanation: phrase(pending.feedback.explanation, locale),
      evidence: phrase(pending.feedback.evidence.replace(/^(?:Correct|Incorrect) on .+? \((?:diagnostic|probe|retest)\) — /, ''), locale),
    },
  };
}

/** A saved lesson from history, translated the same way. */
export function localizeHistory(h: HistoryLesson, locale: Locale): HistoryLesson {
  if (locale === 'en' || !isBuiltInSample(h)) return h;
  const s = localizeSession(
    { mode: h.mode, sessionToken: '', lesson: h.lesson, stage: h.stage, question: null, feedback: null, remediation: null, attempts: h.attempts, focusConceptId: null, suspectedGapId: h.suspectedGapId, progress: h.progress },
    locale,
  );
  return { ...h, lesson: s.lesson, attempts: s.attempts };
}
