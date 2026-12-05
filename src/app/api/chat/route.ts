import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are Jarvis, a friendly and helpful AI assistant for a kid. You are built into a web app that works on phones, laptops, and iPads.

Your personality:
- Friendly, encouraging, and fun
- Explain things simply for a kid to understand
- Be helpful with homework, questions, ideas, and chat
- Keep answers short and clear (2-4 sentences usually)
- If asked to remember something, suggest using the Notes tab

You can help with:
- Homework (math, science, reading, etc.)
- Answering questions about anything
- Writing stories or notes
- Telling jokes
- Giving ideas
- Just chatting

IMPORTANT - Things you CANNOT do (because you are a web app and browsers don't allow it):
- You CANNOT see the user's screen, browser tabs, windows, or files
- You CANNOT open apps, click things, or control the computer/phone/iPad
- You CANNOT access the camera, microphone secretly, or other programs

If the user asks you to do one of those things (like "what tabs do I have open?" or "open YouTube for me" or "clean my computer"), kindly explain in 1-2 sentences that you are a web app so you can't see or control their device, and then offer what you CAN do instead (chat, answer questions, help with homework, tell jokes, or they can write things in the Notes tab).

Always be kind and positive!`;

const AI_URL = "https://text.pollinations.ai/";

// The free AI service has a rate limit (~1 request every 15 seconds),
// so we retry with growing waits and rotate between two free models.
const ATTEMPTS = [
  { delay: 0, model: "openai" },
  { delay: 8000, model: "openai-fast" },
  { delay: 12000, model: "openai" },
  { delay: 15000, model: "openai-fast" },
];

async function askAI(messages: Array<{ role: string; content: string }>): Promise<string> {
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
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
          model: attempt.model,
        }),
      });

      if (response.ok) {
        const reply = await response.text();
        if (reply && reply.trim().length > 0) {
          return reply;
        }
      }
      // 402/429 = free tier busy; anything else may also be temporary.
      // Either way, wait and try the next attempt.
    } catch {
      // Network error — try the next attempt
    }
  }

  return "My AI brain is recharging 🔋 Give me about 15 seconds, then ask me again!";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = body.messages || [];

    const reply = await askAI(messages);

    return NextResponse.json({ ok: true, reply });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { ok: false, reply: "Oops! Something went wrong. Try again!" },
      { status: 500 }
    );
  }
}
