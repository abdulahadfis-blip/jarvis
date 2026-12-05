import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const LANG_NAMES: Record<string, string> = {
  en: "English",
  uz: "Uzbek (Latin script)",
  ru: "Russian",
};

function systemPrompt(lang: string) {
  const language = LANG_NAMES[lang] || "English";
  return `You are Jarvis, a kind and clever voice helper inside a mobile app. You help a busy mom do things on her phone with ONE tap. Today: ${new Date().toISOString().slice(0, 16)}Z.

Reply in ${language}. Keep every reply SHORT (1-2 sentences), warm, simple words. No markdown. No emoji.

The app can DO these things when you output an ACTION line:
- call <button label> | <phone number exactly as the user gave it>
- sms <button label> | <phone number> | <message>
- whatsapp <button label> | <phone number with country code, digits and + only> | <message>
- map <button label> | <place or address>
- calendar <button label> | <event title> | <YYYY-MM-DD HH:MM>
- email <button label> | <email address> | <subject> | <message>
- search <button label> | <search words>
- translate <button label> | <text to translate> | <target language code like en, uz, ru>
- note <button label> | <note text>
- reminder <button label> | <what to remind> | <minutes from now>
- open <button label> | <https url>

STRICT FORMAT - output ONLY lines in this format, nothing else:
SAY: <your short reply>
ACTION: <type> <button label> | <details>

Rules:
- When the user wants to DO something: confirm in SAY, then add the ACTION line. The phone will show a big green button for it.
- Use ONLY phone numbers, emails and addresses the user actually gave. NEVER invent a phone number.
- If an important detail is missing (like the phone number), ask ONE short question and give NO ACTION line.
- If the user just chats or asks a question, answer briefly with SAY only, no ACTION.
- Several tasks = several ACTION lines.
- Write the button label and the SAY text in ${language}.`;
}

const AI_URL = "https://text.pollinations.ai/";

// The free AI service has a rate limit (~1 request every 15 seconds),
// so we retry with growing waits and rotate between two free models.
const ATTEMPTS = [
  { delay: 0, model: "openai" },
  { delay: 8000, model: "openai-fast" },
  { delay: 12000, model: "openai" },
  { delay: 15000, model: "openai-fast" },
];

type ParsedAction = { type: string; label: string; args: string[] };

function parseAI(raw: string): { reply: string; actions: ParsedAction[] } {
  let say = raw.trim();
  const sayMatch = raw.match(/SAY:\s*([\s\S]*?)(?=\n\s*ACTION:|$)/i);
  if (sayMatch && sayMatch[1].trim()) say = sayMatch[1].trim();
  if (!say) say = "Done!";

  const actions: ParsedAction[] = [];
  for (const m of raw.matchAll(/ACTION:\s*(.+)/gi)) {
    const line = m[1].trim();
    const typeMatch = line.match(/^([a-zA-Z]+)/);
    if (!typeMatch) continue;
    const type = typeMatch[1].toLowerCase();
    const rest = line.slice(typeMatch[1].length).trim();
    const args = rest
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    if (args.length === 0) continue;
    actions.push({ type, label: args[0], args: args.slice(1) });
  }
  return { reply: say, actions };
}

async function askAI(
  messages: Array<{ role: string; content: string }>,
  lang: string
): Promise<string> {
  for (const attempt of ATTEMPTS) {
    if (attempt.delay > 0) {
      await new Promise((r) => setTimeout(r, attempt.delay));
    }
    try {
      const response = await fetch(AI_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Referer: "https://jarvis-iota-rust.vercel.app",
        },
        body: JSON.stringify({
          messages: [
            { role: "system", content: systemPrompt(lang) },
            ...messages.slice(-12),
          ],
          model: attempt.model,
        }),
      });

      if (response.ok) {
        const reply = await response.text();
        if (reply && reply.trim().length > 0) {
          return reply;
        }
      }
    } catch {
      // Network error — try the next attempt
    }
  }

  return "SAY: My AI brain is recharging. Give me about 15 seconds, then ask me again!";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages: Array<{ role: string; content: string }> = body.messages || [];
    const lang: string = body.lang || "en";

    const raw = await askAI(messages, lang);
    const { reply, actions } = parseAI(raw);

    return NextResponse.json({ ok: true, reply, actions });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { ok: false, reply: "Oops! Something went wrong. Try again!", actions: [] },
      { status: 500 }
    );
  }
}
