// Supabase Edge Function: crediting game packs bought with Apple in-app purchase (the iPhone and iPad app).
//   POST { transactionId } with the parent's session -> { tests } the games added (0 if credited before).
// The app sends only the transaction id. This function asks Apple's App Store Server API for that transaction,
// so what it trusts comes straight from Apple, then checks it is this app, a known pack, not refunded, and bought
// by this parent (the app sets appAccountToken to the parent's user id when buying). Each transaction is credited
// once: it is recorded in purchases as "apple:<transactionId>" and credited by credit_purchase, like PayPal orders.
// The app finishes the transaction with Apple only after this function answers.
//
// Secrets (Edge Functions -> Secrets in the Supabase dashboard), from App Store Connect -> Users and Access ->
// Integrations -> In-App Purchase:
//   APPLE_IAP_ISSUER_ID   the Issuer ID shown above the keys
//   APPLE_IAP_KEY_ID      the key's Key ID
//   APPLE_IAP_PRIVATE_KEY the whole text of the downloaded .p8 file
//   APPLE_BUNDLE_ID       optional, defaults to com.testtogame.app
// SUPABASE_* are provided by the platform.
import { createClient } from "npm:@supabase/supabase-js@2";

// Keep in step with PACKS in src/lib/packs.ts (a test checks this). Prices are set in App Store Connect.
const PRODUCTS: Record<string, { pack: string; tests: number }> = {
  "com.testtogame.app.games5": { pack: "pack-5", tests: 5 },
  "com.testtogame.app.games15": { pack: "pack-15", tests: 15 },
  "com.testtogame.app.games30": { pack: "pack-30", tests: 30 },
  "com.testtogame.app.games60": { pack: "pack-60", tests: 60 },
};
const BUNDLE_ID = Deno.env.get("APPLE_BUNDLE_ID") ?? "com.testtogame.app";
// Live purchases are found in production. TestFlight builds and Apple's own reviewers buy in the sandbox,
// so a transaction production does not know is looked up there next.
const APPLE_HOSTS = ["https://api.storekit.itunes.apple.com", "https://api.storekit-sandbox.itunes.apple.com"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

function base64url(bytes: Uint8Array | string): string {
  const raw = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  let text = "";
  for (const b of raw) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The .p8 key as bytes. Tolerates a secret pasted without its line breaks, or with "\n" written out. */
function pkcs8(pem: string): Uint8Array<ArrayBuffer> {
  const body = pem.replace(/\\n/g, "\n").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
}

/** A short-lived token for the App Store Server API, signed with the In-App Purchase key (ES256). */
async function appleToken(): Promise<string> {
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pkcs8(Deno.env.get("APPLE_IAP_PRIVATE_KEY") ?? ""),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "ES256", kid: Deno.env.get("APPLE_IAP_KEY_ID"), typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({ iss: Deno.env.get("APPLE_IAP_ISSUER_ID"), iat: now, exp: now + 300, aud: "appstoreconnect-v1", bid: BUNDLE_ID }),
  );
  // Web Crypto signs ECDSA as raw r||s, which is the form a JWT uses.
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${header}.${claims}`));
  return `${header}.${claims}.${base64url(new Uint8Array(signature))}`;
}

/** The middle part of Apple's signed answer. Safe to read without checking the signature: it came from Apple over TLS. */
function payloadOf(jws: string): any {
  const part = jws.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
}

/** The transaction as Apple knows it, from production or else the sandbox; null when neither knows it. */
async function appleTransaction(transactionId: string): Promise<any | null> {
  const token = await appleToken();
  for (const host of APPLE_HOSTS) {
    const res = await fetch(`${host}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`Apple answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const { signedTransactionInfo } = await res.json();
    return payloadOf(signedTransactionInfo);
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await asUser.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: "יש להתחבר מחדש" }, 401);

  const body = await req.json().catch(() => null);
  const transactionId = typeof body?.transactionId === "string" && /^\d{1,30}$/.test(body.transactionId) ? body.transactionId : null;
  if (!transactionId) return json({ error: "בקשה לא תקינה" }, 400);

  let tx: any;
  try {
    tx = await appleTransaction(transactionId);
  } catch (e) {
    console.error("apple lookup failed", transactionId, (e as Error).message);
    return json({ error: "לא הצלחנו לאמת את הרכישה מול Apple. נסו שוב בעוד רגע, היא לא תאבד." }, 503);
  }

  // Apple not knowing it (yet) is not proof of anything: keep the transaction open so the app tries again later.
  if (!tx) {
    console.error("apple does not know transaction", transactionId, user.id);
    return json({ error: "לא הצלחנו לאמת את הרכישה מול Apple. נסו שוב בעוד רגע, היא לא תאבד." }, 503);
  }

  const product = PRODUCTS[tx.productId];
  // appAccountToken is the parent's user id, set by the app when buying: a purchase counts only for its buyer.
  const valid =
    product && tx.bundleId === BUNDLE_ID && tx.type === "Consumable" && !tx.revocationDate &&
    typeof tx.appAccountToken === "string" && tx.appAccountToken.toLowerCase() === user.id.toLowerCase();
  if (!valid) {
    console.error("rejected apple transaction", transactionId, user.id, tx?.productId, tx?.bundleId, tx?.revocationDate);
    // 422: Apple will not change its mind, so the app finishes the transaction instead of retrying forever.
    return json({ error: "הרכישה לא אומתה. אם חויבתם, כתבו לנו ונטפל בזה." }, 422);
  }

  const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const orderId = `apple:${tx.transactionId}`;
  const quantity = Math.max(1, Number(tx.quantity) || 1);
  // Recorded once; a repeat of the same transaction finds the order already paid and adds nothing.
  const { error: insertError } = await admin.from("purchases").upsert(
    {
      order_id: orderId,
      user_id: user.id,
      pack: product.pack,
      tests: product.tests * quantity,
      amount: typeof tx.price === "number" ? tx.price / 1000 : 0,
      currency: typeof tx.currency === "string" ? tx.currency : "ILS",
    },
    { onConflict: "order_id", ignoreDuplicates: true },
  );
  if (insertError) {
    console.error("record apple purchase failed", orderId, insertError.message);
    return json({ error: "שמירת הרכישה נכשלה, נסו שוב" }, 500);
  }
  const { data: tests, error } = await admin.rpc("credit_purchase", { p_order_id: orderId });
  if (error) {
    console.error("credit apple purchase failed", orderId, error.message);
    return json({ error: "הוספת המשחקים נכשלה, נסו שוב" }, 500);
  }
  return json({ tests: tests ?? 0 });
});
