# הצילו, מבחן! (test-to-game)

אפליקציה להורים: מתארים או מצלמים את חומר המבחן, ומקבלים משחקון לימודי (קטע למידה + מבחן אינטראקטיבי) שהילד משחק בו בתוך האפליקציה.

- **יצירת משחקון**: צ'אט עם טקסט ותמונות. 3 משחקונים חינם להורה חדש; המכסה נשמרת לכל הורה ב-`profiles.test_limit`.
- **המבחנים שלי**: המשחקונים שיצרתם, שיתוף להורה אחר בקוד שיתוף, והוספה למאגר הכללי.
- **מאגר מוכן**: משחקונים בסיסיים (שפה, חשבון, אנגלית, הבנת הנקרא) ומשחקונים שהורים פרסמו.

## הרצה

```bash
npm install
npm run web        # או: npx expo start
npm test && npm run lint && npm run typecheck
```

בלי הגדרות שרת האפליקציה רצה ב**מצב דמו**: הנתונים נשמרים במכשיר, ויצירת משחקון מחזירה משחקון לדוגמה.

## חיבור לשרת (Supabase + Claude)

1. צרו פרויקט ב-Supabase והריצו את `supabase/migrations/0001_init.sql` (SQL editor או `supabase db push`).
2. הפעילו את ספק Google תחת Authentication → Providers, והוסיפו ל-Redirect URLs את `testtogame://auth-callback` ואת כתובת הווב.
3. פרסו את הפונקציה והגדירו את מפתח ה-AI:
   ```bash
   supabase functions deploy generate-game
   supabase secrets set ANTHROPIC_API_KEY=...
   ```
4. העתיקו את `.env.example` ל-`.env.local` ומלאו `EXPO_PUBLIC_SUPABASE_URL` ו-`EXPO_PUBLIC_SUPABASE_ANON_KEY`.

## מבנה

- `src/app` – מסכים (Expo Router). `src/lib/store.ts` – שכבת הנתונים היחידה (Supabase או דמו מקומי).
- `src/components/GamePlayer*` – מריץ את ה-HTML של המשחקון ב-WebView/iframe מבודד. המשחקונים מקבלים `window.speak(text, lang)` להקראה.
- `supabase/functions/generate-game` – יוצר את המשחקון עם Claude, אוכף את המכסה ושומר אותו.
