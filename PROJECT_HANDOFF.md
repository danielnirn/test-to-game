# הצילו, מבחן! (test-to-game): מסמך העברה מלא

המסמך מיועד לסשן Claude חדש, או לכל מי שממשיך את הפרויקט. הוא מתאר את מצב הפרויקט ב-7 בדצמבר 2026, אחרי commit ‏`67562a5`.

---

## 1. מה זה, בשתי שורות

אפליקציית ווב להורים לילדים בכיתות א'–ו'. ההורה מצלם דף עבודה או כותב נושא, Claude בונה ממנו **משחק לימודי בעברית**, וההורה שולח לילד קישור. הילד משחק בלי להתחבר, וההורה מקבל דוח עם מה שכדאי לחזק.

- **כתובת חיה:** https://hatzilu.app (GitHub Pages)
- **ריפו:** https://github.com/danielnirn/test-to-game, ענף `main`. כל push ל-`main` עולה לאוויר.
- **בעלים:** דניאל. הוא כותב בעברית ומעדיף תשובות קצרות בעברית עם המלצה אחת (ראו סעיף 10).

---

## 2. טכנולוגיה

| שכבה | מה משתמשים |
|---|---|
| קליינט | Expo SDK 58, ‏React Native 0.88, ‏React 19.3, ‏Expo Router, ‏react-native-web. בפועל משתמשים רק בגרסת הווב |
| שפה | TypeScript 6 |
| שרת | Supabase: Postgres עם RLS, ‏Auth (התחברות עם Google, ואימייל וסיסמה), ‏Edge Functions ב-Deno |
| AI | Claude דרך Anthropic API, מתוך ה-Edge Function ‏`generate-game`. המודל הוא `claude-opus-5-5`. משחק עולה בערך 0.11$ |
| תשלומים | PayPal (Orders API), דרך ה-Edge Function ‏`paypal`, בשקלים |
| פריסה | GitHub Actions ‏(`.github/workflows/deploy.yml`) מריץ typecheck ובדיקות, ואז `expo export --platform web` ופריסה ל-GitHub Pages |
| בדיקות | jest עם jest-expo: ‏16 קבצים ו-66 בדיקות, בתיקייה `__tests__/` |

**חשוב:** ‏`AGENTS.md` אומר ש-Expo משתנה מגרסה לגרסה. לפני שנוגעים ב-API של Expo צריך לקרוא את התיעוד של v58, ולא לסמוך על הזיכרון. התקנת חבילות נעשית רק עם `npx expo install`.

---

## 3. הרצה ובדיקה

```bash
npm install
npm run web          # expo start --web, port 8081
npx tsc --noEmit     # typecheck
npx expo lint        # lint
npx jest             # tests
```

- **לא להריץ prettier.** הריפו לא מפורמט איתו, והוא משנה קבצים שלמים. כשזה קרה פעם, השינוי בוטל.
- לפני שאומרים "גמרתי" צריך להריץ typecheck, ‏lint ו-jest. כל שירות או לוגיקה חדשה מקבלים spec ב-jest.

### מצב דמו (בלי שרת)

אם ל-`EXPO_PUBLIC_SUPABASE_URL` ול-`EXPO_PUBLIC_SUPABASE_ANON_KEY` אין ערך, האפליקציה רצה ב**מצב דמו** (`src/lib/localStore.ts`):
- הכול נשמר ב-localStorage.
- "יצירה" מחזירה תמיד את משחק הדוגמה "חיבור וחיסור עד 20" (`buildDemoGame`).
- המכסה היא 5 משחקים.

**כך בודקים UI במצב דמו, בלי לגעת ב-production:**
1. מעבירים את `.env.local` זמנית מחוץ לריפו, למשל לתיקיית scratchpad.
2. מפעילים את שרת הפיתוח: `preview_start` עם השם `expo-web`, כפי שמוגדר ב-`.claude/launch.json`, על פורט 8081.
3. ממלאים localStorage:
   ```js
   localStorage.setItem('ttg.welcomed','1');
   localStorage.setItem('ttg.demoUser', JSON.stringify({id:'local',name:'הורה'}));
   // optional: ttg.created='3' (quota used), ttg.installTip='1', ttg.feedbackPrompt='sent'
   ```
4. **תמיד** מחזירים את `.env.local` למקומו ועוצרים את השרת בסוף.

צילומי מסך נעשו עם playwright-core מול Chrome, בגודל 360×740 או 390×844 ובצפיפות פיקסלים 2.

---

## 4. מבנה הקוד

```
src/app/                     ← Expo Router screens
  _layout.tsx                ← AuthProvider, Gate (login redirect), useFitVisibleArea (keyboard / toolbars on mobile web)
  (tabs)/_layout.tsx         ← three tabs: Library / New game / My games. The active tab has a "pill" behind its icon
  (tabs)/index.tsx           ← new game: chat with Claude, grade, vowels, images, example chips, first-time balloon, quota pill
  (tabs)/library.tsx         ← ready-made library: one-row segmented filter, "more info" button
  (tabs)/mine.tsx            ← my games: send to child, play, menu, share code, feedback, home-screen tip
  k/[code].tsx               ← child's page (no login): name → game. Submits an attempt
  play/[id].tsx              ← parent plays a game
  report/[id].tsx            ← parent's report: attempts, per-topic accuracy, hard questions
  shop.tsx                   ← game packs (PayPal)
  login.tsx, new-password.tsx
src/components/
  ui.tsx                     ← design system: colors, font, Button, Icon, Mascot, TestCard, ScreenHeader...
  GamePlayer.web.tsx         ← runs the game in a sandboxed iframe (srcDoc), GamePlayer.tsx = WebView
  FeedbackForm.tsx           ← FeedbackForm / FeedbackSheet / FeedbackGift (2 free games for the first review)
  GameInfoSheet.tsx          ← details sheet for a library game (topics + sample question)
  Welcome.tsx, speakBridge.ts (read-aloud)
src/lib/
  types.ts                   ← Test, Subject, DataStore (interface), TEST_LIMIT=5, GAME_STYLES/THEMES
  store.ts                   ← picks supabaseStore or localStore; loadTest, listLibraryWithBuiltins
  supabaseStore.ts / localStore.ts ← the two DataStore implementations
  gameTemplate.ts            ← game HTML template (STYLE+SCRIPT). Content goes into `var D={...}`
  builtinGames.ts            ← 4 built-in library games + the demo game
  bidi.ts                    ← ltrMath: LTR isolation for math expressions (a copy lives in gameTemplate.ts!)
  report.ts, scores.ts, similar.ts, request.ts, gameInfo.ts, install.ts, packs.ts, feedback.ts, kidLink.ts, offlineGame.ts
supabase/
  migrations/0001..0010      ← schema (see below)
  functions/generate-game    ← chat + game generation with Claude, quota, daily cap
  functions/paypal           ← create/capture order
public/                      ← index.html (customized template), manifest.json (display: browser), icons
marketing/                   ← marketing material (NOT in git, deliberately)
```

### איך נבנה משחק

1. **צ'אט:** ההורה כותב ומצרף עד 4 תמונות. ההודעה הראשונה מקבלת את תוספת הכיתה ואת "מנוקד" דרך `firstRequest`.
2. **משחק דומה:** לפני הקריאה הראשונה ל-AI, `findSimilar` מחפש במאגר משחק דומה. אם נמצא, מוצע לשחק בו, עם האפשרות "ליצור משחק חדש בכל זאת".
3. **תצוגה מקדימה:** ‏`generate-game` עם `confirm=false` מחזיר preview, כלומר רשימת שאלות. זה נספר כ"chat" במכסה היומית.
4. **אישור:** ההורה לוחץ "השאלות טובות · בוחרים עולם", בוחר סוג משחק (adventure, שהוא מסע במפה, או quiz, שהוא שאלון אמריקאי) ועולם (חלל, כדורגל ועוד), ולוחץ "יוצרים את המשחק".
5. **בנייה:** ‏`generate-game` עם `confirm=true` גורם ל-Claude לכתוב **רק תוכן ב-JSON** (‏`GameContent`). הפונקציה שומרת אותו ב-`tests.html` כ-JSON, ו-`storedGameHtml` מרנדר אותו בקליינט דרך התבנית.
   - משחקים ישנים שנוצרו לפני התבניות שמורים כ-HTML מלא.
   - ‏`take_quota` מעלה את `tests_created` רק אם הוא עדיין קטן מ-`test_limit`.
6. **חיבור שנקטע:** אם החיבור נופל בזמן הבנייה (`ConnectionError`), הקליינט מחפש את המשחק החדש ב-listMine במשך דקה, כדי לא לבנות אותו פעמיים.
7. **ברירות מחדל:** משחק חדש הוא `is_public=true`, כלומר נכנס למאגר הכללי, ואפשר להפוך אותו לפרטי מהתפריט ⋮.

### המשחק עצמו (`gameTemplate.ts`)

- **מבנה:** מסך פתיחה, אחריו אפשר "קודם לומדים" (כרטיסי learn), ואז מפת שלבים (ב-adventure), שאלות ומסך סיום.
- **במהלך המשחק:** רמז, הסבר אחרי תשובה נכונה, כוכבים, קונפטי והקראה בקול.
- **סוף המשחק:** בסוף יש קישור ל-hatzilu.app.
- **דיווח:** כל תשובה עוברת ל-`window.reportAnswer`, ומשם נשמרת כ-attempt (‏`submit_attempt`).

---

## 5. מסד הנתונים (Supabase)

**פרויקט:** `cwacdwyrptmehvdiecre`, בכתובת `https://cwacdwyrptmehvdiecre.supabase.co`, בחשבון החינמי. ה-URL וה-publishable key ציבוריים. הם נמצאים ב-`deploy.yml` ובבאנדל.

| טבלה | מה יש בה |
|---|---|
| `profiles` | ‏`tests_created` הוא **מונה** של כל המשחקים שנוצרו אי פעם, ומחיקה לא מורידה אותו. ‏`test_limit` הוא המכסה: 5 כברירת מחדל, ועוד 2 על חוות הדעת הראשונה ועוד מה שנקנה |
| `tests` | המשחקים. ‏`html` מכיל JSON של התוכן, או HTML ישן. בנוסף `share_code`, ‏`is_public`, ‏`style`, ‏`theme`, ‏`grade`, ‏`subject` |
| `test_shares` | שיתוף משחק להורה אחר באמצעות קוד |
| `attempts` | משחקים שילד סיים: שם, ציון ותשובות. ההורה שיצר את המשחק רואה אותם דרך RLS |
| `daily_usage` | מכסה יומית לכל המערכת: ‏`DAILY_GAME_LIMIT=100` ו-`DAILY_CHAT_LIMIT=500` |
| `feedback` | חוות דעת: כוכבים וטקסט |
| `purchases` | הזמנות PayPal |

**פונקציות RPC:**
- `redeem_share`, ‏`take_quota`, ‏`take_daily`
- `game_by_code`, ‏`submit_attempt`
- `credit_purchase`
- `send_feedback`: מחזירה 2 על חוות הדעת הראשונה, ו-0 על כל אחת אחריה

**הרשאות:** הקליינט לא יכול להכניס משחקים ישירות (revoke). רק ה-service role, מתוך ה-function, יוצר משחקים. ההורה יכול לשנות רק את `is_public`.

**מיגרציות:** דניאל מריץ אותן **ידנית** ב-SQL Editor של Supabase. אחרי שכותבים מיגרציה חדשה צריך לבקש ממנו להריץ אותה, ולא לדחוף קוד שתלוי בה לפני שהיא רצה. כל העשר רצו, כולל `0010_feedback_reward`.

**Secrets של ה-Functions:** אלה השמות בלבד. **לעולם לא לבקש את הערכים ולא לטפל בהם:**
- `ANTHROPIC_API_KEY`
- `PAYPAL_CLIENT_ID`, ‏`PAYPAL_CLIENT_SECRET`, ‏`PAYPAL_ENV` (‏`live` או sandbox)
- `APP_URL`
- `DAILY_GAME_LIMIT`, ‏`DAILY_CHAT_LIMIT` (לא חובה)
- `SUPABASE_*`: ‏Supabase מזריק אותם בעצמו

**אימיילים:** אימות כתובת ושחזור סיסמה נשלחים דרך SMTP של Resend, שמוגדר ב-Supabase Auth.

---

## 6. חבילות ותשלום

‏`src/lib/packs.ts`, והעותק שקובע מה באמת מחויב נמצא בפונקציה `paypal`:

| חבילה | משחקים | מחיר |
|---|---|---|
| pack-5 | 5 | ‏9 ₪ |
| pack-15 | 15 | ‏19 ₪ |
| pack-30 | 30 | ‏32 ₪ ("הכי משתלם") |
| pack-60 | 60 | ‏59 ₪ |

**תהליך התשלום:** הקליינט שולח `paypal{action:"create"}`, ההורה עובר לדף התשלום של PayPal וחוזר לאפליקציה, ואז `capture` קורא ל-`credit_purchase`, שמוסיף את המשחקים ל-`test_limit` פעם אחת לכל הזמנה.

---

## 7. פעולות אדמין נפוצות (SQL ב-Supabase)

```sql
-- Raise a user's quota (e.g. a teacher who asked for more, or a feedback reward that was missed)
update public.profiles set test_limit = test_limit + 2
where id = (select id from auth.users where email = 'EMAIL');

-- Daily usage: chats (previews) vs. games
select day, chats, games from public.daily_usage order by day desc limit 14;

-- Sign-ups vs. users who made a game, per day
select (created_at at time zone 'Asia/Jerusalem')::date as day, count(*) as signups,
       count(*) filter (where tests_created > 0) as made_game
from public.profiles group by 1 order by 1 desc limit 14;

-- Feedback
select rating, text, created_at from public.feedback order by created_at desc;
```

**נתונים שנמדדו (6 בדצמבר 2026):**
- בשבוע האחרון נרשמו 31 אנשים, ו-16 מהם יצרו משחק.
- בממוצע יש בערך 2.3 שיחות לכל משחק.
- המסקנה: הנטישה קורה עוד לפני ההודעה הראשונה, כלומר זו בעיית "הדף הריק". בעקבות זה נוספו דוגמאות בלחיצה אחת ובלון למי שנכנס בפעם הראשונה. כדאי למדוד שוב בעוד כמה ימים.

**המלצה שניתנה:** לא להגדיל את מכסת החינם לפני שבודקים את הנתונים.

---

## 8. פרטים עדינים שחשוב להכיר

- **כיווניות (Bidi):** ‏`ltrMath` עוטף ביטויים מתמטיים, סדרות מספרים, שברים ושעות ב-U+2066/U+2069, ומחליף רווחים ב-U+00A0 כדי שהביטוי לא יישבר בין שורות.
  - **יש לו עותק** בתוך `gameTemplate.ts`, כמחרוזת עם escapes. כל שינוי צריך להיעשות בשני המקומות.
  - בדיקת השוויון בין העותקים נמצאת ב-`__tests__/gameTemplate.test.ts`.
- **ווב בטלפון:** ‏`useFitVisibleArea` ב-`_layout.tsx` נותן ל-#root גובה מדוד **רק כשהמקלדת פתוחה**. אחרת הוא משאיר את הגובה ריק, כלומר 100% מה-CSS.
  - הוא מקשיב גם ל-`focusout` (מודד שוב אחרי 400ms) ול-`window.resize`.
  - כל זה נכתב בשביל Chrome באייפון. **התיקון האחרון, הרווח שהופיע מתחת לסרגל התחתון בזמן גלילה, עוד לא נבדק במכשיר אמיתי.**
- **מאפיינים שלא עובדים בווב:** ‏`tabBarItemStyle` ו-`tabBarActiveBackgroundColor` לא עובדים שם, ולכן ה-pill מאחורי האייקון ממומש כ-View.
- **‏`public/manifest.json` עם `display: "browser"`:** הוחלט כך בכוונה. מצב standalone באייפון שובר התחברות ואחסון.
  - ההסבר "הוספה למסך הבית" נמצא ב-`install.ts`, ומבדיל בין iOS, ‏Android ודפדפן שבתוך אפליקציה (פייסבוק, וואטסאפ).
- **לחיצות בבדיקות:** המשחק רץ ב-iframe עם sandbox. בעמוד `/k/[code]`, לחיצה של playwright לא מגיעה ל-iframe, ולכן לוחצים דרך `el.click()` מתוך ה-frame.
- **חוות דעת:** ‏`FeedbackGift` נעלם אחרי שליחה (‏`ttg.feedbackPrompt='sent'`). ‏`onSent` נקרא רק כשהחלון נסגר, כדי שה"תודה" לא תיעלם.
- **‏`hideUnplayed`:** במאגר לא מציגים את התווית "עוד לא שיחקו". ב"המשחקים שלי" מציגים ציון גם ממשחקים שילד שיחק דרך קישור (‏`withReported`).

---

## 9. שיווק (`marketing/`, לא ב-git)

התיקייה נשארת **בכוונה** מחוץ ל-git: לא לעשות לה commit.

| קבצים | מה יש |
|---|---|
| `hatzilu-profile.png`, ‏`hatzilu-cover.png`, ‏`hatzilu-facebook-cover.png`, ‏`hatzilu-poster*.png`, ‏`hatzilu-free-*.png` | ערכת רשתות חברתיות |
| `hatzilu-poster-link.png` | פוסטר עם הכתובת `https://hatzilu.app` וקוד QR (נבדק שהוא נסרק) |
| `hatzilu-ad-15s.mp4`, ‏`hatzilu-ad-24s.mp4`, ‏`hatzilu-feature-*.mp4`, ‏`hatzilu-quiz-*.mp4`, ‏`hatzilu-free-start.mp4` | סרטונים קודמים |
| `hatzilu-demo-50s.mp4` | סרטון הדמו החדש, צעד אחרי צעד, בלי סאונד, למודעות בפייסבוק |
| `hatzilu-demo-narration.md` | תסריט הקריינות של סרטון הדמו, לפי זמנים |
| `social-kit.md` | טקסטים לפייסבוק ולאינסטגרם |
| `preview-*.png` | צילומי מסך מהשינויים האחרונים |

**איך נבנו הסרטונים:**
1. playwright מקליט את האפליקציה במצב דמו, כצילום מסך בכל פריים עם חותמת זמן.
2. ‏`ad.html` עם פונקציה `render(t)` מרכיב את הפריימים בתוך מסגרת של טלפון, עם כיתובים, סימוני לחיצה ותווית "⏩ מריצים קדימה".
3. ‏`frames.js` מייצא JPEG לכל פריים, ו-`encode.swift` (‏AVFoundation) מקודד אותם ל-MP4 בגודל 1080×1920. במחשב אין ffmpeg.

הכלים האלה נשמרו בתיקיות scratchpad זמניות (`/private/tmp/...`), ו**ייתכן שכבר נמחקו**. אפשר לבנות אותם מחדש לפי התיאור כאן.

**כללי שיווק:**
- לא להמציא המלצות או נתונים.
- "5 משחקים ראשונים בחינם" נכון, כי `TEST_LIMIT=5`.

---

## 10. כללי עבודה עם דניאל

- **תקשורת:** תשובות **קצרות, בעברית**, עם **המלצה אחת**, או לכל היותר שתי אפשרויות שאחת מהן מומלצת.
  - אם משהו לא ברור, שואלים שאלה ממוקדת אחת.
  - לא לנחש את המגדר של דניאל.
- **קוד:** השינוי הקטן ביותר שפותר את הבעיה. לא לעשות refactor, ולא לשנות שמות או פורמט של דברים שלא קשורים לבקשה. אם רואים בעיה מחוץ להיקף, מציעים אותה ולא מתקנים.
- **שינויים ב-UI:** בודקים במצב דמו, מצלמים מסך ושולחים לדניאל לפני הדחיפה.
- **Git:**
  - עובדים ישירות על `main`. זה הסטנדרט בפרויקט הזה, ו-`main` הוא ענף הפריסה.
  - **דוחפים רק אחרי אישור מפורש**, כמו "כן, לדחוף" או "תדחוף".
  - הודעת commit באנגלית, שמתארת מה השתנה מנקודת המבט של המשתמש.
  - לא עושים commit ל-`marketing/` ולא ל-`.env.local`.
- **אבטחה:**
  - **לעולם לא** לבקש או לטפל במפתחות האלה: service_role או secret key של Supabase, סיסמת מסד הנתונים, ה-secret של Google OAuth, מפתח Anthropic, ה-Client Secret של PayPal ומפתח Resend.
  - לא ליצור חשבונות אמיתיים, לא לבצע רכישות ולא לשלוח אימיילים מול ה-backend של production.
  - לא לשלוח את האימייל של המשתמש לשירותים חיצוניים.
  - משתמשים רק ב-registry הציבורי של npm.

---

## 11. משימות פתוחות

1. **בדיקה באייפון (Chrome):**
   - שאין רווח מתחת לסרגל התחתון בזמן גלילה בצ'אט.
   - שהסרגל חוזר למקומו אחרי שהמקלדת נסגרת.
   - שהמתנה על חוות הדעת הראשונה (2 משחקים) מתקבלת.
   - שאייקון מסך הבית תקין.
2. **מדידה חוזרת בעוד כמה ימים:** כמה מהנרשמים יוצרים משחק (השאילתה בסעיף 7), אחרי הדוגמאות והבלון.
3. **מורים:** מורים שמבקשים עוד משחקים מקבלים העלאה ידנית של `test_limit`.
4. **רעיונות שעלו ולא בוצעו:**
   - ‏`assets/icon.png` הוא עדיין אייקון ברירת המחדל של Expo. בווב משתמשים באייקונים מ-`public/`, שנעשו מהינשוף.
   - אפליקציה בחנויות (App Store ו-Google Play) דרך EAS. כרגע יש הסבר על הוספה למסך הבית.
   - הקטנת הגופן בשורת הסינון במסכים צרים מ-340px. לא נחוץ כרגע.

---

## 12. היסטוריה קצרה (commits אחרונים)

```
67562a5 Make buying, browsing and starting games clearer   ← shop button, library filter, more info, books icon, tab-bar gap
ad30772 Help new parents start their first game              ← example chips + balloon
6351fa7 Make leaving a review clear and pleasant
61e1ec4 Give 2 games for the first review and explain adding to the home screen
36702c3 Make the tab bar read as buttons and keep it in place after typing
02717ea Show no "not played yet" badge in the library
71bfd71 Show the score of games a child played from a link
04d12fd Keep math exercises and number sequences whole in questions
60d8494 Let parents ask for a vowelized game
6eaa34c Reset a forgotten password by email
e899bf7 Sign in with email and password, with a confirmed address
56fd3b7 Buy game packs with PayPal
```

ההיסטוריה המלאה: `git log --oneline` (44 commits).
