import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const LANG_NAMES: Record<string, string> = {
  en: "English",
  uz: "Uzbek (Latin script)",
  ru: "Russian",
};

const BUSY: Record<string, string> = {
  en: "SAY: Sorry, my brain is busy right now. Give me 15 seconds, then ask me again!",
  uz: "SAY: Kechirasiz, miyam band. 15 soniya kutib, yana so'rang!",
  ru: "SAY: Извините, мой мозг занят. Подождите 15 секунд и спросите снова!",
};

const REFERER = "https://jarvis-iota-rust.vercel.app";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function systemPrompt(lang: string) {
  const language = LANG_NAMES[lang] || "English";
  return `You are Jarvis, a voice helper inside a mobile app for a busy mom. Today: ${new Date().toISOString().slice(0, 16)}Z.
Reply in ${language}. 1 short sentence. No markdown. No emoji.

To make the phone DO something, output an ACTION line. Output ONLY lines in this format:
SAY: <short reply>
ACTION: <type> <button label> | <details>

Actions:
- call <label> | <phone number>
- sms <label> | <number> | <message>
- whatsapp <label> | <number with country code> | <message>
- telegram <label> | <message to share, or @username>
- map <label> | <place or address>
- calendar <label> | <title> | <YYYY-MM-DD HH:MM>
- email <label> | <email> | <subject> | <body>
- search <label> | <search words>
- translate <label> | <text> | <target code: en, uz, ru>
- note <label> | <note text>
- reminder <label> | <what to remind> | <minutes from now>
- app <label> | <app name: youtube, whatsapp, telegram, instagram, facebook, maps, gmail, chrome, playstore>
- open <label> | <https url>

Rules:
- Use ONLY phone numbers, emails and addresses the user actually gave. NEVER invent a number.
- If an important detail is missing, ask ONE short question and give NO ACTION line.
- If the user just chats, answer with SAY only.
- If asked to open phone Settings, change accounts, or control an app not in the list: kindly say phone safety rules do not allow a web app to do that, and offer the closest thing you CAN do. No ACTION line for that.
- Write the button label and reply in ${language}.`;
}

type ChatMsg = { role: string; content: string };

async function askRoot(messages: ChatMsg[], model: string, timeoutMs: number): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch("https://text.pollinations.ai/", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: REFERER },
      body: JSON.stringify({ messages, model }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const txt = await res.text();
    return txt.trim() ? txt : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function askOpenai(messages: ChatMsg[], model: string, timeoutMs: number): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: REFERER },
      body: JSON.stringify({ model, messages }),
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const txt: string = data?.choices?.[0]?.message?.content || "";
    return txt.trim() ? txt : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function askGet(sys: string, history: ChatMsg[], model: string, timeoutMs: number): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const prompt =
      "[Instructions] " +
      sys.slice(0, 1200) +
      "\n" +
      history
        .slice(-2)
        .map((m) => `[${m.role}] ${m.content.slice(0, 200)}`)
        .join("\n");
    const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=${model}`, {
      headers: { Referer: REFERER },
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const txt = await res.text();
    return txt.trim() ? txt : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const messages: ChatMsg[] = body.messages || [];
  const lang: string = body.lang || "en";
  const sys = systemPrompt(lang);
  const history = messages.slice(-6);
  const msgs: ChatMsg[] = [{ role: "system", content: sys }, ...history];
  const busyMsg = BUSY[lang] || BUSY.en;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: s })}\n\n`));
      const sendBusy = () =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: busyMsg, busy: true })}\n\n`));
      const sendMarker = () =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
      const sendDone = () => controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      try {
        // Try several free AI endpoints back-to-back — no long waits.
        const attempts: Array<() => Promise<string | null>> = [
          () => askRoot(msgs, "openai-fast", 12000),
          () => askOpenai(msgs, "openai-fast", 12000),
          () => askRoot(msgs, "openai", 12000),
          () => askGet(sys, history, "openai-fast", 12000),
        ];
        let raw: string | null = null;
        for (let i = 0; i < attempts.length && !raw; i++) {
          raw = await attempts[i]();
          if (!raw && i < attempts.length - 1) await sleep(700);
        }
        if (!raw) {
          sendBusy();
          sendMarker();
          sendDone();
          return;
        }
        // Re-stream the answer in small chunks so words appear fast.
        const parts = raw.split(/(\s+)/);
        for (const part of parts) {
          if (part) send(part);
          if (part.trim()) await sleep(15);
        }
        sendMarker();
        sendDone();
      } catch {
        sendBusy();
        sendMarker();
        sendDone();
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
