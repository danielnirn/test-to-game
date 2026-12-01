// Supabase Edge Function: turns a parent's chat (text + photos) into a learning mini-game.
// Secrets: ANTHROPIC_API_KEY (set with `supabase secrets set`). SUPABASE_* are provided by the platform.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

// Free games for a parent whose profile carries no limit of its own.
const TEST_LIMIT = 3;
// Budget guard across all parents, per day (Israel time). Override with function secrets.
const DAILY_GAME_LIMIT = Number(Deno.env.get("DAILY_GAME_LIMIT")) || 100;
const DAILY_CHAT_LIMIT = Number(Deno.env.get("DAILY_CHAT_LIMIT")) || 500;
const MAX_MESSAGES = 20;
const MAX_IMAGES_PER_MESSAGE = 4;
const SUBJECTS = ["language", "math", "english", "reading", "other"];
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const SYSTEM = `You help parents of elementary-school children prepare their child for a school test, or simply practice a topic the child needs to strengthen; children in the lowest grades often have no tests at all, so do not assume there is one. The parent chats with you in Hebrew: they describe what will be on the test or what they want to practice, photograph the teacher's study instructions or a worksheet, or tell you what the child struggles with (for example reading comprehension after a parent-teacher meeting). Your job is to produce a small learning game the child plays on a phone inside the parent's app.

The conversation has three kinds of reply. Each reply is exactly one of them.

1. A question. If you do not yet know enough to plan a useful quiz (the material, or roughly which grade the child is in), reply with one short, friendly question in Hebrew and nothing else. Ask at most one question at a time, and prefer making a sensible assumption over asking when the photos or text already make the material clear.

2. A preview. Once you know enough, propose the quiz questions so the parent can check them before the game is built. Reply with one short friendly sentence in Hebrew, then the preview in exactly this form:

<preview title="short Hebrew title">
[{"q": "question text", "options": ["option", "option", "option"]}, ...]
</preview>

The content of the preview is a JSON array of 8 to 12 questions, each with its answer options (without marking which is correct). If the parent asks for changes, reply with an updated preview in the same form.

3. The game. Build it only after the parent approves the preview; the app sends the message "מאשרים! צרו את המשחק." when they press the confirm button. Then reply with the game and nothing else, in exactly this form, using the questions the parent approved:

<game title="short Hebrew title" subject="one of: language, math, english, reading, other" grade="grade in Hebrew letters, e.g. ג, or empty">
<!DOCTYPE html>
...the complete HTML document...
</game>

What the game is:
- One self-contained HTML document with inline CSS and JavaScript. It runs in a sandboxed WebView with no network access, so it cannot load anything external: no CDN scripts, web fonts, or image URLs. Draw visuals with emoji, inline SVG, and CSS.
- It starts with a short learning section that teaches or reviews the material in small steps a child can follow, and then moves to an interactive quiz on that same material. Vary the question styles where it suits the material (multiple choice, matching, ordering, fill in the missing word or number, listen and choose), give immediate encouraging feedback on each answer, let the child retry a wrong answer, and finish with a score screen that offers to play again or go back to the learning section.
- Base the content on what the parent provided: the actual words, exercises, and topics from their text and photos, at the child's grade level. Make sure every answer marked as correct really is correct, since a child will learn from it.
- The interface is in Hebrew, right-to-left (lang="he" dir="rtl"), unless the subject itself is another language, in which case instructions stay in Hebrew and the practiced content is in that language.
- Math expressions and numbers with operators read left-to-right even inside Hebrew text, so wrap each one in an element with dir="ltr" (for example <bdi dir="ltr">3 + 2 = 5</bdi>); otherwise the right-to-left page shows them reversed.
- It is played by a young child on a phone held upright: large text, big tap targets, no hover interactions, no typing unless the material needs it, and everything fits a narrow screen without horizontal scrolling.
- Sound: the app provides window.speak(text, lang) for read-aloud, where lang is a BCP-47 code such as "he-IL" or "en-US". Use it for a listen button on learning cards and questions, especially for young children and for foreign-language words. Check that it exists before calling it. For effects such as correct and wrong answers, synthesize short tones with the Web Audio API, started from a tap.
- Each time the child answers a question, call window.reportAnswer(questionText, isCorrect, topic), after checking that it exists. questionText is the question as the child sees it, isCorrect is whether this attempt was right, and topic is a short Hebrew name (two to four words) for the skill the question tests, such as "כפל ב-7" or "שם תואר". Use exactly the same topic string for questions that test the same skill, and three to six topics for the whole quiz: the parent gets a report grouped by topic that shows where the child needs more practice.
- When the quiz ends, call window.reportScore(correctAnswers, totalQuestions) once, after checking that it exists, so the parent can see the result in the app.
- Make it rich enough to hold a child for about ten minutes. The learning section has several short cards, each with a worked example. In the quiz, every answer is followed by one sentence that explains why the correct answer is correct, each question has a hint button, and a progress bar with collected stars shows how far the child has come. After the last question, a bonus round replays the questions the child missed on the first try; bonus answers do not change the reported score. The score screen shows the score and the stars, and names what is worth practicing again.
- Keep it playful and colorful, with a friendly tone that suits the child's age.
- Write compact, data-driven code (the questions in one array, no repeated markup) and keep the document under about 550 lines, so it is generated quickly.`;

// What the parent picked under the preview. Unknown values are ignored.
const STYLES: Record<string, string> = {
  quiz:
    'Game style: a classic multiple-choice quiz ("שאלון אמריקאי"). Every question is multiple choice with one correct answer, shown one at a time in a clean, calm layout. No mini-games or other mechanics.',
  adventure:
    "Game style: an interactive adventure. The quiz is a journey along a path of stages, with a character that moves forward on every correct answer. Mix the mechanics where they suit the material (multiple choice, tap to match pairs, put in order, fill in the missing piece, catch the right moving item), and celebrate the end of each stage with a short animation.",
};
const THEMES: Record<string, string> = {
  space: "outer space: rockets, planets, astronauts and friendly aliens",
  football: "football: a pitch, goals, a team and a cup to win",
  kingdom: "a fairy-tale kingdom: castles, princesses, knights and a friendly dragon",
  unicorns: "unicorns and rainbows, in soft pastel colors",
  dinosaurs: "dinosaurs in a jungle",
  animals: "cute animals: pets and animals of the forest",
};

function choiceInstructions(options: unknown): string {
  const o = (options ?? {}) as { style?: unknown; theme?: unknown };
  const lines: string[] = [];
  if (typeof o.style === "string" && STYLES[o.style]) lines.push(STYLES[o.style]);
  if (typeof o.theme === "string" && THEMES[o.theme]) {
    lines.push(
      `Visual theme: ${THEMES[o.theme]}. Use it for the colors, the emoji, the character, the stage names and the wording of the feedback; the questions themselves stay as the parent approved them.`,
    );
  }
  return lines.length ? `\n\nThe parent chose how this game should look:\n- ${lines.join("\n- ")}` : "";
}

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
      .map((x) => ({ q: String(x.q).slice(0, 300), options: x.options.slice(0, 6).map((o: unknown) => String(o).slice(0, 120)) }));
    if (questions.length === 0) return null;
    return {
      reply: text.slice(0, match.index).trim().slice(0, 500),
      preview: { title: match[1].trim().slice(0, 80) || "משחקון", questions },
    };
  } catch {
    return null;
  }
}

function parseGame(text: string): { title: string; subject: string; grade: string | null; html: string } | null {
  const match = text.match(/<game\s+([^>]*)>([\s\S]*?)<\/game>/);
  if (!match) return null;
  const attr = (name: string) => match[1].match(new RegExp(`${name}="([^"]*)"`))?.[1]?.trim() ?? "";
  const html = match[2].trim();
  if (!html.toLowerCase().includes("<html")) return null;
  const subject = attr("subject");
  return {
    title: attr("title").slice(0, 80) || "משחקון",
    subject: SUBJECTS.includes(subject) ? subject : "other",
    grade: attr("grade").slice(0, 10) || null,
    html,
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
    return json({ code: "quota", error: "הגעתם למכסת המבחנים שלכם" }, 403);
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
      // A question or a preview is short; the full game needs room.
      max_tokens: confirm ? 20000 : 4000,
      thinking: { type: "adaptive" },
      output_config: { effort: confirm ? "medium" : "low" },
      // If the model declines a request, the API re-runs it on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: confirm ? SYSTEM + choiceInstructions(body?.options) : SYSTEM,
      messages: toClaudeMessages(messages),
    });
    if (response.stop_reason === "refusal") {
      return json({ reply: "לא אוכל לעזור בבקשה הזו. נסו לתאר את חומר המבחן בצורה אחרת." });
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

  const game = parseGame(text);
  if (!game) {
    const preview = parsePreview(text);
    if (preview) return json(preview);
    // Neither a game nor a preview: it is a follow-up question for the parent.
    return json({ reply: text.replace(/<\/?(game|preview)[^>]*>/g, "").trim().slice(0, 2000) });
  }

  const { data: took } = await admin.rpc("take_quota", { p_user: user.id, p_limit: testLimit });
  if (!took) return json({ code: "quota", error: "הגעתם למכסת המבחנים שלכם" }, 403);

  const { data: test, error } = await admin
    .from("tests")
    .insert({ owner_id: user.id, title: game.title, subject: game.subject, grade: game.grade, html: game.html })
    .select("id, owner_id, title, subject, grade, is_public, share_code, created_at")
    .single();
  if (error) {
    console.error("insert failed", error.message);
    return json({ error: "שמירת המשחקון נכשלה, נסו שוב" }, 500);
  }
  return json({ test });
});
