// Supabase Edge Function: a parent deletes their own account from inside the app (App Store guideline 5.1.1(v)).
//   POST {} with the parent's session -> { deleted: true }
// Deleting the auth user removes everything saved with it: every table links to auth.users with
// "on delete cascade" (profiles, tests and through them shares and attempts, feedback, purchases).
// Games the parent published to the shared library are removed too.
// SUPABASE_* are provided by the platform; no other secrets are needed.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  // Who is asking comes only from their own session token, never from the request body.
  const asUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await asUser.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: "יש להתחבר מחדש ואז לנסות שוב" }, 401);

  const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("delete user failed", user.id, error.message);
    return json({ error: "מחיקת החשבון נכשלה, נסו שוב מאוחר יותר" }, 500);
  }
  return json({ deleted: true });
});
