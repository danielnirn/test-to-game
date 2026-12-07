// Runs the apple-purchase edge function against fake Apple and Supabase servers and checks what it credits.
// Run from the project folder (needs Deno):
//   deno run --allow-env --allow-read --allow-import supabase/tests/apple-purchase.check.ts "$PWD/supabase/functions/apple-purchase/index.ts"
// Add a second argument "flat" to check a private key pasted without its line breaks.
const USER = "6f1c2a3b-4d5e-4f60-8a1b-2c3d4e5f6a7b";
const OTHER = "11111111-2222-4333-8444-555555555555";
const fn = Deno.args[0];

const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", privateKey));
const b64 = btoa(String.fromCharCode(...der));
const mode = Deno.args[1] ?? "pem";
const pem = mode === "flat" ? `-----BEGIN PRIVATE KEY-----${b64}-----END PRIVATE KEY-----`
  : `-----BEGIN PRIVATE KEY-----\n${b64.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`;
Deno.env.set("APPLE_IAP_PRIVATE_KEY", pem);
Deno.env.set("APPLE_IAP_KEY_ID", "KEY123");
Deno.env.set("APPLE_IAP_ISSUER_ID", "issuer-uuid");
Deno.env.set("SUPABASE_URL", "http://supa.test");
Deno.env.set("SUPABASE_ANON_KEY", "anon");
Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");

const dec = (s: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))));
const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const tx = (id: string, extra: Record<string, unknown> = {}) => ({ transactionId: id, bundleId: "com.testtogame.app", productId: "com.testtogame.app.games15", type: "Consumable", appAccountToken: USER, price: 19900, currency: "ILS", quantity: 1, ...extra });
// production knows 900; the sandbox knows the rest (TestFlight and App Review buy there)
const production: Record<string, unknown> = { "900": tx("900", { productId: "com.testtogame.app.games5" }) };
const sandbox: Record<string, unknown> = {
  "111": tx("111"), "222": tx("222", { appAccountToken: OTHER }), "333": tx("333", { revocationDate: 1 }),
  "444": tx("444", { productId: "com.other.app.coins" }), "555": tx("555", { bundleId: "com.other.app" }),
};
const purchases = new Map<string, any>();
let appleDown = false, jwtChecks = 0;

async function checkJwt(auth: string | null) {
  const [h, c, s] = auth!.replace("Bearer ", "").split(".");
  const header = dec(h), claims = dec(c);
  if (header.alg !== "ES256" || header.kid !== "KEY123" || claims.aud !== "appstoreconnect-v1" || claims.bid !== "com.testtogame.app" || claims.iss !== "issuer-uuid") throw new Error("bad claims " + JSON.stringify([header, claims]));
  if (claims.exp - claims.iat > 3600) throw new Error("token lives too long");
  const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (x) => x.charCodeAt(0));
  if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, publicKey, sig, new TextEncoder().encode(`${h}.${c}`)))) throw new Error("bad signature");
  jwtChecks++;
}

globalThis.fetch = async (input: any, init?: any) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  if (url.host === "supa.test" && url.pathname === "/auth/v1/user") {
    const who = req.headers.get("Authorization") === "Bearer other" ? OTHER : USER;
    return Response.json({ id: who, aud: "authenticated", role: "authenticated" });
  }
  if (url.host.startsWith("api.storekit")) {
    await checkJwt(req.headers.get("Authorization"));
    if (appleDown) return new Response("oops", { status: 500 });
    const id = url.pathname.split("/").pop()!;
    const found = (url.host === "api.storekit.itunes.apple.com" ? production : sandbox)[id];
    if (!found) return Response.json({ errorCode: 4040010 }, { status: 404 });
    return Response.json({ signedTransactionInfo: `${enc({ alg: "ES256" })}.${enc(found)}.sig` });
  }
  if (url.host === "supa.test" && url.pathname === "/rest/v1/purchases") {
    const row = await req.json();
    const r = Array.isArray(row) ? row[0] : row;
    if (!purchases.has(r.order_id)) purchases.set(r.order_id, { ...r, status: "pending" });
    return new Response(null, { status: 201 });
  }
  if (url.host === "supa.test" && url.pathname === "/rest/v1/rpc/credit_purchase") {
    const { p_order_id } = await req.json();
    const p = purchases.get(p_order_id);
    if (!p || p.status !== "pending") return Response.json(0);
    p.status = "paid";
    return Response.json(p.tests);
  }
  throw new Error("unexpected fetch " + req.url);
};

let handler: (r: Request) => Promise<Response>;
(Deno as any).serve = (h: any) => { handler = h; };
await import(fn);

async function call(body: unknown, who = "me") {
  const res = await handler(new Request("http://fn/apple-purchase", { method: "POST", headers: { Authorization: `Bearer ${who}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  return [res.status, await res.json()] as const;
}
function expect(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  if (!ok) Deno.exitCode = 1;
}

expect("sandbox purchase credits its pack", await call({ transactionId: "111" }), [200, { tests: 15 }]);
expect("the same transaction again adds nothing", await call({ transactionId: "111" }), [200, { tests: 0 }]);
expect("production purchase credits its pack", await call({ transactionId: "900" }), [200, { tests: 5 }]);
expect("records price and currency", [purchases.get("apple:111").amount, purchases.get("apple:111").currency, purchases.get("apple:111").user_id], [19.9, "ILS", USER]);
expect("another parent's purchase is refused", (await call({ transactionId: "222" }))[0], 422);
expect("a refunded purchase is refused", (await call({ transactionId: "333" }))[0], 422);
expect("an unknown product is refused", (await call({ transactionId: "444" }))[0], 422);
expect("another app's purchase is refused", (await call({ transactionId: "555" }))[0], 422);
expect("a transaction Apple does not know yet is kept for a retry", (await call({ transactionId: "777" }))[0], 503);
expect("someone else cannot claim my purchase", (await call({ transactionId: "111" }, "other"))[0], 422);
expect("a malformed id is refused", (await call({ transactionId: "1; drop" }))[0], 400);
appleDown = true;
expect("Apple being down asks to retry", (await call({ transactionId: "111" }))[0], 503);
expect("every Apple call carried a valid signed token", jwtChecks > 10, true);
