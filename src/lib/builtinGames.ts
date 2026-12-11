import { buildGameHtml, GameContent } from './gameTemplate';
import { GameOptions, GamePreview, Subject, Test } from './types';

interface Builtin {
  id: string;
  subject: Subject;
  grade: string;
  content: GameContent;
}

const BUILTINS: Builtin[] = [
  {
    id: 'builtin-math',
    subject: 'math',
    grade: 'א-ב',
    content: {
      title: 'חיבור וחיסור עד 20',
      emoji: '🧮',
      learn: [
        {
          emoji: '➕',
          title: 'חיבור',
          text: 'בחיבור מוסיפים.\n3 + 2 = 5\nהיו 3 תפוחים, הוספנו 2, ועכשיו יש 5.',
          check: { q: '2 + 2 = ?', options: ['3', '4', '5'], answer: 1, explain: 'מתחילים מ-2 וסופרים עוד 2: 3, 4.' },
        },
        { emoji: '➖', title: 'חיסור', text: 'בחיסור מורידים.\n7 - 3 = 4\nהיו 7 בלונים, 3 עפו, ונשארו 4.' },
        {
          emoji: '🔟',
          title: 'משלימים לעשר',
          text: 'כדאי לזכור זוגות שמשלימים ל-10:\n1+9, 2+8, 3+7, 4+6, 5+5',
          check: { q: 'כמה צריך להוסיף ל-7 כדי להגיע ל-10?', options: ['3', '2'], answer: 0, explain: '7 + 3 = 10.' },
        },
        { emoji: '🧠', title: 'חיבור דרך העשר', text: '8 + 5 = ?\nקודם משלימים ל-10: 8 + 2 = 10\nנשארו עוד 3: 10 + 3 = 13' },
      ],
      tutorIntro: 'שלום! אני חכמון, המורה הפרטי שלכם. היום נלמד לחבר ולחסר עד 20.',
      parentTips: [
        'תרגלו עם חפצים מהבית, כמו כפיות או קוביות: מוסיפים לערימה בחיבור ומורידים ממנה בחיסור.',
        'זוגות שמשלימים ל-10 הם המפתח לחשבון מהיר. אפשר לשחק בהם בעל-פה בדרך לבית הספר.',
        'טעות נפוצה: לספור גם את המספר שמתחילים ממנו. בתרגיל 4 + 3 מתחילים לספור מהמספר שאחרי 4.',
      ],
      questions: [
        { emoji: '🍎', q: '4 + 3 = ?', options: ['6', '7', '8'], answer: 1, topic: 'חיבור', explain: 'מתחילים מ-4 וסופרים עוד 3: 5, 6, 7.', hint: 'התחילו מ-4 וספרו עוד 3 קדימה.' },
        { emoji: '🎈', q: '9 - 4 = ?', options: ['5', '4', '6'], answer: 0, topic: 'חיסור', explain: 'מתחילים מ-9 וסופרים 4 אחורה: 8, 7, 6, 5.', hint: 'התחילו מ-9 וספרו 4 אחורה.' },
        { q: 'איזה מספר משלים את 6 ל-10?', options: ['3', '5', '4'], answer: 2, topic: 'משלימים לעשר', explain: '6 + 4 = 10, ולכן 4 משלים את 6 לעשר.', hint: 'כמה אצבעות חסרות ל-6 כדי להגיע ל-10?' },
        { q: '8 + 5 = ?', options: ['12', '13', '14'], answer: 1, topic: 'חיבור דרך העשר', explain: '8 + 2 = 10, ונשארו עוד 3: 10 + 3 = 13.', hint: 'קודם השלימו את 8 ל-10.' },
        { q: '15 - 7 = ?', options: ['8', '9', '7'], answer: 0, topic: 'חיסור', explain: '15 - 5 = 10, ועוד 2 פחות: 10 - 2 = 8.', hint: 'קודם רדו ל-10, ואז הורידו את מה שנשאר.' },
        { emoji: '🍬', q: 'לדנה היו 12 סוכריות. היא נתנה 5 לחבר. כמה נשארו?', options: ['6', '8', '7'], answer: 2, topic: 'חיסור', explain: 'נתנה, כלומר מחסרים: 12 - 5 = 7.', hint: 'כשנותנים, נשאר פחות. איזה תרגיל מתאים?' },
      ],
    },
  },
  {
    id: 'builtin-language',
    subject: 'language',
    grade: 'ב-ג',
    content: {
      title: 'שם עצם, פועל ושם תואר',
      emoji: '🔤',
      learn: [
        { emoji: '🐶', title: 'שם עצם', text: 'מילה שהיא שם של דבר: אדם, חיה, חפץ או מקום.\nלדוגמה: כלב, ילדה, שולחן, גינה.' },
        { emoji: '🏃', title: 'פועל', text: 'מילה שמתארת פעולה, מה עושים.\nלדוגמה: רץ, אוכלת, קפצו, כותב.' },
        { emoji: '🌈', title: 'שם תואר', text: 'מילה שמתארת איך הדבר נראה או מרגיש.\nלדוגמה: גדול, יפה, אדומה, שמח.' },
        { emoji: '🧩', title: 'במשפט', text: '"הכלב הקטן רץ בגינה"\nכלב, גינה: שמות עצם\nקטן: שם תואר\nרץ: פועל' },
      ],
      questions: [
        { q: 'איזו מילה היא שם עצם?', options: ['קופץ', 'כיסא', 'גבוה'], answer: 1 },
        { q: 'איזו מילה היא פועל?', options: ['שרה', 'ירוק', 'בית'], answer: 0 },
        { q: 'איזו מילה היא שם תואר?', options: ['ספר', 'הלך', 'מתוקה'], answer: 2 },
        { q: 'במשפט "הילדה אכלה תפוח אדום", מה הפועל?', options: ['ילדה', 'אכלה', 'אדום'], answer: 1 },
        { q: 'במשפט "החתול השמן ישן", מה שם התואר?', options: ['שמן', 'ישן', 'חתול'], answer: 0 },
        { q: 'איזו מילה היא שם של מקום?', options: ['מהיר', 'שיחק', 'בית ספר'], answer: 2 },
      ],
    },
  },
  {
    id: 'builtin-english',
    subject: 'english',
    grade: 'ג-ד',
    content: {
      title: 'חיות וצבעים באנגלית',
      emoji: '🇬🇧',
      learn: [
        { emoji: '🐱', title: 'Cat', text: 'חתול', say: 'cat', sayLang: 'en-US' },
        { emoji: '🐶', title: 'Dog', text: 'כלב', say: 'dog', sayLang: 'en-US' },
        { emoji: '🐦', title: 'Bird', text: 'ציפור', say: 'bird', sayLang: 'en-US' },
        { emoji: '🔴', title: 'Red', text: 'אדום', say: 'red', sayLang: 'en-US' },
        { emoji: '🔵', title: 'Blue', text: 'כחול', say: 'blue', sayLang: 'en-US' },
        { emoji: '🟢', title: 'Green', text: 'ירוק', say: 'green', sayLang: 'en-US' },
      ],
      questions: [
        { emoji: '🐶', q: 'איך אומרים באנגלית?', options: ['Cat', 'Dog', 'Bird'], answer: 1 },
        { emoji: '🔵', q: 'איזה צבע זה?', options: ['Blue', 'Red', 'Green'], answer: 0 },
        { q: 'הקשיבו ובחרו את התרגום', say: 'bird', sayLang: 'en-US', options: ['חתול', 'כלב', 'ציפור'], answer: 2 },
        { q: 'הקשיבו ובחרו את התרגום', say: 'green', sayLang: 'en-US', options: ['ירוק', 'אדום', 'כחול'], answer: 0 },
        { emoji: '🐱', q: 'איך אומרים באנגלית?', options: ['Bird', 'Cat', 'Dog'], answer: 1 },
        { q: 'מה הפירוש של Red?', options: ['כחול', 'ירוק', 'אדום'], answer: 2 },
      ],
    },
  },
  {
    id: 'builtin-reading',
    subject: 'reading',
    grade: 'ב-ג',
    content: {
      title: 'הבנת הנקרא: הגור של נועה',
      emoji: '📖',
      passage:
        'ביום שישי בבוקר מצאה נועה גור כלבים קטן ליד שער בית הספר. הגור היה רטוב מהגשם ורעד מקור. נועה עטפה אותו בצעיף שלה ולקחה אותו הביתה. אמא נתנה לגור קערת מים ושמיכה חמה. אחר הצהריים תלו נועה ואבא מודעות ברחוב, כדי למצוא את הבעלים. בערב צלצל הטלפון: סבתא רחל מהבניין הסמוך חיפשה את הגור שלה, שוקו. נועה הייתה קצת עצובה להיפרד, אבל שמחה מאוד ששוקו חזר הביתה.',
      learn: [
        { emoji: '👀', title: 'קוראים לאט', text: 'קוראים את הסיפור פעם אחת מההתחלה ועד הסוף, בלי למהר.' },
        { emoji: '❓', title: 'מי? מה? איפה? מתי?', text: 'אחרי הקריאה שואלים: מי הדמויות? מה קרה? איפה ומתי זה קרה?' },
        { emoji: '🔎', title: 'חוזרים לטקסט', text: 'לפני שעונים על שאלה, חוזרים לסיפור ומחפשים בו את התשובה. הסיפור יופיע מעל כל שאלה.' },
      ],
      questions: [
        { q: 'איפה מצאה נועה את הגור?', options: ['בגינה', 'ליד שער בית הספר', 'בבית של סבתא'], answer: 1 },
        { q: 'למה הגור רעד?', options: ['כי היה לו קר', 'כי הוא פחד מנועה', 'כי הוא היה רעב'], answer: 0 },
        { q: 'מה עשו נועה ואבא אחר הצהריים?', options: ['קנו אוכל לגור', 'הלכו לווטרינר', 'תלו מודעות ברחוב'], answer: 2 },
        { q: 'למי היה שייך הגור?', options: ['לאמא של נועה', 'לסבתא רחל', 'למורה'], answer: 1 },
        { q: 'איך קראו לגור?', options: ['שוקו', 'נועה', 'רחל'], answer: 0 },
        { q: 'איך הרגישה נועה בסוף הסיפור?', options: ['כועסת', 'מפוחדת', 'קצת עצובה אבל שמחה'], answer: 2 },
      ],
    },
  },
];

export const BUILTIN_TESTS: Test[] = BUILTINS.map((b) => ({
  id: b.id,
  ownerId: 'builtin',
  title: b.content.title,
  subject: b.subject,
  grade: b.grade,
  isPublic: true,
  shareCode: '',
  createdAt: '2026-01-01T00:00:00.000Z',
}));

export function getBuiltinTest(id: string): Test | null {
  const b = BUILTINS.find((x) => x.id === id);
  const meta = BUILTIN_TESTS.find((x) => x.id === id);
  if (!b || !meta) return null;
  return { ...meta, html: buildGameHtml(b.content) };
}

/** Sample game returned by the local demo mode instead of a real AI generation. */
export function buildDemoGame(topic: string, options?: GameOptions): { title: string; subject: Subject; html: string } {
  const content: GameContent = { ...BUILTINS[0].content, ...options, title: `דוגמה: ${topic}`.slice(0, 40) };
  return { title: content.title, subject: 'other', html: buildGameHtml(content) };
}

/** Preview of the sample game, shown by the local demo mode before the parent confirms. */
export function buildDemoPreview(topic: string): GamePreview {
  return {
    title: `דוגמה: ${topic}`.slice(0, 40),
    questions: BUILTINS[0].content.questions.map(({ q, options }) => ({ q, options })),
  };
}
