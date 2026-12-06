/** How to add the site to the home screen on this phone, or null where there is nothing to explain. */
export type InstallSteps = 'ios' | 'android' | 'inApp';

export function installSteps(userAgent: string, standalone: boolean): InstallSteps | null {
  if (standalone) return null;
  // Facebook, Instagram and WhatsApp open links in their own browser, which cannot add to the home screen.
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp/i.test(userAgent)) return 'inApp';
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return null;
}

export const INSTALL_TEXT: Record<InstallSteps, string> = {
  ios: 'לחצו על כפתור השיתוף (ריבוע עם חץ למעלה), גללו מטה ובחרו "הוספה למסך הבית".',
  android: 'לחצו על התפריט ⋮ בפינה העליונה ובחרו "הוספה למסך הבית" או "התקנת אפליקציה".',
  inApp: 'פתחו את hatzilu.app בדפדפן (Safari או Chrome), ומשם הוסיפו אותו למסך הבית.',
};
