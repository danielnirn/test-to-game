import { installSteps } from '../src/lib/install';

const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE_FACEBOOK = `${IPHONE_SAFARI} [FBAN/FBIOS;FBAV/450.0]`;
const DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('installSteps', () => {
  it('explains the share button on an iPhone, in Safari or Chrome', () => {
    expect(installSteps(IPHONE_SAFARI, false)).toBe('ios');
    expect(installSteps(IPHONE_CHROME, false)).toBe('ios');
  });

  it('explains the menu on Android', () => {
    expect(installSteps(ANDROID, false)).toBe('android');
  });

  it('sends people in a social app to a real browser first', () => {
    expect(installSteps(IPHONE_FACEBOOK, false)).toBe('inApp');
  });

  it('says nothing on a computer or once the site opens from the home screen', () => {
    expect(installSteps(DESKTOP, false)).toBeNull();
    expect(installSteps(IPHONE_SAFARI, true)).toBeNull();
  });
});
