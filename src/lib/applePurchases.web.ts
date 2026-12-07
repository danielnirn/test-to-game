// The web app pays with PayPal and never touches Apple's in-app purchase, so this stands in for
// applePurchases.ts there and keeps the store library out of the web bundle.
import type { AppleResult } from './applePurchases';

export type { AppleResult };

export function onAppleResult(): () => void {
  return () => {};
}

export function startApplePurchases(): () => void {
  return () => {};
}

export async function applePrices(): Promise<Record<string, string>> {
  return {};
}

export async function buyApplePack(): Promise<void> {
  throw new Error('תשלום דרך Apple זמין רק באייפון');
}
