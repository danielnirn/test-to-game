jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { AI_CONSENT_POINTS } from '../src/components/AiConsentSheet';
import { createAiConsent } from '../src/lib/aiConsent';
import { POLICY, PRIVACY_EMAIL } from '../src/lib/privacyPolicy';
import { SUPPORT, SUPPORT_EMAIL } from '../src/lib/supportPage';

// Jest runs from the project folder; these files are read as plain text, not compiled with the app.
const { readFileSync } = require('fs') as { readFileSync(path: string, encoding: 'utf8'): string };
const read = (path: string) => readFileSync(path, 'utf8');

const policy = JSON.stringify(POLICY).replace(/\\"/g, '"');
const support = JSON.stringify(SUPPORT).replace(/\\"/g, '"');
const mine = read('src/app/(tabs)/mine.tsx');
const screens = [mine, read('src/app/(tabs)/library.tsx'), read('src/components/GameInfoSheet.tsx'), read('src/components/ui.tsx')].join('\n');

describe('privacy policy', () => {
  it('gives a contact address', () => {
    expect(PRIVACY_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(policy).toContain(PRIVACY_EMAIL);
  });

  it('names the buttons the app really has', () => {
    for (const label of ['מחיקת החשבון', 'מחיקת המשחקים והמידע שלי', 'פרסום במאגר הכללי', 'ביטול ההסכמה לשליחה לבינה מלאכותית']) {
      expect(policy).toContain(label);
      expect(mine).toContain(label);
    }
  });

  it('tells about guests and about counting visits', () => {
    expect(policy).toContain('חשבון אורח');
    expect(policy).toContain('אילו מסכים פתחתם');
  });

  it('says new games stay private until published, as the server does', () => {
    expect(read('supabase/functions/generate-game/index.ts')).toContain('is_public: false');
    expect(policy).toContain('משחק חדש הוא פרטי');
  });

  it('names Apple only once the app offers it', () => {
    expect(/Apple/.test(policy)).toBe(/signInWithApple/.test(read('src/lib/auth.tsx')));
  });
});

describe('help page', () => {
  it('gives the contact address', () => {
    expect(support).toContain(SUPPORT_EMAIL);
  });

  it('names the buttons the app really has', () => {
    for (const label of ['מידע נוסף', 'דיווח על המשחק', 'הסתרת המשחקים של ההורה הזה', 'שליחה לילד', 'דוח תוצאות', 'מחיקת החשבון']) {
      expect(support).toContain(label);
      expect(screens).toContain(label);
    }
  });

  it('says nothing about buying, since the iPhone app will show it too', () => {
    expect(support).not.toMatch(/קנ|לרכוש|רכישה|תשלום|₪|PayPal|חבילה/);
  });
});

it('opens the policy and the help page without signing in', () => {
  const layout = read('src/app/_layout.tsx');
  expect(layout).toContain("segments[0] === 'privacy'");
  expect(layout).toContain("segments[0] === 'support'");
});

describe('permission to send to the AI', () => {
  it('is not given until the parent agrees, and can be taken back', async () => {
    const map = new Map<string, string>();
    const consent = createAiConsent({
      getItem: async (k) => map.get(k) ?? null,
      setItem: async (k, v) => void map.set(k, v),
      removeItem: async (k) => void map.delete(k),
    });
    expect(await consent.granted()).toBe(false);
    await consent.grant();
    expect(await consent.granted()).toBe(true);
    await consent.withdraw();
    expect(await consent.granted()).toBe(false);
  });

  it('is asked by every button that sends something to the AI', () => {
    const screen = read('src/app/(tabs)/index.tsx');
    const handlers = screen.split('\n').filter((line) => /onPress=.*\b(send|ask|createAnyway)\b/.test(line));
    expect(handlers).toHaveLength(4);
    for (const line of handlers) expect(line).toContain('withConsent(');
    expect(screen).toContain('withConsent(() => ask([...bubbles');
  });

  it('tells the parent what is sent, to whom, and why', () => {
    expect(AI_CONSENT_POINTS.map(([label]) => label)).toEqual(['מה נשלח', 'למי', 'למה']);
    expect(JSON.stringify(AI_CONSENT_POINTS)).toContain('Anthropic');
  });
});

it('deletes the account of whoever asks, taken from their session only', () => {
  const fn = read('supabase/functions/delete-account/index.ts');
  expect(fn).toContain('auth.getUser()');
  expect(fn).toContain('auth.admin.deleteUser(user.id)');
  expect(fn).not.toMatch(/body\??\.(user|id)/);
});
