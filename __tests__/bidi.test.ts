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
