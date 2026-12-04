import { authErrorText } from '../src/lib/authErrors';

describe('email sign-in errors', () => {
  it('tells the parent what went wrong in Hebrew', () => {
    expect(authErrorText({ code: 'invalid_credentials' })).toBe('המייל או הסיסמה לא נכונים');
    expect(authErrorText({ code: 'user_already_exists' })).toContain('כבר יש חשבון');
    expect(authErrorText({ code: 'weak_password' })).toContain('6 תווים');
    expect(authErrorText({ code: 'same_password' })).toContain('הסיסמה הקודמת');
  });

  it('falls back to a general message for anything else', () => {
    expect(authErrorText(new Error('network'))).toBe('ההתחברות נכשלה, נסו שוב');
    expect(authErrorText(null)).toBe('ההתחברות נכשלה, נסו שוב');
  });
});
