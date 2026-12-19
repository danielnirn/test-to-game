// Supabase Edge Function: turns a parent's chat (text + photos) into the content of a learning mini-game.
// The game's screens live in the app (src/lib/gameTemplate.ts); the model writes only the content.
// Secrets: ANTHROPIC_API_KEY (set with `supabase secrets set`). SUPABASE_* are provided by the platform.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

// Free games for a parent whose profile carries no limit of its own.
const TEST_LIMIT = 5;
// Budget guard across all parents, per day (Israel time). Override with function secrets.
const DAILY_GAME_LIMIT = Number(Deno.env.get("DAILY_GAME_LIMIT")) || 100;
const DAILY_CHAT_LIMIT = Number(Deno.env.get("DAILY_CHAT_LIMIT")) || 500;
const MAX_MESSAGES = 20;
// Chat turns a guest (anonymous sign-in) may use before signing up.
const GUEST_CHAT_LIMIT = 6;
// All of a guest's calls to the model, building the game included. A build that yields no game uses no
// quota, so without this a guest could repeat it endlessly. The extra calls leave room for a failed build.
const GUEST_TOTAL_LIMIT = GUEST_CHAT_LIMIT + 3;
const MAX_IMAGES_PER_MESSAGE = 4;
const SUBJECTS = ["language", "math", "english", "reading", "other"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const SYSTEM = `You help parents of elementary-school children prepare their child for a school test, or simply practice a topic the child needs to strengthen; children in the lowest grades often have no tests at all, so do not assume there is one. The parent chats with you in Hebrew: they describe what will be on the test or what they want to practice, photograph the teacher's study instructions or a worksheet, or tell you what the child struggles with (for example reading comprehension after a parent-teacher meeting). Your job is to prepare a small learning game the child plays on a phone inside the parent's app.

The conversation has three kinds of reply. Each reply is exactly one of them.

1. A question. If you do not yet know enough to plan a useful quiz (the material, or roughly which grade the child is in), reply with one short, friendly question in Hebrew and nothing else. Ask at most one question at a time, and prefer making a sensible assumption over asking when the photos or text already make the material clear.

2. A preview. Once you know enough, propose the quiz questions so the parent can check them before the game is built. Reply with one short friendly sentence in Hebrew, then the preview in exactly this form:

<preview title="short Hebrew title">
[{"q": "question text", "options": ["option", "option", "option"]}, ...]
</preview>

The content of the preview is a JSON array of 8 to 12 questions, each with its answer options (without marking which is correct). If the parent asks for changes, reply with an updated preview in the same form.

3. The game. Build it only after the parent approves the preview; the app sends the message "מאשרים! צרו את המשחק." when they press the confirm button. The app has ready-made game templates that handle the screens, graphics, sounds and scoring, so you write only the content. Reply with the game and nothing else, in exactly this form:

<game title="short Hebrew title" emoji="one emoji that fits the topic" subject="one of: language, math, english, reading, other" grade="grade in Hebrew letters, e.g. ג, or empty">
{"tutorIntro": "...", "learn": [...], "parentTips": [...], "questions": [...]}
</game>

The content between the tags is one JSON object:
- "learn": the lesson of the private tutor ("מורה פרטי"), Chachmon the owl, which the child can take before the quiz. It must really teach the material to a child who has not learned it yet, not only remind them of it. 4 to 7 cards in a teaching order: what the topic is and why it matters, how to do it step by step, worked examples from easy to harder, the mistake children usually make and how to avoid it, and a short summary. Each card is {"emoji": one emoji, "title": a few words, "text": two to four short sentences that explain, in the tutor's voice, "example": a worked example written step by step, with each step on its own line, "check" (optional): a very easy question about this card only, so the child tries what they just learned}. Put a "check" on two or three of the cards. A check is {"q": the question, "options": 2 or 3 options, "answer": the zero-based index of the correct option, "explain": one sentence on why}, and it must not repeat a quiz question.
- "tutorIntro": one or two sentences the tutor opens the lesson with, telling the child what they are going to learn today.
- "parentTips": 2 to 4 short sentences for the parent, addressed to the parent in the plural: how to explain this material at home in simple words, an everyday example to practice with, and the mistake to watch for.
- "questions": the questions the parent approved, in order. Each is {"q": the question, "options": the answer options, "answer": the zero-based index of the correct option, "explain": one sentence a child can understand on why that answer is correct, "hint": a nudge toward the answer that does not give it away, "topic": the skill the question tests, "emoji": one optional emoji}.
- "topic" is a short Hebrew name of two to four words, such as "כפל ב-7" or "שם תואר". Use exactly the same string for questions that test the same skill, and three to six topics for the whole quiz: the parent gets a report grouped by topic that shows where the child needs more practice.
- "passage" (optional): for reading comprehension, the text the questions are about; the game shows it above every question.
- "lang" (optional): a BCP-47 code such as "en-US" when the practiced content is in another language; the game uses it for read-aloud. A card or a question may then carry "say": the word or sentence to read aloud.

Rules for the content:
- Base it on what the parent provided: the actual words, exercises and topics from their text and photos, at the child's grade level.
- Make sure every answer marked as correct, in the quiz and in the tutor's checks, really is correct and that no other option is also correct, since a child will learn from it.
- Everything is in Hebrew unless the subject itself is another language, in which case instructions and explanations stay in Hebrew and the practiced content is in that language.
- Address the child in the plural or in a gender-neutral way, in a warm, playful tone that suits their age.
- If the parent asks for a vowelized game ("משחק מנוקד", or asks for ניקוד), write every Hebrew word the child sees with full, correct niqqud: in the preview and in the game, including the questions, the options, the tutor's lesson and its checks, the hints, the explanations and the passage. Keep the title and the parent tips without niqqud.
- Write math as plain text such as 3 + 2 = 5; the game takes care of its direction.
- Plain text only: no HTML and no markdown inside the JSON strings.`;

// What the parent picked under the preview; the templates in the app draw them.
const STYLES = ["adventure", "quiz"];
const THEMES = ["surprise", "space", "football", "kingdom", "unicorns", "dinosaurs", "animals", "sea"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

interface InMessage {
  role: "user" | "assistant";
  text: string;
  images?: { base64: string; mediaType: string }[];
}

function toClaudeMessages(messages: InMessage[]): Anthropic.Beta.BetaMessageParam[] {
  return messages.map((m) => {
    if (m.role === "assistant") return { role: "assistant", content: m.text };
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    for (const img of (m.images ?? []).slice(0, MAX_IMAGES_PER_MESSAGE)) {
      if (!IMAGE_TYPES.includes(img.mediaType)) continue;
      content.push({
        type: "image",
        source: { type: "base64", media_type: img.mediaType as "image/jpeg" | "image/png" | "image/webp", data: img.base64 },
      });
    }
    content.push({ type: "text", text: m.text || "(ראו תמונות מצורפות)" });
    return { role: "user", content };
  });
}

function parsePreview(text: string): { reply: string; preview: { title: string; questions: { q: string; options: string[] }[] } } | null {
  const match = text.match(/<preview\s+title="([^"]*)"\s*>([\s\S]*?)<\/preview>/);
  if (!match) return null;
  try {
    const raw = JSON.parse(match[2].trim());
    if (!Array.isArray(raw)) return null;
    const questions = raw
      .filter((x) => typeof x?.q === "string" && Array.isArray(x.options))
      .slice(0, 12)
      .map((x) => ({ q: String(x.q).slice(0, 600), options: x.options.slice(0, 6).map((o: unknown) => String(o).slice(0, 240)) }));
    if (questions.length === 0) return null;
    return {
      reply: text.slice(0, match.index).trim().slice(0, 500),
      preview: { title: match[1].trim().slice(0, 80) || "משחקון", questions },
    };
  } catch {
    return null;
  }
}

const str = (v: unknown, max: number): string | undefined => {
  const t = typeof v === "string" ? v.trim().slice(0, max) : "";
  return t || undefined;
};

// A small practice question inside a tutor card. Dropped unless it has a valid answer.
function parseCheck(c: unknown) {
  const x = (c ?? {}) as Record<string, unknown>;
  const q = str(x.q, 600);
  const options = Array.isArray(x.options) ? x.options.map((o) => str(String(o ?? ""), 240)).filter((o): o is string => !!o).slice(0, 4) : [];
  const answer = x.answer;
  if (!q || options.length < 2 || !Number.isInteger(answer) || (answer as number) < 0 || (answer as number) >= options.length) return undefined;
  return { q, options, answer: answer as number, explain: str(x.explain, 600) };
}

// The game's content, checked and trimmed. Returns null when it is not a playable game.
// The limits leave room for niqqud, which about doubles the length of Hebrew text.
function parseGame(text: string, options: unknown) {
  const match = text.match(/<game\s+([^>]*)>([\s\S]*?)<\/game>/);
  if (!match) return null;
  const attr = (name: string) => match[1].match(new RegExp(`${name}="([^"]*)"`))?.[1]?.trim() ?? "";
  let raw: Record<string, unknown>;
  try {
    const body = match[2].trim();
    raw = JSON.parse(body.slice(body.indexOf("{"), body.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  const say = (x: Record<string, unknown>) => ({ say: str(x.say, 600), sayLang: /^[a-z]{2}-[A-Z]{2}$/.test(String(x.sayLang)) ? String(x.sayLang) : undefined });
  const learn = (Array.isArray(raw.learn) ? raw.learn : [])
    .filter((c) => str(c?.title, 160) && str(c?.text, 1200))
    .slice(0, 8)
    .map((c) => ({ emoji: str(c.emoji, 8), title: str(c.title, 160)!, text: str(c.text, 1200)!, example: str(c.example, 1200), check: parseCheck(c.check), ...say(c) }));
  const parentTips = (Array.isArray(raw.parentTips) ? raw.parentTips : [])
    .map((t) => str(t, 400))
    .filter((t): t is string => !!t)
    .slice(0, 5);
  const questions = (Array.isArray(raw.questions) ? raw.questions : [])
    .map((q) => {
      const opts = Array.isArray(q?.options) ? q.options.map((o: unknown) => str(String(o ?? ""), 240)).filter(Boolean).slice(0, 6) : [];
      return { q, opts };
    })
    .filter(({ q, opts }) => str(q?.q, 600) && opts.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < opts.length)
    .slice(0, 15)
    .map(({ q, opts }) => ({
      emoji: str(q.emoji, 8),
      q: str(q.q, 600)!,
      options: opts as string[],
      answer: q.answer as number,
      explain: str(q.explain, 600),
      hint: str(q.hint, 600),
      topic: str(q.topic, 120),
      ...say(q),
    }));
  if (questions.length < 3) return null;

  const o = (options ?? {}) as { style?: unknown; theme?: unknown };
  const subject = attr("subject");
  const title = attr("title").slice(0, 80) || "משחקון";
  const content = {
    title,
    emoji: attr("emoji").slice(0, 8) || "🎮",
    style: STYLES.includes(String(o.style)) ? String(o.style) : STYLES[0],
    theme: THEMES.includes(String(o.theme)) ? String(o.theme) : THEMES[0],
    lang: /^[a-z]{2}-[A-Z]{2}$/.test(String(raw.lang)) ? String(raw.lang) : undefined,
    passage: str(raw.passage, 6000),
    tutorIntro: str(raw.tutorIntro, 600),
    learn,
    parentTips: parentTips.length ? parentTips : undefined,
    questions,
  };
  return {
    title,
    subject: SUBJECTS.includes(subject) ? subject : "other",
    grade: attr("grade").slice(0, 10) || null,
    style: content.style,
    theme: content.theme,
    // Stored as JSON in the html column; the app renders it through its game template.
    html: JSON.stringify(content),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const asUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: auth } = await asUser.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: "יש להתחבר מחדש" }, 401);

  const body = await req.json().catch(() => null);
  const messages: InMessage[] | undefined = body?.messages;
  // True when the parent pressed the confirm button: this turn builds the full game.
  const confirm = body?.confirm === true;
  if (
    !Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES ||
    messages.some((m) => (m.role !== "user" && m.role !== "assistant") || typeof m.text !== "string") ||
    messages[messages.length - 1].role !== "user"
  ) {
    return json({ error: "בקשה לא תקינה" }, 400);
  }

  const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: profile } = await admin.from("profiles").select("tests_created, test_limit").eq("id", user.id).maybeSingle();
  const testLimit = profile?.test_limit ?? TEST_LIMIT;
  if ((profile?.tests_created ?? 0) >= testLimit) {
    return json({ code: "quota", error: "הגעתם למכסת המשחקים שלכם" }, 403);
  }

  if (user.is_anonymous) {
    const { data: tookTurn } = await admin.rpc("take_chat", {
      p_user: user.id,
      p_limit: confirm ? GUEST_TOTAL_LIMIT : GUEST_CHAT_LIMIT,
    });
    if (!tookTurn) return json({ code: "guest", error: "כדי להמשיך, התחברו בחינם" }, 403);
  }

  if (!Deno.env.get("ANTHROPIC_API_KEY")) {
    return json({ error: "מפתח ה-AI עדיין לא הוגדר בשרת" }, 503);
  }

  // Every call to the model counts against today's shared budget, whether or not it succeeds.
  const { data: withinBudget, error: budgetError } = await admin.rpc("take_daily", {
    p_kind: confirm ? "games" : "chats",
    p_limit: confirm ? DAILY_GAME_LIMIT : DAILY_CHAT_LIMIT,
  });
  if (budgetError) {
    console.error("daily budget check failed", budgetError.message);
    return json({ error: "השירות לא זמין כרגע, נסו שוב מאוחר יותר" }, 503);
  }
  if (!withinBudget) {
    return json({ code: "daily", error: "הגענו למכסה היומית של האפליקציה. נסו שוב מחר." }, 429);
  }

  let text = "";
  try {
    const anthropic = new Anthropic();
    const response = await anthropic.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: confirm ? 16000 : 8000,
      thinking: { type: "adaptive" },
      output_config: { effort: confirm ? "medium" : "low" },
      // If the model declines a request, the API re-runs it on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: toClaudeMessages(messages),
    });
    if (response.stop_reason === "refusal") {
      return json({ reply: "לא אוכל לעזור בבקשה הזו. נסו לתאר בצורה אחרת מה רוצים לתרגל." });
    }
    if (response.stop_reason === "max_tokens") {
      return json({ error: "המשחקון יצא ארוך מדי. נסו לצמצם את החומר ולנסות שוב." }, 502);
    }
    for (const block of response.content) {
      if (block.type === "text") text += block.text;
    }
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: "יש עומס כרגע, נסו שוב בעוד דקה" }, 429);
    if (err instanceof Anthropic.APIError) {
      console.error("Claude API error", err.status, err.message);
      return json({ error: "יצירת המשחקון נכשלה, נסו שוב" }, 502);
    }
    throw err;
  }

  const game = parseGame(text, body?.options);
  if (!game) {
    const preview = parsePreview(text);
    if (preview) return json(preview);
    // Neither a game nor a preview: it is a follow-up question for the parent.
    return json({ reply: text.replace(/<\/?(game|preview)[^>]*>/g, "").trim().slice(0, 2000) });
  }

  const { data: took } = await admin.rpc("take_quota", { p_user: user.id, p_limit: testLimit });
  if (!took) return json({ code: "quota", error: "הגעתם למכסת המשחקים שלכם" }, 403);

  const { data: test, error } = await admin
    .from("tests")
    .insert({ owner_id: user.id, title: game.title, subject: game.subject, grade: game.grade, style: game.style, theme: game.theme, html: game.html, is_public: false })
    .select("id, owner_id, title, subject, grade, style, theme, is_public, share_code, created_at")
    .single();
  if (error) {
    console.error("insert failed", error.message);
    return json({ error: "שמירת המשחקון נכשלה, נסו שוב" }, 500);
  }
  return json({ test });
});
