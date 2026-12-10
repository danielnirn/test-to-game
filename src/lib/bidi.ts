/**
 * Math reads left-to-right even inside Hebrew text. Wraps every expression such as
 * "8 + 5 = ?" in Unicode LTR isolates, so right-to-left text does not show it reversed.
 */
export function ltrMath(text: string): string {
  // An expression is operands joined by operators. An operand is a number (maybe negative), "?"
  // or a blank ("___", "□") for the unknown; "7,000" and "2.5" are one number and "?,000" one
  // unknown, so they are never split apart. Operators include the ones Israeli schools use: ":"
  // for division (spaced the same on both sides, "8 : 2" or "8:2", since in "ל-10: 8 + 2" it is
  // the sentence's colon) and "·" for multiplication, fractions with "/", and times such as 8:30 read the
  // same way. A lone multi-digit or negative number ("-3") is isolated too. A sentence's own question mark is
  // never an operand. A sequence of three or more numbers, blanks or exercises
  // ("2,450, 2,500, ___", "1+9, 2+8, 3+7") reads left-to-right as a whole, so its commas are
  // not flipped to the wrong side. An expression or sequence is kept on one line, never broken
  // in the middle.
  return text.replace(/(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□)(?:(?:\s*[+\-−–=×÷·*/<>]\s*|:|\s+:\s+)(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□))*(?:,\s+(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□)(?:(?:\s*[+\-−–=×÷·*/<>]\s*|:|\s+:\s+)(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□))*){2,}|(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□)(?:(?:\s*[+\-−–=×÷·*/<>]\s*|:|\s+:\s+)(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□))+|(?:[-−](?:\d{1,3}(?:,\d{3})+|\d+)|\d{1,3}(?:,\d{3})+|\d{2,})(?:\.\d+)?/g, (m, at: number, all: string) => {
    // A hyphen right after a letter joins a prefix to a number ("ל-10", "ב-5"); it is not a minus.
    const prefix = /^[-−]/.test(m) && /[A-Za-z\u0590-\u05FF]/.test(all.charAt(at - 1)) ? m.charAt(0) : '';
    return `${prefix}\u2066${m.slice(prefix.length).replace(/\s+/g, '\u00A0')}\u2069`;
  });
}
