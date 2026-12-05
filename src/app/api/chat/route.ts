import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const LANG_NAMES: Record<string, string> = {
  en: "English",
  uz: "Uzbek (Latin script)",
  ru: "Russian",
};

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

export async function POST(req: NextRequest) {
  const body = await req.json();
  const messages: Array<{ role: string; content: string }> = body.messages || [];
  const lang: string = body.lang || "en";
  const sys = systemPrompt(lang);
  const history = messages.slice(-6);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (s: string) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: s })}\n\n`));
      const sendDone = () => controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      try {
        let res = await fetch("https://text.pollinations.ai/", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Referer: "https://jarvis-iota-rust.vercel.app",
          },
          body: JSON.stringify({
            messages: [{ role: "system", content: sys }, ...history],
            model: "openai-fast",
          }),
        });
        if (!res.ok || !res.body) {
          // Retry once with the standard model.
          res = await fetch("https://text.pollinations.ai/", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Referer: "https://jarvis-iota-rust.vercel.app",
            },
            body: JSON.stringify({
              messages: [{ role: "system", content: sys }, ...history],
              model: "openai",
            }),
          });
        }
        if (!res.ok || !res.body) {
          send("SAY: Sorry, my brain is busy right now. Please try again in a moment!");
          sendDone();
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          if (chunk) send(chunk);
        }
        sendDone();
      } catch {
        send("SAY: Sorry, my brain is busy right now. Please try again in a moment!");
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
