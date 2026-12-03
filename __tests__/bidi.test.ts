import { ltrMath } from '../src/lib/bidi';

describe('ltrMath', () => {
  it('isolates math expressions so they are not reversed in Hebrew text', () => {
    expect(ltrMath('8 + 5 = ?')).toBe('⁦8 + 5 = ?⁩');
    expect(ltrMath('קודם משלימים: 8 + 2 = 10')).toBe('קודם משלימים: ⁦8 + 2 = 10⁩');
  });

  it('accepts the math minus sign and the en dash, not only the hyphen', () => {
    expect(ltrMath('13 − 5 = ?')).toBe('\u206613 − 5 = ?\u2069');
    expect(ltrMath('9 – 4 = 5')).toBe('\u20669 – 4 = 5\u2069');
  });

  it('keeps numbers with thousands separators and decimals whole', () => {
    expect(ltrMath('7,000')).toBe('\u20667,000\u2069');
    expect(ltrMath('3,000 + ?,000 = 7,000')).toBe('\u20663,000 + ?,000 = 7,000\u2069');
    expect(ltrMath('כמה מאות יש ב-1,000?')).toBe('כמה מאות יש ב-\u20661,000\u2069?');
    expect(ltrMath('השלימו: 1,500, 2,000, ___')).toBe('השלימו: \u20661,500\u2069, \u20662,000\u2069, ___');
    expect(ltrMath('2.5 + 1.5 = 4')).toBe('\u20662.5 + 1.5 = 4\u2069');
  });

  it('reads division with ":", "·", fractions, times, negatives and blanks left-to-right', () => {
    const I = (t: string) => `\u2066${t}\u2069`;
    expect(ltrMath('12 : 3 = ?')).toBe(I('12 : 3 = ?'));
    expect(ltrMath('4 · 6 = ?')).toBe(I('4 · 6 = ?'));
    expect(ltrMath('1/2 + 1/4 = ?')).toBe(I('1/2 + 1/4 = ?'));
    expect(ltrMath('השעה 8:30')).toBe(`השעה ${I('8:30')}`);
    expect(ltrMath('5 − 8 = -3')).toBe(I('5 − 8 = -3'));
    expect(ltrMath('__ + 4 = 9')).toBe(I('__ + 4 = 9'));
    expect(ltrMath('4 + ___ = 9')).toBe(I('4 + ___ = 9'));
    expect(ltrMath('□ × 3 = 12')).toBe(I('□ × 3 = 12'));
  });

  it('leaves a sentence colon and a list after it alone', () => {
    expect(ltrMath('ספרו: 1, 2, 3')).toBe('ספרו: 1, 2, 3');
    expect(ltrMath('שאלה 3: כמה נשארו?')).toBe('שאלה 3: כמה נשארו?');
  });

  it('treats a question mark between operators as the unknown', () => {
    expect(ltrMath('השלימו: 2 × ? = 10')).toBe('השלימו: \u20662 × ? = 10\u2069');
  });

  it('leaves plain text and single digits alone', () => {
    expect(ltrMath('היו 3 תפוחים')).toBe('היו 3 תפוחים');
    expect(ltrMath('שלום')).toBe('שלום');
  });

  it('does not pull a sentence question mark into the expression', () => {
    expect(ltrMath('איזה מספר משלים את 6 ל-10?')).toBe('איזה מספר משלים את 6 ל-\u206610\u2069?');
  });
});
