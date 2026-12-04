/** What a parent sees when signing in or signing up with email and password fails. */
export function authErrorText(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  switch (code) {
    case 'invalid_credentials':
      return 'המייל או הסיסמה לא נכונים';
    case 'user_already_exists':
    case 'email_exists':
      return 'כבר יש חשבון עם המייל הזה. נסו להתחבר.';
    case 'weak_password':
      return 'הסיסמה קצרה מדי. צריך לפחות 6 תווים.';
    case 'validation_failed':
    case 'email_address_invalid':
      return 'כתובת המייל לא תקינה';
    case 'same_password':
      return 'זו הסיסמה הקודמת. בחרו סיסמה אחרת.';
    case 'email_not_confirmed':
      return 'עוד לא אישרתם את המייל. לחצו על הקישור במייל ששלחנו לכם.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.';
    default:
      return 'ההתחברות נכשלה, נסו שוב';
  }
}
