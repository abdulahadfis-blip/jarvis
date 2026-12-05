import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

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

async function askAI(messages: Array<{ role: string; content: string }>): Promise<{ reply: string; error?: string }> {
  // Try up to 3 times with growing delays (free service sometimes needs a retry)
  const delays = [0, 2000, 4000];

  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt] > 0) {
      await new Promise((r) => setTimeout(r, delays[attempt]));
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
          model: "openai",
        }),
      });

      if (response.ok) {
        const reply = await response.text();
        if (reply && reply.trim().length > 0) {
          return { reply };
        }
        // Empty reply — treat like a failure and retry
        continue;
      }

      if (response.status === 402 || response.status === 429) {
        // Free tier busy / rate limited — retry after delay
        continue;
      }

      // Other HTTP errors — retry once more anyway
      continue;
    } catch {
      // Network error — retry
      continue;
    }
  }

  return {
    reply: "My AI brain is taking a little break 😅 Wait about 10 seconds and ask me again!",
    error: "busy",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = body.messages || [];

    const { reply } = await askAI(messages);

    return NextResponse.json({ ok: true, reply });
  } catch (err) {
    console.error("Chat API error:", err);
    return NextResponse.json(
      { ok: false, reply: "Oops! Something went wrong. Try again!" },
      { status: 500 }
    );
  }
}
