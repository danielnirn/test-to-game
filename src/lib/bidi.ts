/**
 * Math reads left-to-right even inside Hebrew text. Wraps every expression such as
 * "8 + 5 = ?" in Unicode LTR isolates, so right-to-left text does not show it reversed.
 */
export function ltrMath(text: string): string {
  // An expression is operands joined by operators. An operand is a number (maybe negative), "?"
  // or a blank ("___", "□") for the unknown; "7,000" and "2.5" are one number and "?,000" one
  // unknown, so they are never split apart. Operators include the ones Israeli schools use: ":"
  // for division and "·" for multiplication, fractions with "/", and times such as 8:30 read the
  // same way. A lone multi-digit number is isolated too. A sentence's own question mark is
  // never an operand.
  return text.replace(/(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□)(?:\s*[+\-−–=×÷:·*/<>]\s*(?:[-−]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\?(?:,\d{3})*|_{2,}|□))+|(?:\d{1,3}(?:,\d{3})+|\d{2,})(?:\.\d+)?/g, (m) => `\u2066${m}\u2069`);
}
