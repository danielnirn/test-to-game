/**
 * Math reads left-to-right even inside Hebrew text. Wraps every expression such as
 * "8 + 5 = ?" in Unicode LTR isolates, so right-to-left text does not show it reversed.
 */
export function ltrMath(text: string): string {
  // An expression is operands (numbers, or "?" for the unknown) joined by operators (the minus
  // may be a hyphen, the math sign or an en dash); a lone
  // multi-digit number is isolated too. A sentence's own question mark is never an operand.
  return text.replace(/(?:\d+(?:\.\d+)?|\?)(?:\s*[+\-−–=×÷<>]\s*(?:\d+(?:\.\d+)?|\?))+|\d{2,}/g, (m) => `\u2066${m}\u2069`);
}
