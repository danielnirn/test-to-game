jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

import { appleFullName } from '../src/lib/appleSignIn';
import { PACKS, paysWithApple } from '../src/lib/packs';

// Jest runs from the project folder; these files are read as plain text, not compiled with the app.
const { readFileSync } = require('fs') as { readFileSync(path: string, encoding: 'utf8'): string };

describe('App Store rules', () => {
  it('sells packs through Apple on iPhone and iPad, and through PayPal elsewhere', () => {
    expect(paysWithApple('ios')).toBe(true);
    expect(paysWithApple('android')).toBe(false);
    expect(paysWithApple('web')).toBe(false);
  });

  it('credits on the server exactly the Apple products the shop sells', () => {
    const fn = readFileSync('supabase/functions/apple-purchase/index.ts', 'utf8');
    const credited = [...fn.matchAll(/"(com\.testtogame\.app\.games\d+)": \{ pack: "(pack-\d+)", tests: (\d+) \}/g)].map((m) => ({
      appleProductId: m[1],
      id: m[2],
      tests: +m[3],
    }));
    expect(credited).toEqual(PACKS.map(({ appleProductId, id, tests }) => ({ appleProductId, id, tests })));
  });

  it('credits an Apple purchase only to its buyer, after asking Apple, and finishes it only after crediting', () => {
    const fn = readFileSync('supabase/functions/apple-purchase/index.ts', 'utf8');
    expect(fn).toContain('/inApps/v1/transactions/');
    expect(fn).toContain('tx.appAccountToken.toLowerCase() === user.id.toLowerCase()');
    expect(fn).toContain('credit_purchase');
    const app = readFileSync('src/lib/applePurchases.ts', 'utf8');
    const handle = app.slice(app.indexOf('async function handle('));
    expect(handle.indexOf('await credit(')).toBeLessThan(handle.indexOf('finishTransaction('));
    expect(app).toContain('appAccountToken: userId');
  });

  it('turns on Sign in with Apple in the app config', () => {
    const { expo } = JSON.parse(readFileSync('app.json', 'utf8'));
    expect(expo.ios.usesAppleSignIn).toBe(true);
    expect(expo.plugins).toContain('expo-apple-authentication');
  });

  it('deletes the account of the parent who asks, taken from their session only', () => {
    const fn = readFileSync('supabase/functions/delete-account/index.ts', 'utf8');
    expect(fn).toContain('auth.getUser()');
    expect(fn).toContain('auth.admin.deleteUser(user.id)');
    expect(fn).not.toMatch(/body\??\.(user|id)/);
  });
});

describe('the name Apple shares', () => {
  it('joins the given and family names', () => {
    expect(appleFullName({ givenName: 'דנה', familyName: 'כהן' })).toBe('דנה כהן');
  });

  it('keeps whichever part is there', () => {
    expect(appleFullName({ givenName: 'דנה', familyName: null })).toBe('דנה');
    expect(appleFullName({ givenName: '  ', familyName: 'כהן' })).toBe('כהן');
  });

  it('is null when Apple sends no name (every sign-in after the first)', () => {
    expect(appleFullName(null)).toBeNull();
    expect(appleFullName({ givenName: null, familyName: null })).toBeNull();
  });
});

describe('privacy policy', () => {
  const { POLICY, PRIVACY_EMAIL } = require('../src/lib/privacyPolicy') as typeof import('../src/lib/privacyPolicy');
  const all = JSON.stringify(POLICY);
  const mine = readFileSync('src/app/(tabs)/mine.tsx', 'utf8');

  it('gives a contact address', () => {
    expect(PRIVACY_EMAIL).toMatch(/^[^@\s]+@[^@\s]+\.[a-z]+$/);
    expect(all).toContain(PRIVACY_EMAIL);
  });

  it('names the buttons the app really has', () => {
    for (const label of ['מחיקת החשבון', 'פרסום במאגר הכללי']) {
      expect(all).toContain(label);
      expect(mine).toContain(label);
    }
  });

  it('opens without signing in', () => {
    expect(readFileSync('src/app/_layout.tsx', 'utf8')).toContain("segments[0] === 'privacy'");
  });

  it('says new games stay private until published, as the server does', () => {
    expect(readFileSync('supabase/functions/generate-game/index.ts', 'utf8')).toContain('is_public: false');
    expect(all).toContain('משחק חדש הוא פרטי');
  });
});

describe('permission to send to the AI', () => {
  const { createAiConsent } = require('../src/lib/aiConsent') as typeof import('../src/lib/aiConsent');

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

  it('is asked before the new-game screen sends anything', () => {
    const screen = readFileSync('src/app/(tabs)/index.tsx', 'utf8');
    const send = screen.slice(screen.indexOf('function send('));
    expect(send.indexOf('setConsentFor(')).toBeGreaterThan(-1);
    // The consent check comes before the request is built and sent.
    expect(send.indexOf('setConsentFor(')).toBeLessThan(send.indexOf('ask('));
  });

  it('tells the parent what is sent, to whom, and why', () => {
    const { AI_CONSENT_POINTS } = require('../src/components/AiConsentSheet') as typeof import('../src/components/AiConsentSheet');
    expect(AI_CONSENT_POINTS.map(([label]) => label)).toEqual(['מה נשלח', 'למי', 'למה']);
    expect(JSON.stringify(AI_CONSENT_POINTS)).toContain('Anthropic');
  });
});

describe('reporting library games', () => {
  const migration = readFileSync('supabase/migrations/0011_reports_and_blocks.sql', 'utf8');

  it('lets parents report and block only as themselves', () => {
    expect(migration).toContain('reporter_id = auth.uid()');
    expect(migration).toContain('blocker_id = auth.uid()');
    expect(migration).toMatch(/enable row level security/g);
  });

  it('takes a game out of the library after enough reports, and keeps it out', () => {
    expect(migration).toContain('reports_to_remove constant int := 3');
    expect(migration).toContain('is_public = false, removed_by_reports = true');
    expect(migration).toContain('before update of is_public on public.tests');
  });
});

describe('help page', () => {
  const { SUPPORT, SUPPORT_EMAIL } = require('../src/lib/supportPage') as typeof import('../src/lib/supportPage');
  const all = JSON.stringify(SUPPORT);
  const screens = ['src/app/(tabs)/mine.tsx', 'src/app/(tabs)/library.tsx', 'src/components/GameInfoSheet.tsx'].map((f) => readFileSync(f, 'utf8')).join('\n');

  it('gives the contact address', () => {
    expect(all).toContain(SUPPORT_EMAIL);
  });

  it('names the buttons the app really has', () => {
    for (const label of ['מידע נוסף', 'דיווח על המשחק', 'הסתרת המשחקים של ההורה הזה', 'שליחה לילד', 'צפייה בדוח תוצאות', 'מחיקת החשבון']) {
      expect(all).toContain(label);
      expect(screens).toContain(label);
    }
  });

  it('says nothing about buying, since the iPhone app shows it too', () => {
    expect(all).not.toMatch(/קנ|לרכוש|רכישה|תשלום|₪|PayPal|חבילה/);
  });

  it('opens without signing in', () => {
    expect(readFileSync('src/app/_layout.tsx', 'utf8')).toContain("segments[0] === 'support'");
  });
});
