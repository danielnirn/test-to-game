import { ltrMath } from '../src/lib/bidi';

describe('ltrMath', () => {
  it('isolates math expressions so they are not reversed or broken in Hebrew text', () => {
    expect(ltrMath('8 + 5 = ?')).toBe('⁦8\u00A0+\u00A05\u00A0=\u00A0?⁩');
    expect(ltrMath('קודם משלימים: 8 + 2 = 10')).toBe('קודם משלימים: ⁦8\u00A0+\u00A02\u00A0=\u00A010⁩');
  });

  it('accepts the math minus sign and the en dash, not only the hyphen', () => {
    expect(ltrMath('13 − 5 = ?')).toBe('\u206613\u00A0−\u00A05\u00A0=\u00A0?\u2069');
    expect(ltrMath('9 – 4 = 5')).toBe('\u20669\u00A0–\u00A04\u00A0=\u00A05\u2069');
  });

  it('keeps numbers with thousands separators and decimals whole', () => {
    expect(ltrMath('7,000')).toBe('\u20667,000\u2069');
    expect(ltrMath('3,000 + ?,000 = 7,000')).toBe('\u20663,000\u00A0+\u00A0?,000\u00A0=\u00A07,000\u2069');
    expect(ltrMath('כמה מאות יש ב-1,000?')).toBe('כמה מאות יש ב-\u20661,000\u2069?');
    expect(ltrMath('השלימו: 1,500, 2,000')).toBe('השלימו: \u20661,500\u2069, \u20662,000\u2069');
    expect(ltrMath('2.5 + 1.5 = 4')).toBe('\u20662.5\u00A0+\u00A01.5\u00A0=\u00A04\u2069');
  });

  it('reads division with ":", "·", fractions, times, negatives and blanks left-to-right', () => {
    const I = (t: string) => `\u2066${t.replace(/ /g, '\u00A0')}\u2069`;
    expect(ltrMath('12 : 3 = ?')).toBe(I('12 : 3 = ?'));
    expect(ltrMath('4 · 6 = ?')).toBe(I('4 · 6 = ?'));
    expect(ltrMath('1/2 + 1/4 = ?')).toBe(I('1/2 + 1/4 = ?'));
    expect(ltrMath('השעה 8:30')).toBe(`השעה ${I('8:30')}`);
    expect(ltrMath('5 − 8 = -3')).toBe(I('5 − 8 = -3'));
    expect(ltrMath('__ + 4 = 9')).toBe(I('__ + 4 = 9'));
    expect(ltrMath('4 + ___ = 9')).toBe(I('4 + ___ = 9'));
    expect(ltrMath('□ × 3 = 12')).toBe(I('□ × 3 = 12'));
  });

  it('leaves a sentence colon alone', () => {
    expect(ltrMath('שאלה 3: כמה נשארו?')).toBe('שאלה 3: כמה נשארו?');
  });

  it('reads a sequence of numbers left-to-right, on one line', () => {
    expect(ltrMath('השלימו את הסדרה: 2,450, 2,500, 2,550, ___')).toBe(
      'השלימו את הסדרה: \u20662,450,\u00A02,500,\u00A02,550,\u00A0___\u2069',
    );
    expect(ltrMath('ספרו: 1, 2, 3')).toBe('ספרו: \u20661,\u00A02,\u00A03\u2069');
    expect(ltrMath('מה הבא? 2, 4, 6, ?')).toBe('מה הבא? \u20662,\u00A04,\u00A06,\u00A0?\u2069');
  });

  it('treats a question mark between operators as the unknown', () => {
    expect(ltrMath('השלימו: 2 × ? = 10')).toBe('השלימו: \u20662\u00A0×\u00A0?\u00A0=\u00A010\u2069');
  });

  it('leaves plain text and single digits alone', () => {
    expect(ltrMath('היו 3 תפוחים')).toBe('היו 3 תפוחים');
    expect(ltrMath('שלום')).toBe('שלום');
  });

  it('does not pull a sentence question mark into the expression', () => {
    expect(ltrMath('איזה מספר משלים את 6 ל-10?')).toBe('איזה מספר משלים את 6 ל-\u206610\u2069?');
  });

  it('keeps a sentence colon and a prefix hyphen out of the math', () => {
    expect(ltrMath('קודם משלימים ל-10: 8 + 2 = 10')).toBe('קודם משלימים ל-⁦10⁩: ⁦8 + 2 = 10⁩');
    expect(ltrMath('עוד 3: 5, 6, 7')).toBe('עוד 3: ⁦5, 6, 7⁩');
    expect(ltrMath('ב-5 + 3')).toBe('ב-⁦5 + 3⁩');
  });

  it('still reads spaced or tight division, times and negative numbers as math', () => {
    expect(ltrMath('8 : 2 = 4')).toBe('⁦8 : 2 = 4⁩');
    expect(ltrMath('8:30')).toBe('⁦8:30⁩');
    expect(ltrMath('-3 + 5 = 2')).toBe('⁦-3 + 5 = 2⁩');
  });

  it('reads a comma list of exercises as one left-to-right run', () => {
    expect(ltrMath('זוגות: 1+9, 2+8, 3+7')).toBe('זוגות: ⁦1+9, 2+8, 3+7⁩');
  });

  it('keeps a lone negative number in one piece, minus on the left', () => {
    expect(ltrMath('-3')).toBe('⁦-3⁩');
    expect(ltrMath('-3 נמצא שמאלה יותר, ולכן הוא קטן יותר מ--1.')).toBe('⁦-3⁩ נמצא שמאלה יותר, ולכן הוא קטן יותר מ-⁦-1⁩.');
    expect(ltrMath('קטן מ-−1')).toBe('קטן מ-⁦−1⁩');
    expect(ltrMath('ב-5 ימים')).toBe('ב-⁦5⁩ ימים');
  });
});
