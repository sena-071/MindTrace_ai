'use client';

/**
 * Interface translations for English, French and Arabic.
 *
 * Only the interface is translated. Lesson content (concept names, questions,
 * explanations) comes from the server as it is sent, and is rendered with
 * dir="auto" so it reads correctly inside a right-to-left page.
 *
 * The chosen language is a separate preference in localStorage. Switching it
 * re-renders the interface and never touches lesson progress.
 */

import { useEffect, useSyncExternalStore } from 'react';
import type { ConceptStatus, Mode, Question } from './types';

export type Locale = 'en' | 'fr' | 'ar';
export type Phase = 'diagnose' | 'relearn' | 'trace';

export const LOCALES: { code: Locale; name: string; short: string }[] = [
  { code: 'en', name: 'English', short: 'EN' },
  { code: 'fr', name: 'Français', short: 'FR' },
  { code: 'ar', name: 'العربية', short: 'ع' },
];

const STORAGE_KEY = 'mindtrace.lang.v1';

/** Bidi isolation for names inserted into a sentence (English names inside Arabic text). */
const iso = (s: string) => `⁨${s}⁩`;

const listOf = (locale: Locale, items: string[]) =>
  new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);

export function formatNumber(locale: Locale, n: number) {
  // Latin digits everywhere, so interface numbers match the maths in the lessons.
  return n.toLocaleString(locale === 'ar' ? 'ar-u-nu-latn' : locale);
}

function arPlural(n: number, forms: { one: string; two: string; few: string; many: string; other: string }) {
  const rule = new Intl.PluralRules('ar').select(n);
  if (rule === 'one') return forms.one;
  if (rule === 'two') return forms.two;
  if (rule === 'few') return forms.few;
  if (rule === 'many') return forms.many;
  return forms.other;
}

const en = {
  dir: 'ltr' as 'ltr' | 'rtl',
  meta: { title: 'MindTrace AI: find the gap, master the concept' },
  common: {
    skip: 'Skip to content',
    home: 'MindTrace AI home',
    language: 'Language',
    tryAgain: 'Try again',
    dismiss: 'Dismiss',
    cancel: 'Cancel',
    correct: 'Correct',
    notCorrect: 'Not correct',
    unknownError: 'Something went wrong. Try again.',
  },
  status: {
    unassessed: 'Not checked yet',
    learning: 'Learning',
    suspected_gap: 'Suspected gap',
    mastered: 'Mastered',
  } as Record<ConceptStatus, string>,
  statusHint: {
    unassessed: 'No answers about this concept yet.',
    learning: 'Some evidence so far, not yet settled.',
    suspected_gap: 'Answers point to this concept as the likely source of difficulty.',
    mastered: 'Answered correctly enough times in this session.',
  } as Record<ConceptStatus, string>,
  kind: {
    diagnostic: 'Diagnostic question',
    probe: 'Prerequisite check',
    retest: 'Retest',
  } as Record<Question['kind'], string>,
  kindInSentence: {
    diagnostic: 'the diagnostic question',
    probe: 'the prerequisite check',
    retest: 'the retest',
  } as Record<Question['kind'], string>,
  mode: {
    sample: 'Sample demo · prebuilt lesson',
    live: 'Groq-generated lesson',
  } as Record<Mode, string>,
  phase: { diagnose: 'Diagnose', relearn: 'Relearn', trace: 'Learning trace' } as Record<Phase, string>,
  phaseNow: { diagnose: 'diagnosing', relearn: 'relearning', trace: 'learning trace ready' } as Record<Phase, string>,
  tells: (label: string, status: ConceptStatus) =>
    `${label} is now marked as ${
      { unassessed: 'not checked yet', learning: 'learning', suspected_gap: 'a suspected gap', mastered: 'mastered' }[status]
    } on your map.`,

  landing: {
    how: 'How it works',
    trySample: 'Try sample',
    resumeTitle: 'Pick up where you left off.',
    resumeBody: (title: string, phase: string) => `${title}, ${phase}.`,
    resume: 'Resume',
    openReport: 'Open report',
    discard: 'Discard',
    title: 'Find the gap. Master the concept.',
    lede: 'A wrong answer often starts in an earlier idea. MindTrace maps how a lesson’s concepts depend on each other, checks the prerequisite your mistake points to, and teaches just that piece.',
    ctaDemo: 'Try the algebra demo',
    ctaAnalyze: 'Analyze my lesson',
    starting: 'Starting the demo',
    note: 'No account needed. The algebra demo is a prepared sample; Analyze my lesson uses live AI.',
    windowTitle: 'Solving linear equations',
    windowSubject: 'Algebra',
    windowKicker: 'Checking the prerequisite: Distribution',
    previewTag: 'Example map',
    previewCaption:
      'Sample lesson: an illustrative trace, not your results. Your own map starts unchecked and changes only with your answers.',
    previewConcepts: {
      arithmetic: 'Arithmetic',
      distribution: 'Distribution',
      inverse: 'Inverse operations',
      solving: 'Solving equations',
    } as Record<string, string>,
    howTitle: 'How it works',
    steps: [
      { title: 'Trace', body: 'A missed goal question is traced back through the lesson’s prerequisites to the idea most likely behind it.' },
      { title: 'Learn', body: 'Once a check confirms the gap, a short lesson teaches that one idea with a worked example.' },
      { title: 'Verify', body: 'Two new questions in a row must be right before a concept counts as mastered. Then you return to the goal.' },
    ],
    story: {
      steps: ['Goal question missed', 'Trace back to a prerequisite', 'Gap confirmed: mini-lesson', 'Two new retests: mastered', 'Back to the goal'],
      replay: 'Replay the trace',
    },
    statesTitle: 'Reading your map',
    privacy:
      'No account. An anonymous cookie links your lessons to this browser. When saved history is turned on for this site, the concept map and your answers are stored on the MindTrace server so you can reopen them. Pasted text and access codes are never stored; pasted text is sent to Groq only to build the map.',
    footer: 'Built for Ryze Hacks 2026, AI in Education track.',
  },

  live: {
    checking: 'Checking whether live analysis is available…',
    title: 'Analyze my lesson',
    close: 'Close and show the example map',
    statusError: 'Couldn’t check live analysis on the server.',
    notSetUp: 'Live analysis isn’t set up on this server right now.',
    sampleRuns: 'The algebra sample runs the full map, diagnosis and mini-lesson on a prebuilt lesson.',
    textLabel: 'Lesson text',
    example: 'Use an example passage',
    placeholder: 'Paste notes, a textbook section or a worked solution you are studying.',
    tooShort: (n: number) => `Paste at least ${n} characters of lesson text.`,
    tooLong: (n: string) => `Shorten the text to ${n} characters or fewer.`,
    codeLabel: 'Access code',
    codeHelp: 'Live analysis on this demo needs the code from the organizers. It is sent once and not stored.',
    privacy:
      'Your text is sent to Groq to build the concept map. Don’t paste personal or sensitive information. The text isn’t saved on this device.',
    demoInstead: 'Try the algebra demo instead',
    submit: 'Analyze lesson',
    busy: 'Building your concept map…',
    reading: 'Groq is reading the text. This usually takes a few seconds.',
    offline: 'Analyzing a lesson needs an internet connection. Your saved lesson and offline practice still work.',
    examplePassage: `Adding fractions with unlike denominators

To add 1/3 + 1/4, the pieces have to be the same size first. Find a common denominator: a number that both 3 and 4 divide into, such as 12.

Rewrite each fraction as an equivalent fraction. 1/3 = 4/12 because the top and bottom were both multiplied by 4. 1/4 = 3/12 because both were multiplied by 3. Equivalent fractions name the same amount.

Now the pieces match, so add the numerators: 4/12 + 3/12 = 7/12. The denominator stays 12, because the size of each piece has not changed.

A common mistake is adding straight across, as in 1/3 + 1/4 = 2/7. It usually means the idea that the denominator describes the size of the pieces is not yet secure.`,
  },

  ws: {
    liveLang: 'Generated lessons stay in the language they were written in. Only the built-in demo is translated.',
    saved: 'Saved on this device',
    notSaved: 'Not saved: browser storage is unavailable',
    newLesson: 'New lesson',
    stages: 'Lesson stages',
    answered: 'Answered',
    mastered: 'Mastered',
    of: (total: string) => `of ${total}`,
    map: 'Map',
    report: 'Report',
    currentStep: 'Current step',
    sessionLost: 'This session is no longer available on the server.',
    sessionLostBody:
      'Server sessions are temporary. Your saved progress on this device can’t be continued, but you can start again in one click.',
    startNew: 'Start a new lesson',
    retrying: 'Retrying',
    kept: 'Your answers so far are kept.',
    nothing: 'Nothing to answer right now.',
    nothingBody: 'The server returned no question for this step. Start a new lesson to continue.',
    learningMap: 'Learning map',
    finalMap: 'Final map',
    liveCaveat:
      'Groq generated this map and its questions from your text. Generated content can contain mistakes, so check anything surprising against your course material.',
    leaveTitle: 'Leave this lesson?',
    leaveBody: 'Your progress in this lesson will be cleared from this device.',
    keepGoing: 'Keep going',
  },

  q: {
    mapChange: (label: string, status: string) => `On the map: ${label} is now ${status}.`,
    number: (n: number) => `Question ${n}`,
    choose: 'Choose one answer',
    yourAnswerCorrect: 'Your answer, correct',
    correctAnswer: 'Correct answer',
    yourAnswer: 'Your answer',
    submit: 'Submit answer',
    checking: 'Checking your answer',
    chooseHint: 'Choose an answer to submit.',
    right: 'That’s right',
    notQuite: 'Not quite',
    tellsLabel: 'What this tells us',
    noteGap: (label: string) => `Your answers point to ${label} as the place to strengthen. A short lesson comes next.`,
    noteLesson: 'A short lesson comes next.',
    noteLast: 'That was the last question in this session.',
    noteProbe: 'Let’s check a prerequisite before deciding where the difficulty is.',
    noteProbeNext: (label: string) => `Next, a check on ${label}.`,
    noteOneMore: (label: string) => `One more question on ${label} to confirm it holds.`,
    noteBackTo: (label: string) => `Next, back to ${label}.`,
    actOpenLesson: 'Open the mini-lesson',
    actReport: 'See your learning trace',
    actProbe: 'Check the prerequisite',
    actNext: 'Next question',
    actContinue: 'Continue',
    queuedTitle: 'Answer saved on this device',
    queuedBody: 'You’re offline. It will be checked automatically as soon as the connection returns.',
    syncing: 'Back online. Checking your saved answer…',
  },

  lesson: {
    distribute: 'The outside factor multiplies both terms inside the parentheses',
    tag: 'Mini-lesson',
    title: (label: string) => `Let’s strengthen ${label}`,
    why: 'Why this lesson',
    notCorrect: 'Not correct: ',
    worked: 'Worked example',
    keep: 'Keep this in mind',
    try: 'Try a new question',
    loading: 'Loading a new question',
    hint: (label: string) => `A fresh question on ${label}. Your answer updates the map.`,
    offlineHint: 'A new question needs a connection. It will load as soon as you’re back online.',
  },

  map: {
    fullscreen: 'Full screen',
    exitFullscreen: 'Exit full screen',
    aria: 'Concept map. Arrows point from a prerequisite to the concept that builds on it.',
    nodeAria: (label: string, status: string, focused: boolean, goal: boolean) =>
      `${label}: ${status}${focused ? ', being checked now' : ''}${goal ? ', lesson goal' : ''}. Press Enter for details.`,
    checkingNow: 'Checking now',
    goal: 'Goal',
    key: 'Map key',
    direction: 'Arrows run from a prerequisite to the idea that builds on it.',
    detailsEmpty: 'Select a concept on the map to see what it covers and the evidence so far.',
    detailsChecking: 'This is the concept being checked now.',
    buildsOn: 'Builds on',
    neededFor: 'Needed for',
    evidence: 'Evidence from this session',
    noAnswers: 'No answers about this concept yet.',
    list: 'Concepts as a list',
    listBuildsOn: (names: string[]) => `Builds on ${names.join(', ')}.`,
    listStart: 'Starting point.',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Fit the map',
  },

  report: {
    concept: 'Concept',
    beforeAfter: 'Before and after',
    before: 'At the start',
    after: 'Now',
    transferTitle: 'Back to the goal',
    transferMastered: (label: string) => `${label} is confirmed by two correct answers in a row. The work on the gap carried over to the goal.`,
    transferLearning: (label: string) => `${label} is still in progress: goal questions were answered correctly, but not two in a row yet. Transfer to the goal is not confirmed.`,
    transferMissed: (label: string) => `${label} has no correct answer yet. Transfer to the goal is not confirmed.`,
    transferNone: (label: string) => `${label} was not checked again in this session.`,
    lessonMarker: (label: string) => `Mini-lesson: ${label}`,
    timeline: 'Evidence timeline',
    title: 'Your learning trace',
    summary: (answered: number, mastered: number, total: number) =>
      `You answered ${answered} ${answered === 1 ? 'question' : 'questions'}. ${mastered} of ${total} concepts are marked mastered for this session.`,
    ofMastered: (total: number) => `of ${total} mastered`,
    next: 'Next step',
    recGaps: (gaps: string, target: string) =>
      `Practice ${gaps} a little more, then return to ${target}. The evidence still points there.`,
    recLearning: (list: string) =>
      `Keep practicing ${list}. You have some correct answers there, but not enough yet to call it mastered.`,
    recUnassessed: (list: string, n: number) =>
      `No suspected gap was detected in this session. ${list} ${n === 1 ? 'was' : 'were'} not checked, so a new session can cover ${n === 1 ? 'it' : 'them'}.`,
    recNone: 'No suspected gap was detected in this session. Try a harder problem on the same topic to keep it fresh.',
    mainGoal: 'the main goal',
    changed: 'What changed',
    changeText: (kind: string, n: number) =>
      `First incorrect on ${kind}, then answered correctly ${n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`} after that.`,
    byState: 'Concepts by state',
    gMastered: 'Mastered in this session',
    gPractice: 'Needs practice',
    gUnassessed: 'Still unassessed',
    trace: 'Every answer, in order',
    traceNone: 'No answers were recorded in this session.',
    practiceAgain: 'Practice again',
    starting: 'Starting',
    analyzeNew: 'Analyze a new lesson',
    print: 'Print',
  },

  errors: {
    TIMEOUT: 'The server took too long to respond. Try again in a moment.',
    NETWORK_ERROR: 'Couldn’t reach the MindTrace server. Check your connection and try again.',
    BAD_RESPONSE: 'The server sent an unreadable response.',
    LIVE_NOT_CONFIGURED: 'Live analysis isn’t set up on this server right now.',
    ACCESS_CODE_REQUIRED: 'Enter the access code from the organizers to analyze your own lesson.',
    INVALID_INPUT: 'The server couldn’t use that request. Check the text and try again.',
    INVALID_SESSION: 'This session is no longer available on the server.',
    INVALID_STAGE: 'That step has already moved on. Continue from the current question.',
    RATE_LIMITED: 'Too many requests in a short time. Wait a minute, then try again.',
    AI_UNAVAILABLE: 'Groq couldn’t build a lesson right now. Try again, or try the algebra demo.',
    SERVER: 'The server had a problem. Try again in a moment.',
  } as Record<string, string>,

  net: {
    offline: 'Offline',
    online: 'Online',
    offlineTitle: 'You’re offline',
    backOnline: 'Back online',
    worksOffline: 'Works offline',
    needsInternet: 'Needs internet',
    worksList: ['Your saved lesson, map and learning report', 'Offline practice', 'Switching language'],
    needsList: ['Starting the algebra demo', 'Checking answers in a lesson', 'Analyzing your own lesson with Groq'],
    whatWorks: 'What works offline',
    demoNeedsNet: 'Starting the demo needs an internet connection.',
    install: 'Install app',
  },

  nav: {
    label: 'Sections',
    overview: 'Overview',
    learning: 'My Learning',
    map: 'Knowledge Map',
    diagnostic: 'AI Diagnostic',
    practice: 'Practice',
    progress: 'My Progress',
    settings: 'Settings',
    menu: 'Open menu',
    close: 'Close menu',
    site: 'MindTrace AI home page',
    openApp: 'Open the app',
    currentLesson: 'Current lesson',
    noLesson: 'No lesson in progress',
  },

  app: {
    overviewLede: 'Where you are, what to strengthen next and what works offline.',
    continueTitle: 'Continue learning',
    startTitle: 'Start a diagnostic',
    startBody: 'Answer a few questions. MindTrace traces a mistake back to the prerequisite behind it.',
    startDemo: 'Start the algebra diagnostic',
    analyzeOwn: 'Analyze my own lesson',
    needsNet: 'Needs internet',
    resumeLesson: 'Resume lesson',
    openReport: 'Open report',
    openMap: 'Open the knowledge map',
    statMastered: 'Concepts mastered',
    statAnswered: 'Answers in this lesson',
    statPractice: 'Practice answers',
    statHistory: 'Saved lessons',
    focusNow: 'Focus now',
    focusNone: 'No suspected gap so far.',
    practiceCardBody: 'A prebuilt algebra lesson that runs on this device, with or without a connection.',
    practiceStart: 'Start practice',
    practiceContinue: 'Continue practice',
    recent: 'Recent lessons',
    recentEmpty: 'Lessons you work on appear here.',
    seeAll: 'See all lessons',
    learningLede: 'Your current lesson, lessons saved for this browser and practice on this device.',
    inProgress: 'On this device',
    history: 'Saved history',
    historyOffline: 'Showing the copy saved on this device. It refreshes when you’re back online.',
    historyUnavailable: 'Saved history isn’t available right now. Lessons on this device still work.',
    historyEmpty: 'No saved lessons yet. Lessons you work on while online are kept for this browser.',
    loading: 'Loading…',
    view: 'Show map',
    hide: 'Hide map',
    updated: (d: string) => `Updated ${d}`,
    answers: (n: number) => `${n} ${n === 1 ? 'answer' : 'answers'}`,
    masteredOf: (m: number, total: number) => `${m} of ${total} mastered`,
    stage: { question: 'In progress', remediation: 'Mini-lesson', complete: 'Complete' } as Record<string, string>,
    modeShort: { sample: 'Demo', live: 'Groq lesson', practice: 'Practice' } as Record<string, string>,
    mapLede: 'How the concepts connect and what your answers show about each one.',
    mapSource: 'Map to show',
    mapEmptyTitle: 'No map yet',
    mapEmptyBody: 'Start a diagnostic or a practice run to build your map.',
    diagLede: 'A wrong answer leads to a prerequisite check, then a short lesson on the gap.',
    demoCardTitle: 'Algebra demo',
    demoCardBody: 'A prebuilt lesson on solving linear equations. The diagnosis runs on the server.',
    ownCardTitle: 'Your own lesson',
    ownCardBody: 'Paste notes or a textbook section. Groq builds the concept map and the questions.',
    offlineCardBody: 'You’re offline. The diagnostic needs the server, and practice works on this device.',
    progressLede: 'Mastery in your current lesson, practice results and saved history.',
    currentMastery: 'Current lesson',
    practiceResults: 'Practice runs',
    practiceEmpty: 'No practice runs yet.',
    synced: 'Synced',
    waitingSync: 'Saved on this device, not synced yet',
    syncNow: 'Sync now',
    syncing: 'Syncing',
    fullReport: 'Open the full report',
    languageBody: 'The interface switches at once. Your progress stays where it is.',
    appTitle: 'App and offline use',
    offlineReady: 'Ready to open without a connection.',
    offlineNotReady: 'The offline copy isn’t ready yet. Open the app once while online.',
    installBody: 'Install MindTrace AI to open it from your home screen or desktop.',
    dataTitle: 'Data on this device',
    dataBody:
      'Your current lesson, practice runs and a copy of your saved history stay in this browser. Pasted lesson text and access codes are never stored.',
    dataClear: 'Clear data on this device',
    dataClearTitle: 'Clear data on this device?',
    dataClearBody:
      'This removes your current lesson, practice runs that haven’t synced and the saved copy of your history from this browser.',
    dataCleared: 'Data on this device was cleared.',
    privacyTitle: 'Privacy',
  },

  journey: {
    title: 'Milestones',
    lede: 'Earned from your answers, never from time spent.',
    earned: (n: number, total: number) => `${n} of ${total} earned`,
    locked: 'Not yet',
    earnedLabel: 'Earned',
    next: 'Next milestone',
    allDone: 'Every milestone earned',
    toast: 'Milestone earned',
    streakLabel: 'Day streak',
    streak: (n: number) => `${n} ${n === 1 ? 'day' : 'days'} in a row`,
    streakHint: 'Days in a row with at least one answer on this device.',
    mastered: (label: string) => `Mastered: ${label}`,
    ring: 'Mastery',
    items: {
      firstAnswer: { title: 'First evidence', body: 'You answered your first question.' },
      gapFound: { title: 'Gap located', body: 'A wrong answer was traced to a missing prerequisite.' },
      gapClosed: { title: 'Gap closed', body: 'You passed a retest after a mini-lesson.' },
      firstMastery: { title: 'First mastery', body: 'A concept is backed by enough correct answers.' },
      lessonDone: { title: 'Lesson traced', body: 'You finished a full diagnosis and its report.' },
      practiceDone: { title: 'Offline run', body: 'You finished a practice run on this device.' },
      fullMap: { title: 'Full map', body: 'Every concept in one lesson is mastered.' },
    },
  },
  practice: {
    lede: 'A prebuilt algebra lesson that runs on this device. It adapts to your answers and keeps working offline.',
    badge: 'Prebuilt lesson · works offline',
    newRun: 'New practice run',
    instruction: { products: 'Calculate', brackets: 'Expand', linear: 'Solve' } as Record<string, string>,
    explain: (answer: string, tip: string) => `The answer is ${answer}. ${tip}`,
    lessonIntro: (label: string) => `Here is the idea behind ${label}.`,
    takeaway: (label: string) => `Next, a fresh question on ${label} to check it holds.`,
    saved: 'Saved on this device',
    synced: 'Synced to your history',
    storageOff: 'Storage unavailable. Keep this tab open.',
    runLabel: (d: string) => `Practice, ${d}`,
    cta: 'Practice',
    sectionTitle: 'Practice without a connection',
    sectionBody:
      'A prebuilt algebra lesson runs on this device, adapts to your answers and syncs to your history when you’re back online.',
  },
};

export type Messages = typeof en;

const fr: Messages = {
  dir: 'ltr',
  meta: { title: 'MindTrace AI : trouver la lacune, maîtriser la notion' },
  common: {
    skip: 'Aller au contenu',
    home: 'Accueil MindTrace AI',
    language: 'Langue',
    tryAgain: 'Réessayer',
    dismiss: 'Fermer',
    cancel: 'Annuler',
    correct: 'Correct',
    notCorrect: 'Incorrect',
    unknownError: 'Un problème est survenu. Réessayez.',
  },
  status: {
    unassessed: 'Pas encore vérifié',
    learning: 'En apprentissage',
    suspected_gap: 'Lacune probable',
    mastered: 'Maîtrisé',
  },
  statusHint: {
    unassessed: 'Aucune réponse sur cette notion pour l’instant.',
    learning: 'Quelques indices, rien de définitif.',
    suspected_gap: 'Les réponses désignent cette notion comme source probable de la difficulté.',
    mastered: 'Assez de bonnes réponses pendant cette session.',
  },
  kind: {
    diagnostic: 'Question de diagnostic',
    probe: 'Vérification du prérequis',
    retest: 'Nouvel essai',
  },
  kindInSentence: {
    diagnostic: 'la question de diagnostic',
    probe: 'la vérification du prérequis',
    retest: 'le nouvel essai',
  },
  mode: {
    sample: 'Démo · leçon préparée',
    live: 'Leçon générée par Groq',
  },
  phase: { diagnose: 'Diagnostiquer', relearn: 'Réapprendre', trace: 'Bilan' },
  phaseNow: { diagnose: 'diagnostic en cours', relearn: 'réapprentissage en cours', trace: 'bilan prêt' },
  tells: (label, status) =>
    `${label} est désormais marqué ${
      {
        unassessed: 'comme pas encore vérifié',
        learning: 'en apprentissage',
        suspected_gap: 'comme lacune probable',
        mastered: 'comme maîtrisé',
      }[status]
    } sur votre carte.`,

  landing: {
    how: 'Fonctionnement',
    trySample: 'Essayer la démo',
    resumeTitle: 'Reprenez là où vous vous êtes arrêté.',
    resumeBody: (title, phase) => `${title}, ${phase}.`,
    resume: 'Reprendre',
    openReport: 'Ouvrir le bilan',
    discard: 'Abandonner',
    title: 'Trouvez la lacune. Maîtrisez la notion.',
    lede: 'Une mauvaise réponse vient souvent d’une notion antérieure. MindTrace relie les notions d’une leçon entre elles, vérifie le prérequis que votre erreur désigne et vous enseigne précisément ce point.',
    ctaDemo: 'Essayer la démo d’algèbre',
    ctaAnalyze: 'Analyser ma leçon',
    starting: 'Lancement de la démo',
    note: 'Aucun compte requis. La démo d’algèbre est un exemple préparé ; « Analyser ma leçon » utilise l’IA en direct.',
    windowTitle: 'Résoudre des équations linéaires',
    windowSubject: 'Algèbre',
    windowKicker: 'Vérification du prérequis : distributivité',
    previewTag: 'Carte d’exemple',
    previewCaption:
      'Leçon d’exemple : une trace illustrative, pas vos résultats. Votre carte commence sans vérification et n’évolue qu’avec vos réponses.',
    previewConcepts: {
      arithmetic: 'Arithmétique',
      distribution: 'Distributivité',
      inverse: 'Opérations inverses',
      solving: 'Résolution d’équations',
    },
    howTitle: 'Fonctionnement',
    steps: [
      { title: 'Retracer', body: 'Une question cible ratée est retracée à travers les prérequis de la leçon jusqu’à l’idée la plus probablement en cause.' },
      { title: 'Apprendre', body: 'Quand une vérification confirme la lacune, une courte leçon enseigne cette idée avec un exemple résolu.' },
      { title: 'Vérifier', body: 'Il faut deux nouvelles bonnes réponses d’affilée pour qu’une notion soit maîtrisée. Puis vous revenez à l’objectif.' },
    ],
    story: {
      steps: ['Question cible ratée', 'Retour vers un prérequis', 'Lacune confirmée : mini-leçon', 'Deux nouveaux tests réussis : maîtrisée', 'Retour à l’objectif'],
      replay: 'Rejouer la trace',
    },
    statesTitle: 'Lire votre carte',
    privacy:
      'Pas de compte. Un cookie anonyme relie vos leçons à ce navigateur. Quand l’historique est activé sur ce site, la carte des notions et vos réponses sont enregistrées sur le serveur MindTrace pour que vous puissiez les rouvrir. Le texte collé et les codes d’accès ne sont jamais enregistrés ; le texte collé est envoyé à Groq uniquement pour créer la carte.',
    footer: 'Créé pour Ryze Hacks 2026, catégorie IA et éducation.',
  },

  live: {
    checking: 'Vérification de la disponibilité de l’analyse en direct…',
    title: 'Analyser ma leçon',
    close: 'Fermer et afficher la carte d’exemple',
    statusError: 'Impossible de vérifier l’analyse en direct sur le serveur.',
    notSetUp: 'L’analyse en direct n’est pas configurée sur ce serveur pour le moment.',
    sampleRuns: 'La démo d’algèbre propose la carte, le diagnostic et la mini-leçon complets sur une leçon préparée.',
    textLabel: 'Texte de la leçon',
    example: 'Utiliser un texte d’exemple',
    placeholder: 'Collez des notes, un extrait de manuel ou une solution rédigée que vous étudiez.',
    tooShort: (n) => `Collez au moins ${n} caractères de texte.`,
    tooLong: (n) => `Raccourcissez le texte à ${n} caractères maximum.`,
    codeLabel: 'Code d’accès',
    codeHelp: 'L’analyse en direct de cette démo nécessite le code des organisateurs. Il est envoyé une fois et n’est pas conservé.',
    privacy:
      'Votre texte est envoyé à Groq pour créer la carte des notions. Ne collez pas d’informations personnelles ou sensibles. Le texte n’est pas enregistré sur cet appareil.',
    demoInstead: 'Essayer plutôt la démo d’algèbre',
    submit: 'Analyser la leçon',
    busy: 'Création de votre carte…',
    reading: 'Groq lit le texte. Cela prend généralement quelques secondes.',
    offline:
      'L’analyse d’une leçon nécessite une connexion internet. Votre leçon enregistrée et l’entraînement hors ligne restent disponibles.',
    examplePassage: `Additionner des fractions de dénominateurs différents

Pour calculer 1/3 + 1/4, les parts doivent d’abord avoir la même taille. Cherchez un dénominateur commun : un nombre divisible par 3 et par 4, comme 12.

Réécrivez chaque fraction sous forme d’une fraction égale. 1/3 = 4/12, car le numérateur et le dénominateur ont été multipliés par 4. 1/4 = 3/12, car les deux ont été multipliés par 3. Des fractions égales désignent la même quantité.

Les parts ont maintenant la même taille, on additionne donc les numérateurs : 4/12 + 3/12 = 7/12. Le dénominateur reste 12, car la taille de chaque part n’a pas changé.

Une erreur fréquente consiste à additionner terme à terme, comme 1/3 + 1/4 = 2/7. Cela signifie souvent que l’idée selon laquelle le dénominateur indique la taille des parts n’est pas encore acquise.`,
  },

  ws: {
    liveLang: 'Les leçons générées restent dans leur langue d’origine. Seule la démo intégrée est traduite.',
    saved: 'Enregistré sur cet appareil',
    notSaved: 'Non enregistré : le stockage du navigateur est indisponible',
    newLesson: 'Nouvelle leçon',
    stages: 'Étapes de la leçon',
    answered: 'Réponses',
    mastered: 'Maîtrisées',
    of: (total) => `sur ${total}`,
    map: 'Carte',
    report: 'Bilan',
    currentStep: 'Étape en cours',
    sessionLost: 'Cette session n’est plus disponible sur le serveur.',
    sessionLostBody:
      'Les sessions du serveur sont temporaires. La progression enregistrée sur cet appareil ne peut pas être poursuivie, mais vous pouvez recommencer en un clic.',
    startNew: 'Commencer une nouvelle leçon',
    retrying: 'Nouvel essai',
    kept: 'Vos réponses précédentes sont conservées.',
    nothing: 'Rien à répondre pour le moment.',
    nothingBody: 'Le serveur n’a renvoyé aucune question pour cette étape. Commencez une nouvelle leçon pour continuer.',
    learningMap: 'Carte d’apprentissage',
    finalMap: 'Carte finale',
    liveCaveat:
      'Groq a créé cette carte et ses questions à partir de votre texte. Le contenu généré peut contenir des erreurs : vérifiez tout élément surprenant dans votre cours.',
    leaveTitle: 'Quitter cette leçon ?',
    leaveBody: 'Votre progression dans cette leçon sera effacée de cet appareil.',
    keepGoing: 'Continuer la leçon',
  },

  q: {
    mapChange: (label, status) => `Sur la carte : « ${label} » est maintenant ${status.toLowerCase()}.`,
    number: (n) => `Question ${n}`,
    choose: 'Choisissez une réponse',
    yourAnswerCorrect: 'Votre réponse, correcte',
    correctAnswer: 'Bonne réponse',
    yourAnswer: 'Votre réponse',
    submit: 'Valider la réponse',
    checking: 'Vérification de votre réponse',
    chooseHint: 'Choisissez une réponse pour valider.',
    right: 'C’est juste',
    notQuite: 'Pas tout à fait',
    tellsLabel: 'Ce que cela nous apprend',
    noteGap: (label) => `Vos réponses désignent ${label} comme le point à renforcer. Une courte leçon suit.`,
    noteLesson: 'Une courte leçon suit.',
    noteLast: 'C’était la dernière question de cette session.',
    noteProbe: 'Vérifions un prérequis avant de décider d’où vient la difficulté.',
    noteProbeNext: (label) => `Ensuite, une vérification sur ${label}.`,
    noteOneMore: (label) => `Encore une question sur ${label} pour confirmer que c’est acquis.`,
    noteBackTo: (label) => `Ensuite, retour à ${label}.`,
    actOpenLesson: 'Ouvrir la mini-leçon',
    actReport: 'Voir votre bilan',
    actProbe: 'Vérifier le prérequis',
    actNext: 'Question suivante',
    actContinue: 'Continuer',
    queuedTitle: 'Réponse enregistrée sur cet appareil',
    queuedBody: 'Vous êtes hors ligne. Elle sera vérifiée automatiquement dès le retour de la connexion.',
    syncing: 'Connexion rétablie. Vérification de votre réponse enregistrée…',
  },

  lesson: {
    distribute: 'Le facteur extérieur multiplie les deux termes entre parenthèses',
    tag: 'Mini-leçon',
    title: (label) => `Renforçons ${label}`,
    why: 'Pourquoi cette leçon',
    notCorrect: 'Incorrect : ',
    worked: 'Exemple résolu',
    keep: 'À retenir',
    try: 'Essayer une nouvelle question',
    loading: 'Chargement d’une nouvelle question',
    hint: (label) => `Une nouvelle question sur ${label}. Votre réponse met la carte à jour.`,
    offlineHint: 'Une nouvelle question nécessite une connexion. Elle se chargera dès votre retour en ligne.',
  },

  map: {
    fullscreen: 'Plein écran',
    exitFullscreen: 'Quitter le plein écran',
    aria: 'Carte des notions. Les flèches vont d’un prérequis vers la notion qui s’appuie dessus.',
    nodeAria: (label, status, focused, goal) =>
      `${label} : ${status}${focused ? ', en cours de vérification' : ''}${goal ? ', objectif de la leçon' : ''}. Appuyez sur Entrée pour les détails.`,
    checkingNow: 'En vérification',
    goal: 'Objectif',
    key: 'Légende de la carte',
    direction: 'Les flèches vont d’un prérequis vers la notion qui s’appuie dessus.',
    detailsEmpty: 'Sélectionnez une notion sur la carte pour voir ce qu’elle couvre et les indices recueillis.',
    detailsChecking: 'C’est la notion en cours de vérification.',
    buildsOn: 'S’appuie sur',
    neededFor: 'Nécessaire pour',
    evidence: 'Indices de cette session',
    noAnswers: 'Aucune réponse sur cette notion pour l’instant.',
    list: 'Notions sous forme de liste',
    listBuildsOn: (names) => `S’appuie sur ${names.join(', ')}.`,
    listStart: 'Point de départ.',
    zoomIn: 'Zoom avant',
    zoomOut: 'Zoom arrière',
    fit: 'Ajuster la carte',
  },

  report: {
    concept: 'Notion',
    beforeAfter: 'Avant et après',
    before: 'Au départ',
    after: 'Maintenant',
    transferTitle: 'Retour à l’objectif',
    transferMastered: (label) => `La notion « ${label} » est confirmée par deux bonnes réponses d’affilée. Le travail sur la lacune s’est transféré à l’objectif.`,
    transferLearning: (label) => `La notion « ${label} » est encore en cours : des questions sur l’objectif ont reçu une bonne réponse, mais pas deux d’affilée. Le transfert vers l’objectif n’est pas confirmé.`,
    transferMissed: (label) => `La notion « ${label} » n’a pas encore reçu de bonne réponse. Le transfert vers l’objectif n’est pas confirmé.`,
    transferNone: (label) => `La notion « ${label} » n’a pas été revérifiée pendant cette séance.`,
    lessonMarker: (label) => `Mini-leçon : ${label}`,
    timeline: 'Chronologie des preuves',
    title: 'Votre bilan d’apprentissage',
    summary: (answered, mastered, total) =>
      `Vous avez répondu à ${answered} question${answered > 1 ? 's' : ''}. ${mastered} notion${
        mastered > 1 ? 's' : ''
      } sur ${total} ${mastered > 1 ? 'sont marquées maîtrisées' : 'est marquée maîtrisée'} pour cette session.`,
    ofMastered: (total) => `sur ${total} maîtrisées`,
    next: 'Prochaine étape',
    recGaps: (gaps, target) =>
      `Entraînez-vous encore un peu sur ${gaps}, puis revenez à ${target}. Les indices désignent toujours ce point.`,
    recLearning: (list) =>
      `Continuez à travailler ${list}. Vous avez quelques bonnes réponses, mais pas encore assez pour parler de maîtrise.`,
    recUnassessed: (list, n) =>
      `Aucune lacune probable n’a été détectée pendant cette session. ${
        n === 1 ? 'Notion non vérifiée' : 'Notions non vérifiées'
      } : ${list}. Une nouvelle session pourra ${n === 1 ? 'la' : 'les'} couvrir.`,
    recNone:
      'Aucune lacune probable n’a été détectée pendant cette session. Essayez un problème plus difficile sur le même thème pour entretenir vos acquis.',
    mainGoal: 'l’objectif principal',
    changed: 'Ce qui a changé',
    changeText: (kind, n) =>
      `D’abord incorrect sur ${kind}, puis ${n === 1 ? 'une bonne réponse' : `${n} bonnes réponses`} ensuite.`,
    byState: 'Notions par état',
    gMastered: 'Maîtrisées pendant cette session',
    gPractice: 'À retravailler',
    gUnassessed: 'Pas encore évaluées',
    trace: 'Toutes les réponses, dans l’ordre',
    traceNone: 'Aucune réponse n’a été enregistrée pendant cette session.',
    practiceAgain: 'Recommencer',
    starting: 'Lancement',
    analyzeNew: 'Analyser une nouvelle leçon',
    print: 'Imprimer',
  },

  errors: {
    TIMEOUT: 'Le serveur a mis trop de temps à répondre. Réessayez dans un instant.',
    NETWORK_ERROR: 'Impossible de joindre le serveur MindTrace. Vérifiez votre connexion et réessayez.',
    BAD_RESPONSE: 'Le serveur a envoyé une réponse illisible.',
    LIVE_NOT_CONFIGURED: 'L’analyse en direct n’est pas configurée sur ce serveur pour le moment.',
    ACCESS_CODE_REQUIRED: 'Saisissez le code d’accès des organisateurs pour analyser votre propre leçon.',
    INVALID_INPUT: 'Le serveur n’a pas pu utiliser cette demande. Vérifiez le texte et réessayez.',
    INVALID_SESSION: 'Cette session n’est plus disponible sur le serveur.',
    INVALID_STAGE: 'Cette étape est déjà passée. Continuez depuis la question en cours.',
    RATE_LIMITED: 'Trop de demandes en peu de temps. Patientez une minute, puis réessayez.',
    AI_UNAVAILABLE: 'Groq ne peut pas créer de leçon pour le moment. Réessayez ou essayez la démo d’algèbre.',
    SERVER: 'Le serveur a rencontré un problème. Réessayez dans un instant.',
  },

  net: {
    offline: 'Hors ligne',
    online: 'En ligne',
    offlineTitle: 'Vous êtes hors ligne',
    backOnline: 'Connexion rétablie',
    worksOffline: 'Disponible hors ligne',
    needsInternet: 'Nécessite internet',
    worksList: ['Votre leçon, votre carte et votre bilan enregistrés', 'L’entraînement hors ligne', 'Le changement de langue'],
    needsList: ['Lancer la démo d’algèbre', 'Vérifier les réponses d’une leçon', 'Analyser votre propre leçon avec Groq'],
    whatWorks: 'Ce qui fonctionne hors ligne',
    demoNeedsNet: 'Lancer la démo nécessite une connexion internet.',
    install: 'Installer l’application',
  },

  nav: {
    label: 'Rubriques',
    overview: 'Vue d’ensemble',
    learning: 'Mes leçons',
    map: 'Carte des notions',
    diagnostic: 'Diagnostic IA',
    practice: 'Entraînement',
    progress: 'Ma progression',
    settings: 'Paramètres',
    menu: 'Ouvrir le menu',
    close: 'Fermer le menu',
    site: 'Page d’accueil de MindTrace AI',
    openApp: 'Ouvrir l’application',
    currentLesson: 'Leçon en cours',
    noLesson: 'Aucune leçon en cours',
  },

  app: {
    overviewLede: 'Où vous en êtes, quoi renforcer ensuite et ce qui fonctionne hors ligne.',
    continueTitle: 'Reprendre',
    startTitle: 'Lancer un diagnostic',
    startBody: 'Répondez à quelques questions. MindTrace remonte d’une erreur jusqu’au prérequis en cause.',
    startDemo: 'Lancer le diagnostic d’algèbre',
    analyzeOwn: 'Analyser ma propre leçon',
    needsNet: 'Nécessite internet',
    resumeLesson: 'Reprendre la leçon',
    openReport: 'Ouvrir le bilan',
    openMap: 'Ouvrir la carte des notions',
    statMastered: 'Notions maîtrisées',
    statAnswered: 'Réponses dans cette leçon',
    statPractice: 'Réponses d’entraînement',
    statHistory: 'Leçons enregistrées',
    focusNow: 'Priorité',
    focusNone: 'Aucune lacune probable pour l’instant.',
    practiceCardBody: 'Une leçon d’algèbre préparée qui fonctionne sur cet appareil, avec ou sans connexion.',
    practiceStart: 'Commencer l’entraînement',
    practiceContinue: 'Reprendre l’entraînement',
    recent: 'Leçons récentes',
    recentEmpty: 'Les leçons que vous travaillez apparaissent ici.',
    seeAll: 'Voir toutes les leçons',
    learningLede: 'Votre leçon en cours, les leçons enregistrées pour ce navigateur et l’entraînement sur cet appareil.',
    inProgress: 'Sur cet appareil',
    history: 'Historique enregistré',
    historyOffline: 'Copie enregistrée sur cet appareil. Elle se met à jour dès votre retour en ligne.',
    historyUnavailable: 'L’historique enregistré est indisponible pour le moment. Les leçons sur cet appareil restent accessibles.',
    historyEmpty: 'Aucune leçon enregistrée. Les leçons travaillées en ligne sont conservées pour ce navigateur.',
    loading: 'Chargement…',
    view: 'Afficher la carte',
    hide: 'Masquer la carte',
    updated: (d) => `Mis à jour le ${d}`,
    answers: (n) => `${n} réponse${n > 1 ? 's' : ''}`,
    masteredOf: (m, total) => `${m} sur ${total} maîtrisée${m > 1 ? 's' : ''}`,
    stage: { question: 'En cours', remediation: 'Mini-leçon', complete: 'Terminée' },
    modeShort: { sample: 'Démo', live: 'Leçon Groq', practice: 'Entraînement' },
    mapLede: 'Comment les notions s’enchaînent et ce que vos réponses montrent pour chacune.',
    mapSource: 'Carte à afficher',
    mapEmptyTitle: 'Pas encore de carte',
    mapEmptyBody: 'Lancez un diagnostic ou un entraînement pour construire votre carte.',
    diagLede: 'Une mauvaise réponse mène à la vérification d’un prérequis, puis à une courte leçon sur la lacune.',
    demoCardTitle: 'Démo d’algèbre',
    demoCardBody: 'Une leçon préparée sur la résolution d’équations. Le diagnostic se fait sur le serveur.',
    ownCardTitle: 'Votre propre leçon',
    ownCardBody: 'Collez des notes ou un extrait de manuel. Groq crée la carte des notions et les questions.',
    offlineCardBody: 'Vous êtes hors ligne. Le diagnostic nécessite le serveur ; l’entraînement fonctionne sur cet appareil.',
    progressLede: 'La maîtrise dans votre leçon en cours, vos résultats d’entraînement et votre historique.',
    currentMastery: 'Leçon en cours',
    practiceResults: 'Entraînements',
    practiceEmpty: 'Aucun entraînement pour l’instant.',
    synced: 'Synchronisé',
    waitingSync: 'Enregistré sur cet appareil, pas encore synchronisé',
    syncNow: 'Synchroniser',
    syncing: 'Synchronisation',
    fullReport: 'Ouvrir le bilan complet',
    languageBody: 'L’interface change immédiatement. Votre progression reste intacte.',
    appTitle: 'Application et usage hors ligne',
    offlineReady: 'Prête à s’ouvrir sans connexion.',
    offlineNotReady: 'La copie hors ligne n’est pas encore prête. Ouvrez l’application une fois en ligne.',
    installBody: 'Installez MindTrace AI pour l’ouvrir depuis votre écran d’accueil ou votre bureau.',
    dataTitle: 'Données sur cet appareil',
    dataBody:
      'Votre leçon en cours, vos entraînements et une copie de votre historique restent dans ce navigateur. Le texte collé et les codes d’accès ne sont jamais enregistrés.',
    dataClear: 'Effacer les données de cet appareil',
    dataClearTitle: 'Effacer les données de cet appareil ?',
    dataClearBody:
      'Cela supprime de ce navigateur votre leçon en cours, les entraînements non synchronisés et la copie de votre historique.',
    dataCleared: 'Les données de cet appareil ont été effacées.',
    privacyTitle: 'Confidentialité',
  },

  journey: {
    title: 'Étapes franchies',
    lede: 'Gagnées par vos réponses, jamais par le temps passé.',
    earned: (n, total) => `${n} sur ${total} obtenue${n > 1 ? 's' : ''}`,
    locked: 'Pas encore',
    earnedLabel: 'Obtenue',
    next: 'Prochaine étape',
    allDone: 'Toutes les étapes sont franchies',
    toast: 'Étape franchie',
    streakLabel: 'Jours d’affilée',
    streak: (n) => `${n} jour${n > 1 ? 's' : ''} d’affilée`,
    streakHint: 'Jours consécutifs avec au moins une réponse sur cet appareil.',
    mastered: (label) => `Notion maîtrisée : ${label}`,
    ring: 'Maîtrise',
    items: {
      firstAnswer: { title: 'Première preuve', body: 'Vous avez répondu à votre première question.' },
      gapFound: { title: 'Lacune repérée', body: 'Une erreur a été reliée à un prérequis manquant.' },
      gapClosed: { title: 'Lacune comblée', body: 'Vous avez réussi un nouveau test après une mini-leçon.' },
      firstMastery: { title: 'Première maîtrise', body: 'Une notion est confirmée par assez de bonnes réponses.' },
      lessonDone: { title: 'Leçon retracée', body: 'Vous avez terminé un diagnostic complet et son bilan.' },
      practiceDone: { title: 'Séance hors ligne', body: 'Vous avez terminé une séance d’entraînement sur cet appareil.' },
      fullMap: { title: 'Carte complète', body: 'Toutes les notions d’une leçon sont maîtrisées.' },
    },
  },
  practice: {
    lede: 'Une leçon d’algèbre préparée qui fonctionne sur cet appareil. Elle s’adapte à vos réponses et reste disponible hors ligne.',
    badge: 'Leçon préparée · disponible hors ligne',
    newRun: 'Nouvel entraînement',
    instruction: { products: 'Calculez', brackets: 'Développez', linear: 'Résolvez' },
    explain: (answer, tip) => `La réponse est ${answer}. ${tip}`,
    lessonIntro: (label) => `Voici l’idée clé : ${label}.`,
    takeaway: (label) => `Ensuite, une nouvelle question sur ${label} pour vérifier que c’est acquis.`,
    saved: 'Enregistré sur cet appareil',
    synced: 'Synchronisé avec votre historique',
    storageOff: 'Stockage indisponible. Gardez cet onglet ouvert.',
    runLabel: (d) => `Entraînement du ${d}`,
    cta: 'S’entraîner',
    sectionTitle: 'S’entraîner sans connexion',
    sectionBody:
      'Une leçon d’algèbre préparée fonctionne sur cet appareil, s’adapte à vos réponses et se synchronise avec votre historique dès votre retour en ligne.',
  },
};

const ar: Messages = {
  dir: 'rtl',
  meta: { title: 'MindTrace AI: اعثر على الثغرة وأتقن المفهوم' },
  common: {
    skip: 'انتقل إلى المحتوى',
    home: 'الصفحة الرئيسية لـ MindTrace AI',
    language: 'اللغة',
    tryAgain: 'أعد المحاولة',
    dismiss: 'إغلاق',
    cancel: 'إلغاء',
    correct: 'صحيحة',
    notCorrect: 'غير صحيحة',
    unknownError: 'حدث خطأ ما. أعد المحاولة.',
  },
  status: {
    unassessed: 'لم يُفحص بعد',
    learning: 'قيد التعلم',
    suspected_gap: 'ثغرة محتملة',
    mastered: 'متقَن',
  },
  statusHint: {
    unassessed: 'لا توجد إجابات عن هذا المفهوم بعد.',
    learning: 'بعض المؤشرات حتى الآن، لكن لم يُحسم الأمر.',
    suspected_gap: 'تشير الإجابات إلى أن هذا المفهوم هو المصدر المحتمل للصعوبة.',
    mastered: 'أُجيب عنه إجابة صحيحة عددًا كافيًا من المرات في هذه الجلسة.',
  },
  kind: {
    diagnostic: 'سؤال تشخيصي',
    probe: 'فحص المتطلب السابق',
    retest: 'إعادة اختبار',
  },
  kindInSentence: {
    diagnostic: 'السؤال التشخيصي',
    probe: 'فحص المتطلب السابق',
    retest: 'إعادة الاختبار',
  },
  mode: {
    sample: 'عرض تجريبي · درس جاهز',
    live: 'درس أنشأه Groq',
  },
  phase: { diagnose: 'التشخيص', relearn: 'إعادة التعلم', trace: 'سجل التعلم' },
  phaseNow: { diagnose: 'مرحلة التشخيص', relearn: 'مرحلة إعادة التعلم', trace: 'سجل التعلم جاهز' },
  tells: (label, status) =>
    `أصبح ${iso(label)} ${
      {
        unassessed: 'مصنفًا على أنه لم يُفحص بعد',
        learning: 'مصنفًا قيد التعلم',
        suspected_gap: 'مصنفًا ثغرةً محتملة',
        mastered: 'مصنفًا متقَنًا',
      }[status]
    } على خريطتك.`,

  landing: {
    how: 'كيف يعمل',
    trySample: 'جرّب العرض',
    resumeTitle: 'تابع من حيث توقفت.',
    resumeBody: (title, phase) => `${iso(title)}، ${phase}.`,
    resume: 'متابعة',
    openReport: 'افتح السجل',
    discard: 'تجاهل',
    title: 'اكتشف الفجوة. أتقن المفهوم.',
    lede: 'كثيرًا ما تبدأ الإجابة الخاطئة من فكرة سابقة. يرسم MindTrace خريطة لترابط مفاهيم الدرس، ويفحص المتطلب السابق الذي يشير إليه خطؤك، ثم يعلّمك تلك الفكرة وحدها.',
    ctaDemo: 'جرّب عرض الجبر',
    ctaAnalyze: 'حلّل درسي',
    starting: 'جارٍ بدء العرض',
    note: 'لا حاجة إلى حساب. عرض الجبر مثال مُعدّ مسبقًا، و«حلّل درسي» يستخدم الذكاء الاصطناعي المباشر.',
    windowTitle: 'حل المعادلات الخطية',
    windowSubject: 'الجبر',
    windowKicker: 'فحص المتطلب السابق: خاصية التوزيع',
    previewTag: 'خريطة توضيحية',
    previewCaption:
      'درس توضيحي: تتبّع للتوضيح وليس نتائجك. تبدأ خريطتك دون فحص ولا تتغير إلا بإجاباتك.',
    previewConcepts: {
      arithmetic: 'الحساب',
      distribution: 'خاصية التوزيع',
      inverse: 'العمليات العكسية',
      solving: 'حل المعادلات',
    },
    howTitle: 'كيف يعمل',
    steps: [
      { title: 'تتبّع', body: 'تُتتبَّع الإجابة الخاطئة على سؤال الهدف عبر المتطلبات السابقة للدرس حتى الفكرة الأرجح وراءها.' },
      { title: 'تعلّم', body: 'عندما يؤكد سؤال فحص وجود الفجوة، يشرح درس قصير تلك الفكرة بمثال محلول.' },
      { title: 'تحقّق', body: 'يجب الإجابة صحيحًا عن سؤالين جديدين متتاليين قبل اعتبار المفهوم متقنًا، ثم تعود إلى الهدف.' },
    ],
    story: {
      steps: ['خطأ في سؤال الهدف', 'التتبّع إلى متطلب سابق', 'تأكيد الفجوة: درس قصير', 'اختباران جديدان صحيحان: إتقان', 'العودة إلى الهدف'],
      replay: 'أعد عرض التتبّع',
    },
    statesTitle: 'كيف تقرأ خريطتك',
    privacy:
      'لا حساب. يربط ملف تعريف ارتباط مجهول الهوية دروسك بهذا المتصفح. عند تفعيل حفظ السجل على هذا الموقع، تُحفظ خريطة المفاهيم وإجاباتك على خادم MindTrace لتتمكن من فتحها لاحقًا. لا يُحفظ النص الملصق ولا رموز الدخول أبدًا، ويُرسل النص الملصق إلى Groq لبناء الخريطة فقط.',
    footer: 'صُمّم لمسابقة Ryze Hacks 2026، مسار الذكاء الاصطناعي في التعليم.',
  },

  live: {
    checking: 'جارٍ التحقق من توفر التحليل المباشر…',
    title: 'حلّل درسي',
    close: 'أغلق واعرض الخريطة التوضيحية',
    statusError: 'تعذّر التحقق من التحليل المباشر على الخادم.',
    notSetUp: 'التحليل المباشر غير مُعدّ على هذا الخادم حاليًا.',
    sampleRuns: 'يشغّل عرض الجبر الخريطة والتشخيص والدرس المصغّر كاملة على درس جاهز.',
    textLabel: 'نص الدرس',
    example: 'استخدم نصًا توضيحيًا',
    placeholder: 'الصق ملاحظات أو جزءًا من كتاب مدرسي أو حلًا مفصّلًا تدرسه.',
    tooShort: (n) => `الصق ${n} أحرف على الأقل من نص الدرس.`,
    tooLong: (n) => `اختصر النص إلى ${n} حرف أو أقل.`,
    codeLabel: 'رمز الدخول',
    codeHelp: 'يتطلب التحليل المباشر في هذا العرض رمزًا من المنظمين. يُرسل مرة واحدة ولا يُخزَّن.',
    privacy:
      'يُرسل نصك إلى Groq لبناء خريطة المفاهيم. لا تلصق معلومات شخصية أو حساسة. لا يُحفظ النص على هذا الجهاز.',
    demoInstead: 'جرّب عرض الجبر بدلًا من ذلك',
    submit: 'حلّل الدرس',
    busy: 'جارٍ بناء خريطة المفاهيم…',
    reading: 'يقرأ Groq النص الآن. يستغرق ذلك عادةً بضع ثوانٍ.',
    offline: 'يتطلب تحليل الدرس اتصالًا بالإنترنت. يبقى درسك المحفوظ والتدريب دون اتصال متاحين.',
    examplePassage: `جمع الكسور ذات المقامات المختلفة

لجمع 1/3 + 1/4 يجب أولًا أن تكون الأجزاء متساوية في الحجم. ابحث عن مقام مشترك: عدد يقبل القسمة على 3 وعلى 4، مثل 12.

اكتب كل كسر في صورة كسر مكافئ. 1/3 = 4/12 لأن البسط والمقام ضُربا في 4. و1/4 = 3/12 لأنهما ضُربا في 3. الكسور المتكافئة تعبّر عن المقدار نفسه.

أصبحت الأجزاء متساوية الآن، فنجمع البسطين: 4/12 + 3/12 = 7/12. ويبقى المقام 12 لأن حجم كل جزء لم يتغير.

من الأخطاء الشائعة الجمع المباشر للبسطين والمقامين، مثل 1/3 + 1/4 = 2/7. ويعني ذلك غالبًا أن فكرة أن المقام يحدد حجم الأجزاء لم تترسّخ بعد.`,
  },

  ws: {
    liveLang: 'تبقى الدروس المولَّدة بلغتها الأصلية، والعرض المدمج وحده مترجم.',
    saved: 'محفوظ على هذا الجهاز',
    notSaved: 'غير محفوظ: تخزين المتصفح غير متاح',
    newLesson: 'درس جديد',
    stages: 'مراحل الدرس',
    answered: 'الإجابات',
    mastered: 'المتقَن',
    of: (total) => `من ${total}`,
    map: 'الخريطة',
    report: 'السجل',
    currentStep: 'الخطوة الحالية',
    sessionLost: 'لم تعد هذه الجلسة متاحة على الخادم.',
    sessionLostBody:
      'جلسات الخادم مؤقتة. لا يمكن متابعة التقدّم المحفوظ على هذا الجهاز، لكن يمكنك البدء من جديد بنقرة واحدة.',
    startNew: 'ابدأ درسًا جديدًا',
    retrying: 'جارٍ إعادة المحاولة',
    kept: 'إجاباتك السابقة محفوظة.',
    nothing: 'لا يوجد ما تجيب عنه الآن.',
    nothingBody: 'لم يُرجع الخادم سؤالًا لهذه الخطوة. ابدأ درسًا جديدًا للمتابعة.',
    learningMap: 'خريطة التعلم',
    finalMap: 'الخريطة النهائية',
    liveCaveat:
      'أنشأ Groq هذه الخريطة وأسئلتها من نصك. قد يحتوي المحتوى المُنشأ على أخطاء، فتحقّق من أي شيء مفاجئ في مواد مقررك.',
    leaveTitle: 'أتريد مغادرة هذا الدرس؟',
    leaveBody: 'سيُمحى تقدّمك في هذا الدرس من هذا الجهاز.',
    keepGoing: 'تابع الدرس',
  },

  q: {
    mapChange: (label, status) => `على الخريطة: أصبح ${iso(label)} «${status}».`,
    number: (n) => `السؤال ${n}`,
    choose: 'اختر إجابة واحدة',
    yourAnswerCorrect: 'إجابتك، صحيحة',
    correctAnswer: 'الإجابة الصحيحة',
    yourAnswer: 'إجابتك',
    submit: 'أرسل الإجابة',
    checking: 'جارٍ التحقق من إجابتك',
    chooseHint: 'اختر إجابة لإرسالها.',
    right: 'إجابة صحيحة',
    notQuite: 'ليس تمامًا',
    tellsLabel: 'ماذا يعني هذا',
    noteGap: (label) => `تشير إجاباتك إلى ${iso(label)} بوصفه ما يحتاج إلى تقوية. يليه درس قصير.`,
    noteLesson: 'يليه درس قصير.',
    noteLast: 'كان هذا آخر سؤال في هذه الجلسة.',
    noteProbe: 'لنفحص متطلبًا سابقًا قبل أن نحدد مصدر الصعوبة.',
    noteProbeNext: (label) => `التالي: فحص ${iso(label)}.`,
    noteOneMore: (label) => `سؤال آخر عن ${iso(label)} للتأكد من رسوخه.`,
    noteBackTo: (label) => `التالي: العودة إلى ${iso(label)}.`,
    actOpenLesson: 'افتح الدرس المصغّر',
    actReport: 'اعرض سجل تعلّمك',
    actProbe: 'افحص المتطلب السابق',
    actNext: 'السؤال التالي',
    actContinue: 'متابعة',
    queuedTitle: 'حُفظت الإجابة على هذا الجهاز',
    queuedBody: 'أنت غير متصل. سيُتحقق منها تلقائيًا فور عودة الاتصال.',
    syncing: 'عاد الاتصال. جارٍ التحقق من إجابتك المحفوظة…',
  },

  lesson: {
    distribute: 'العامل الخارجي يضرب الحدّين داخل القوسين كليهما',
    tag: 'درس مصغّر',
    title: (label) => `لنقوِّ ${iso(label)}`,
    why: 'لماذا هذا الدرس',
    notCorrect: 'غير صحيحة: ',
    worked: 'مثال محلول',
    keep: 'تذكّر هذا',
    try: 'جرّب سؤالًا جديدًا',
    loading: 'جارٍ تحميل سؤال جديد',
    hint: (label) => `سؤال جديد عن ${iso(label)}. تُحدِّث إجابتك الخريطة.`,
    offlineHint: 'يتطلب السؤال الجديد اتصالًا. سيُحمَّل فور عودتك إلى الاتصال.',
  },

  map: {
    fullscreen: 'ملء الشاشة',
    exitFullscreen: 'الخروج من ملء الشاشة',
    aria: 'خريطة المفاهيم. تشير الأسهم من المتطلب السابق إلى المفهوم الذي يُبنى عليه.',
    nodeAria: (label, status, focused, goal) =>
      `${iso(label)}: ${status}${focused ? '، قيد الفحص الآن' : ''}${goal ? '، هدف الدرس' : ''}. اضغط Enter لعرض التفاصيل.`,
    checkingNow: 'قيد الفحص',
    goal: 'الهدف',
    key: 'مفتاح الخريطة',
    direction: 'تشير الأسهم من المتطلب السابق إلى الفكرة التي تُبنى عليه.',
    detailsEmpty: 'اختر مفهومًا على الخريطة لترى ما يشمله والمؤشرات حتى الآن.',
    detailsChecking: 'هذا هو المفهوم الذي يُفحص الآن.',
    buildsOn: 'يعتمد على',
    neededFor: 'لازم لـ',
    evidence: 'مؤشرات هذه الجلسة',
    noAnswers: 'لا توجد إجابات عن هذا المفهوم بعد.',
    list: 'المفاهيم في قائمة',
    listBuildsOn: (names) => `يعتمد على ${names.map(iso).join('، ')}.`,
    listStart: 'نقطة البداية.',
    zoomIn: 'تكبير',
    zoomOut: 'تصغير',
    fit: 'ملاءمة الخريطة',
  },

  report: {
    concept: 'المفهوم',
    beforeAfter: 'قبل وبعد',
    before: 'في البداية',
    after: 'الآن',
    transferTitle: 'العودة إلى الهدف',
    transferMastered: (label) => `تأكّد ${iso(label)} بإجابتين صحيحتين متتاليتين، وانتقل العمل على الفجوة إلى الهدف.`,
    transferLearning: (label) => `ما زال ${iso(label)} قيد التعلّم: أُجيب صحيحًا عن أسئلة الهدف، لكن ليس مرتين متتاليتين بعد. لم يتأكد الانتقال إلى الهدف.`,
    transferMissed: (label) => `لا توجد إجابة صحيحة عن ${iso(label)} بعد. لم يتأكد الانتقال إلى الهدف.`,
    transferNone: (label) => `لم يُفحص ${iso(label)} مرة أخرى في هذه الجلسة.`,
    lessonMarker: (label) => `درس قصير: ${iso(label)}`,
    timeline: 'التسلسل الزمني للأدلة',
    title: 'سجل تعلّمك',
    summary: (answered, mastered, total) => {
      const q =
        answered === 1
          ? 'عن سؤال واحد'
          : answered === 2
            ? 'عن سؤالين'
            : `عن ${answered} ${arPlural(answered, { one: 'سؤال', two: 'سؤالين', few: 'أسئلة', many: 'سؤالًا', other: 'سؤال' })}`;
      return `أجبت ${q}. أُتقن ${mastered} من ${total} مفاهيم في هذه الجلسة.`;
    },
    ofMastered: (total) => `من ${total} متقَنة`,
    next: 'الخطوة التالية',
    recGaps: (gaps, target) => `تدرّب أكثر قليلًا على ${gaps}، ثم عُد إلى ${target}. ما زالت المؤشرات تدل على ذلك.`,
    recLearning: (list) => `واصل التدرّب على ${list}. لديك بعض الإجابات الصحيحة، لكنها لا تكفي بعد لاعتباره متقَنًا.`,
    recUnassessed: (list, n) =>
      `لم تُرصد ثغرة محتملة في هذه الجلسة. ${n === 1 ? 'لم يُفحص' : 'لم تُفحص'} ${list}، ويمكن لجلسة جديدة أن ${
        n === 1 ? 'تغطيه' : 'تغطيها'
      }.`,
    recNone: 'لم تُرصد ثغرة محتملة في هذه الجلسة. جرّب مسألة أصعب في الموضوع نفسه لتبقى معلوماتك حاضرة.',
    mainGoal: 'الهدف الرئيسي',
    changed: 'ما الذي تغيّر',
    changeText: (kind, n) =>
      `إجابة خاطئة أولًا في ${kind}، ثم إجابة صحيحة ${
        n === 1 ? 'مرة واحدة' : n === 2 ? 'مرتين' : `${n} ${arPlural(n, { one: 'مرة', two: 'مرتين', few: 'مرات', many: 'مرة', other: 'مرة' })}`
      } بعد ذلك.`,
    byState: 'المفاهيم حسب الحالة',
    gMastered: 'أُتقن في هذه الجلسة',
    gPractice: 'يحتاج إلى تدريب',
    gUnassessed: 'لم يُقيَّم بعد',
    trace: 'كل الإجابات بالترتيب',
    traceNone: 'لم تُسجَّل أي إجابة في هذه الجلسة.',
    practiceAgain: 'تدرّب مرة أخرى',
    starting: 'جارٍ البدء',
    analyzeNew: 'حلّل درسًا جديدًا',
    print: 'اطبع',
  },

  errors: {
    TIMEOUT: 'استغرق الخادم وقتًا طويلًا للرد. أعد المحاولة بعد قليل.',
    NETWORK_ERROR: 'تعذّر الوصول إلى خادم MindTrace. تحقّق من اتصالك وأعد المحاولة.',
    BAD_RESPONSE: 'أرسل الخادم ردًا غير مقروء.',
    LIVE_NOT_CONFIGURED: 'التحليل المباشر غير مُعدّ على هذا الخادم حاليًا.',
    ACCESS_CODE_REQUIRED: 'أدخل رمز الدخول من المنظمين لتحليل درسك.',
    INVALID_INPUT: 'تعذّر على الخادم استخدام هذا الطلب. تحقّق من النص وأعد المحاولة.',
    INVALID_SESSION: 'لم تعد هذه الجلسة متاحة على الخادم.',
    INVALID_STAGE: 'تجاوزت هذه الخطوة بالفعل. تابع من السؤال الحالي.',
    RATE_LIMITED: 'طلبات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.',
    AI_UNAVAILABLE: 'تعذّر على Groq إنشاء درس الآن. أعد المحاولة أو جرّب عرض الجبر.',
    SERVER: 'واجه الخادم مشكلة. أعد المحاولة بعد قليل.',
  },

  net: {
    offline: 'غير متصل',
    online: 'متصل',
    offlineTitle: 'أنت غير متصل',
    backOnline: 'عاد الاتصال',
    worksOffline: 'يعمل دون اتصال',
    needsInternet: 'يتطلب الإنترنت',
    worksList: ['درسك وخريطتك وسجل تعلّمك المحفوظة', 'التدريب دون اتصال', 'تغيير اللغة'],
    needsList: ['بدء عرض الجبر', 'التحقق من الإجابات في الدرس', 'تحليل درسك باستخدام Groq'],
    whatWorks: 'ما الذي يعمل دون اتصال',
    demoNeedsNet: 'يتطلب بدء العرض اتصالًا بالإنترنت.',
    install: 'ثبّت التطبيق',
  },

  nav: {
    label: 'الأقسام',
    overview: 'نظرة عامة',
    learning: 'دروسي',
    map: 'خريطة المفاهيم',
    diagnostic: 'التشخيص الذكي',
    practice: 'التدريب',
    progress: 'تقدّمي',
    settings: 'الإعدادات',
    menu: 'افتح القائمة',
    close: 'أغلق القائمة',
    site: 'الصفحة الرئيسية لـ MindTrace AI',
    openApp: 'افتح التطبيق',
    currentLesson: 'الدرس الحالي',
    noLesson: 'لا يوجد درس قيد التقدّم',
  },

  app: {
    overviewLede: 'أين وصلت، وما الذي تقوّيه بعد ذلك، وما الذي يعمل دون اتصال.',
    continueTitle: 'تابع التعلّم',
    startTitle: 'ابدأ تشخيصًا',
    startBody: 'أجب عن بضعة أسئلة. يتتبّع MindTrace الخطأ حتى المتطلب السابق الذي يقف وراءه.',
    startDemo: 'ابدأ تشخيص الجبر',
    analyzeOwn: 'حلّل درسي الخاص',
    needsNet: 'يتطلب الإنترنت',
    resumeLesson: 'تابع الدرس',
    openReport: 'افتح السجل',
    openMap: 'افتح خريطة المفاهيم',
    statMastered: 'المفاهيم المتقَنة',
    statAnswered: 'الإجابات في هذا الدرس',
    statPractice: 'إجابات التدريب',
    statHistory: 'الدروس المحفوظة',
    focusNow: 'الأولوية الآن',
    focusNone: 'لا توجد ثغرة محتملة حتى الآن.',
    practiceCardBody: 'درس جبر جاهز يعمل على هذا الجهاز، بالاتصال أو من دونه.',
    practiceStart: 'ابدأ التدريب',
    practiceContinue: 'تابع التدريب',
    recent: 'أحدث الدروس',
    recentEmpty: 'تظهر هنا الدروس التي تعمل عليها.',
    seeAll: 'اعرض كل الدروس',
    learningLede: 'درسك الحالي، والدروس المحفوظة لهذا المتصفح، والتدريب على هذا الجهاز.',
    inProgress: 'على هذا الجهاز',
    history: 'السجل المحفوظ',
    historyOffline: 'تُعرض النسخة المحفوظة على هذا الجهاز، وتُحدَّث عند عودة الاتصال.',
    historyUnavailable: 'السجل المحفوظ غير متاح حاليًا. تبقى الدروس على هذا الجهاز متاحة.',
    historyEmpty: 'لا توجد دروس محفوظة بعد. تُحفظ الدروس التي تعمل عليها متصلًا لهذا المتصفح.',
    loading: 'جارٍ التحميل…',
    view: 'اعرض الخريطة',
    hide: 'أخفِ الخريطة',
    updated: (d) => `حُدِّث في ${d}`,
    answers: (n) =>
      n === 1 ? 'إجابة واحدة' : n === 2 ? 'إجابتان' : `${n} ${arPlural(n, { one: 'إجابة', two: 'إجابتان', few: 'إجابات', many: 'إجابة', other: 'إجابة' })}`,
    masteredOf: (m, total) => `${m} من ${total} متقَنة`,
    stage: { question: 'قيد التقدّم', remediation: 'درس مصغّر', complete: 'مكتمل' },
    modeShort: { sample: 'عرض تجريبي', live: 'درس Groq', practice: 'تدريب' },
    mapLede: 'كيف ترتبط المفاهيم، وما الذي تكشفه إجاباتك عن كل مفهوم.',
    mapSource: 'الخريطة المعروضة',
    mapEmptyTitle: 'لا توجد خريطة بعد',
    mapEmptyBody: 'ابدأ تشخيصًا أو تدريبًا لبناء خريطتك.',
    diagLede: 'تقود الإجابة الخاطئة إلى فحص متطلب سابق، ثم إلى درس قصير عن الثغرة.',
    demoCardTitle: 'عرض الجبر',
    demoCardBody: 'درس جاهز عن حل المعادلات الخطية. يجري التشخيص على الخادم.',
    ownCardTitle: 'درسك الخاص',
    ownCardBody: 'الصق ملاحظات أو جزءًا من كتاب مدرسي. ينشئ Groq خريطة المفاهيم والأسئلة.',
    offlineCardBody: 'أنت غير متصل. يتطلب التشخيص الخادم، أما التدريب فيعمل على هذا الجهاز.',
    progressLede: 'الإتقان في درسك الحالي، ونتائج التدريب، والسجل المحفوظ.',
    currentMastery: 'الدرس الحالي',
    practiceResults: 'جلسات التدريب',
    practiceEmpty: 'لا توجد جلسات تدريب بعد.',
    synced: 'تمت المزامنة',
    waitingSync: 'محفوظ على هذا الجهاز ولم تتم مزامنته بعد',
    syncNow: 'زامن الآن',
    syncing: 'جارٍ المزامنة',
    fullReport: 'افتح السجل الكامل',
    languageBody: 'تتغيّر الواجهة فورًا، ويبقى تقدّمك كما هو.',
    appTitle: 'التطبيق والعمل دون اتصال',
    offlineReady: 'جاهز للفتح دون اتصال.',
    offlineNotReady: 'النسخة دون اتصال ليست جاهزة بعد. افتح التطبيق مرة واحدة وأنت متصل.',
    installBody: 'ثبّت MindTrace AI لتفتحه من شاشتك الرئيسية أو سطح المكتب.',
    dataTitle: 'البيانات على هذا الجهاز',
    dataBody:
      'يبقى درسك الحالي وجلسات التدريب ونسخة من سجلك المحفوظ في هذا المتصفح. لا يُخزَّن نص الدرس الملصق ولا رموز الدخول أبدًا.',
    dataClear: 'امسح البيانات من هذا الجهاز',
    dataClearTitle: 'أتريد مسح البيانات من هذا الجهاز؟',
    dataClearBody: 'يحذف ذلك من هذا المتصفح درسك الحالي، وجلسات التدريب غير المتزامنة، ونسخة سجلك المحفوظة.',
    dataCleared: 'تم مسح البيانات من هذا الجهاز.',
    privacyTitle: 'الخصوصية',
  },

  journey: {
    title: 'المحطات',
    lede: 'تُكتسب من إجاباتك، لا من الوقت الذي تقضيه.',
    earned: (n, total) => `${n} من ${total}`,
    locked: 'ليس بعد',
    earnedLabel: 'تحقّقت',
    next: 'المحطة التالية',
    allDone: 'حقّقت كل المحطات',
    toast: 'محطة جديدة',
    streakLabel: 'أيام متتالية',
    streak: (n) => arPlural(n, { one: 'يوم واحد متتالٍ', two: 'يومان متتاليان', few: `${n} أيام متتالية`, many: `${n} يومًا متتاليًا`, other: `${n} يوم متتالٍ` }),
    streakHint: 'أيام متتالية فيها إجابة واحدة على الأقل على هذا الجهاز.',
    mastered: (label) => `أُتقن: ${iso(label)}`,
    ring: 'الإتقان',
    items: {
      firstAnswer: { title: 'أول دليل', body: 'أجبت عن سؤالك الأول.' },
      gapFound: { title: 'تحديد الفجوة', body: 'رُبطت إجابة خاطئة بمتطلب سابق ناقص.' },
      gapClosed: { title: 'سدّ الفجوة', body: 'نجحت في إعادة الاختبار بعد درس قصير.' },
      firstMastery: { title: 'أول إتقان', body: 'أصبح مفهوم مدعومًا بعدد كافٍ من الإجابات الصحيحة.' },
      lessonDone: { title: 'درس مكتمل', body: 'أنهيت تشخيصًا كاملًا مع تقريره.' },
      practiceDone: { title: 'تدريب دون اتصال', body: 'أنهيت جولة تدريب على هذا الجهاز.' },
      fullMap: { title: 'خريطة كاملة', body: 'أُتقنت كل مفاهيم درس واحد.' },
    },
  },
  practice: {
    lede: 'درس جبر جاهز يعمل على هذا الجهاز، يتكيّف مع إجاباتك ويواصل العمل دون اتصال.',
    badge: 'درس جاهز · يعمل دون اتصال',
    newRun: 'تدريب جديد',
    instruction: { products: 'احسب', brackets: 'انشر', linear: 'حُلّ' },
    explain: (answer, tip) => `الإجابة هي ${answer}. ${tip}`,
    lessonIntro: (label) => `إليك الفكرة الأساسية في ${label}.`,
    takeaway: (label) => `التالي: سؤال جديد عن ${label} للتأكد من رسوخه.`,
    saved: 'محفوظ على هذا الجهاز',
    synced: 'تمت المزامنة مع سجلك',
    storageOff: 'التخزين غير متاح. أبقِ هذه الصفحة مفتوحة.',
    runLabel: (d) => `تدريب ${d}`,
    cta: 'تدرّب',
    sectionTitle: 'تدرّب دون اتصال بالإنترنت',
    sectionBody: 'يعمل درس جبر جاهز على هذا الجهاز، ويتكيّف مع إجاباتك، ويُزامَن مع سجلك عند عودة الاتصال.',
  },
};

const MESSAGES: Record<Locale, Messages> = { en, fr, ar };

/* ---------- Locale store: preference, then browser language, then English ---------- */

let current: Locale | null = null;
const listeners = new Set<() => void>();

function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'fr' || v === 'ar';
}

export function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch {
    /* storage unavailable: fall through to the browser language */
  }
  const langs = typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : [];
  for (const l of langs) {
    const base = l?.toLowerCase().split('-')[0];
    if (isLocale(base)) return base;
  }
  return 'en';
}

function read(): Locale {
  if (!current) current = detectLocale();
  return current;
}

export function setLocale(l: Locale) {
  current = l;
  try {
    localStorage.setItem(STORAGE_KEY, l);
  } catch {
    /* preference not remembered, but the switch still applies */
  }
  listeners.forEach((f) => f());
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribe, read, () => 'en');
}

export type Translator = Messages & { locale: Locale; list: (items: string[]) => string; num: (n: number) => string };

const TRANSLATORS = new Map<Locale, Translator>();

function translator(locale: Locale): Translator {
  let t = TRANSLATORS.get(locale);
  if (!t) {
    t = {
      ...MESSAGES[locale],
      locale,
      list: (items) => listOf(locale, locale === 'ar' ? items.map(iso) : items),
      num: (n) => formatNumber(locale, n),
    };
    TRANSLATORS.set(locale, t);
  }
  return t;
}

/** The strings of one language, outside React (offline practice content follows its run's language). */
export function translatorFor(locale: Locale): Translator {
  return translator(locale);
}

/** The interface strings for the current language; the same object while the language holds. */
export function useT(): Translator {
  return translator(useLocale());
}

/** Keeps <html lang dir> and the document title in step with the chosen language. */
export function useDocumentLocale() {
  const locale = useLocale();
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = MESSAGES[locale].dir;
    // Next writes its own (English) <title> while hydrating; put the translated one back.
    const want = MESSAGES[locale].meta.title;
    const apply = () => {
      if (document.title !== want) document.title = want;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => watch.disconnect();
  }, [locale]);
}

/** Server and client error codes in the reader's language; unknown codes keep the server's message. */
export function errorText(t: Messages, code: string, fallback: string): string {
  if (t.errors[code]) return t.errors[code];
  if (code === 'UNKNOWN' || code === 'CANCELLED') return t.common.unknownError;
  if (/^HTTP_5\d\d$/.test(code)) return t.errors.SERVER;
  return fallback || t.common.unknownError;
}
