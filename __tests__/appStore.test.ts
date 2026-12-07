import { appleFullName } from '../src/lib/appleSignIn';
import { canBuyPacks } from '../src/lib/packs';

// Jest runs from the project folder; these files are read as plain text, not compiled with the app.
const { readFileSync } = require('fs') as { readFileSync(path: string, encoding: 'utf8'): string };

describe('App Store rules', () => {
  it('sells packs on Android and the web, but not on iPhone and iPad', () => {
    expect(canBuyPacks('ios')).toBe(false);
    expect(canBuyPacks('android')).toBe(true);
    expect(canBuyPacks('web')).toBe(true);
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
