/**
 * Math reads left-to-right even inside Hebrew text. Wraps every expression such as
 * "8 + 5 = ?" in Unicode LTR isolates, so right-to-left text does not show it reversed.
 */
export function ltrMath(text: string): string {
  return text.replace(/\d[\d\s+\-=×÷<>.]*\d(?:\s*=\s*\?)?|\d\s*=\s*\?/g, (m) => `⁦${m}⁩`);
}
