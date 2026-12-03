// Supabase Edge Function: buying game packs with PayPal (redirect checkout, no PayPal script in the app).
//   { action: "create", pack, returnUrl } -> { url }   PayPal's payment page; the parent comes back to returnUrl.
//   { action: "capture", orderId }        -> { tests } the games added (0 if this order was credited before).
// Prices live here, not in the app, so the browser cannot change them.
// Secrets: PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, PAYPAL_ENV ("live"; anything else is the sandbox),
// APP_URL (the web app's address, for allowed return links). SUPABASE_* are provided by the platform.
import { createClient } from "npm:@supabase/supabase-js@2";

// Keep in step with PACKS in src/lib/packs.ts (a test checks this).
const PACKS: Record<string, { tests: number; price: number }> = {
  "pack-5": { tests: 5, price: 9 },
  "pack-15": { tests: 15, price: 19 },
  "pack-30": { tests: 30, price: 32 },
  "pack-60": { tests: 60, price: 59 },
};
const CURRENCY = "ILS";
const APP_URL = Deno.env.get("APP_URL") ?? "https://danielnirn.github.io/test-to-game";
const PAYPAL_API = Deno.env.get("PAYPAL_ENV") === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

/** Return links may only lead back to the app itself (or a local dev server). */
function allowedReturn(url: unknown): url is string {
  if (typeof url !== "string") return false;
  return url.startsWith(APP_URL + "/") || /^http:\/\/localhost(:\d+)?\//.test(url);
}

async function paypalToken(): Promise<string> {
  const id = Deno.env.get("PAYPAL_CLIENT_ID");
  const secret = Deno.env.get("PAYPAL_CLIENT_SECRET");
  if (!id || !secret) throw new Error("not configured");
  const res = await fetch(`${PAYPAL_API}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${btoa(`${id}:${secret}`)}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  return (await res.json()).access_token;
}

async function paypal(token: string, path: string, method: string, body?: unknown, requestId?: string) {
  const res = await fetch(`${PAYPAL_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => null) };
}

/** True when PayPal says the order was paid in full for this amount. */
function paidInFull(order: any, amount: string): boolean {
  if (order?.status !== "COMPLETED") return false;
  const capture = order?.purchase_units?.[0]?.payments?.captures?.[0];
  return capture?.status === "COMPLETED" && capture?.amount?.currency_code === CURRENCY && capture?.amount?.value === amount;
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
  const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let token: string;
  try {
    token = await paypalToken();
  } catch (e) {
    console.error("paypal token failed", (e as Error).message);
    return json({ error: "התשלום לא זמין כרגע, נסו שוב מאוחר יותר" }, 503);
  }

  if (body?.action === "create") {
    const pack = PACKS[body.pack];
    if (!pack || !allowedReturn(body.returnUrl)) return json({ error: "בקשה לא תקינה" }, 400);
    const amount = pack.price.toFixed(2);
    const order = await paypal(token, "/v2/checkout/orders", "POST", {
      intent: "CAPTURE",
      purchase_units: [{
        reference_id: body.pack,
        custom_id: user.id,
        description: `${pack.tests} משחקים - הצילו, מבחן!`,
        amount: { currency_code: CURRENCY, value: amount },
      }],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "הצילו, מבחן!",
            locale: "he-IL",
            user_action: "PAY_NOW",
            shipping_preference: "NO_SHIPPING",
            return_url: body.returnUrl,
            cancel_url: body.returnUrl + (body.returnUrl.includes("?") ? "&" : "?") + "cancelled=1",
          },
        },
      },
    }, crypto.randomUUID());
    const url = order.data?.links?.find((l: { rel: string }) => l.rel === "payer-action" || l.rel === "approve")?.href;
    if (!order.ok || !order.data?.id || !url) {
      console.error("paypal create failed", order.status, JSON.stringify(order.data));
      return json({ error: "פתיחת התשלום נכשלה, נסו שוב" }, 502);
    }
    const { error } = await admin.from("purchases").insert({
      order_id: order.data.id, user_id: user.id, pack: body.pack, tests: pack.tests, amount: pack.price, currency: CURRENCY,
    });
    if (error) {
      console.error("purchase insert failed", error.message);
      return json({ error: "פתיחת התשלום נכשלה, נסו שוב" }, 500);
    }
    return json({ url, orderId: order.data.id });
  }

  if (body?.action === "capture") {
    const orderId = typeof body.orderId === "string" && /^[A-Z0-9]{1,36}$/.test(body.orderId) ? body.orderId : null;
    if (!orderId) return json({ error: "בקשה לא תקינה" }, 400);
    const { data: purchase } = await admin.from("purchases").select("user_id, tests, amount, status").eq("order_id", orderId).maybeSingle();
    if (!purchase || purchase.user_id !== user.id) return json({ error: "התשלום לא נמצא" }, 404);
    if (purchase.status === "paid") return json({ tests: 0 });

    const amount = Number(purchase.amount).toFixed(2);
    let result = await paypal(token, `/v2/checkout/orders/${orderId}/capture`, "POST", {}, `capture-${orderId}`);
    // Captured already (a second tab, or a retry): read the order as it is now.
    if (!result.ok) result = await paypal(token, `/v2/checkout/orders/${orderId}`, "GET");
    if (!paidInFull(result.data, amount)) {
      console.error("paypal capture not completed", result.status, JSON.stringify(result.data));
      return json({ error: "התשלום לא הושלם. אם חויבתם, כתבו לנו ונסדר את זה." }, 402);
    }
    const { data: tests, error } = await admin.rpc("credit_purchase", { p_order_id: orderId });
    if (error) {
      console.error("credit failed", orderId, error.message);
      return json({ error: "התשלום התקבל אבל עדכון המכסה נכשל. כתבו לנו ונסדר את זה." }, 500);
    }
    return json({ tests });
  }

  return json({ error: "בקשה לא תקינה" }, 400);
});
