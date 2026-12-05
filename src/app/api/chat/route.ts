import { NextRequest, NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";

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

Always be kind and positive!`;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages = body.messages || [];
    const zai = await ZAI.create();
    const response = await zai.chat.completions.create({
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      temperature: 0.7,
      maxTokens: 500,
    });
    const reply = response.choices?.[0]?.message?.content || "Sorry, I didn't catch that.";
    return NextResponse.json({ ok: true, reply });
  } catch (err) {
    console.error("Chat API error:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ ok: false, reply: `Oops! Something went wrong: ${msg}` }, { status: 500 });
  }
}
