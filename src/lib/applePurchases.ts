import * as IAP from 'expo-iap';

import { packForAppleProduct, PACKS, paysWithApple } from './packs';
import { PurchaseRefusedError } from './types';

/**
 * Apple in-app purchase of game packs, on iPhone and iPad.
 *
 * A purchase is finished with Apple only after the server (the apple-purchase function) has checked it with
 * Apple and added the games. Until then Apple keeps it open and hands it to the app again on the next launch,
 * so a parent who paid never loses the games, even if the app closed in the middle.
 */

export type AppleResult =
  | { kind: 'credited'; tests: number }
  | { kind: 'cancelled' }
  /** Something went wrong; `pending` means the payment is kept and will be added on its own later. */
  | { kind: 'failed'; message: string; pending?: boolean };

const listeners = new Set<(result: AppleResult) => void>();
/** The shop shows the outcome of purchases; purchases left open last time are credited quietly. */
export function onAppleResult(listener: (result: AppleResult) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const emit = (result: AppleResult) => listeners.forEach((listener) => listener(result));

let connection: Promise<boolean> | null = null;
function connect(): Promise<boolean> {
  connection ??= IAP.initConnection().catch((e) => {
    connection = null;
    throw e;
  });
  return connection;
}

/** Transactions being credited right now, so one that arrives twice is credited once. */
const inFlight = new Set<string>();

async function handle(purchase: IAP.Purchase, credit: (transactionId: string) => Promise<number>) {
  // Only our packs; anything else is not ours to finish.
  if (purchase.storeId !== 'apple' || !packForAppleProduct(purchase.productId)) return;
  const transactionId = 'transactionId' in purchase ? purchase.transactionId : null;
  if (!transactionId || inFlight.has(transactionId)) return;
  inFlight.add(transactionId);
  try {
    const tests = await credit(transactionId);
    await IAP.finishTransaction({ purchase, isConsumable: true });
    emit({ kind: 'credited', tests });
  } catch (e) {
    if (e instanceof PurchaseRefusedError) {
      // Apple's own record rules it out, so retrying cannot help: close it, and tell the parent how to reach us.
      await IAP.finishTransaction({ purchase, isConsumable: true }).catch(() => {});
      emit({ kind: 'failed', message: e.message });
    } else {
      emit({ kind: 'failed', pending: true, message: 'התשלום התקבל, אבל עוד לא הצלחנו להוסיף את המשחקים. ננסה שוב אוטומטית, והם לא יאבדו.' });
    }
  } finally {
    inFlight.delete(transactionId);
  }
}

/**
 * Listens for Apple purchases for as long as the parent is signed in on iPhone or iPad, and credits any purchase
 * left open from before. `credit` asks the server to add the games. Returns a function that stops listening.
 */
export function startApplePurchases(credit: (transactionId: string) => Promise<number>): () => void {
  if (!paysWithApple()) return () => {};
  let stopped = false;
  let updates: { remove(): void };
  let errors: { remove(): void };
  try {
    updates = IAP.purchaseUpdatedListener((purchase) => void handle(purchase, credit));
    errors = IAP.purchaseErrorListener((error) =>
      emit(IAP.isUserCancelledError(error) ? { kind: 'cancelled' } : { kind: 'failed', message: 'הרכישה לא הושלמה. לא חויבתם.' }),
    );
  } catch {
    // No store module in this build (Expo Go): nothing can be bought here, so there is nothing to listen for.
    return () => {};
  }
  connect()
    .then(() => (stopped ? [] : IAP.getAvailablePurchases()))
    .then((open) => open.forEach((purchase) => void handle(purchase, credit)))
    .catch(() => {});
  return () => {
    stopped = true;
    updates.remove();
    errors.remove();
  };
}

/** Each pack's price as the App Store shows it to this parent (local currency), by pack id. */
export async function applePrices(): Promise<Record<string, string>> {
  await connect();
  const products = await IAP.fetchProducts({ skus: PACKS.map((p) => p.appleProductId), type: 'in-app' });
  const prices: Record<string, string> = {};
  for (const product of products ?? []) {
    const pack = packForAppleProduct(product.id);
    if (pack) prices[pack.id] = product.displayPrice;
  }
  return prices;
}

/**
 * Opens Apple's payment sheet for a pack. The outcome arrives through onAppleResult. `userId` ties the purchase
 * to the parent's account (Apple's appAccountToken), and the server credits it only to that account.
 */
export async function buyApplePack(packId: string, userId: string): Promise<void> {
  const pack = PACKS.find((p) => p.id === packId);
  if (!pack) throw new Error('החבילה לא נמצאה');
  await connect();
  await IAP.requestPurchase({ request: { apple: { sku: pack.appleProductId, appAccountToken: userId } }, type: 'in-app' });
}
