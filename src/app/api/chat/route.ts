import { NextRequest, NextResponse } from "next/server";
import ZAI from "z-ai-web-dev-sdk";

export const runtime = "nodejs";

const ZAI_CONFIG = {
  baseUrl: "https://internal-api.z.ai/v1",
  apiKey: "Z.ai",
  chatId: "chat-7b10a0f3-f756-4436-8cec-13a3201c995e",
  userId: "decacd9b-33c5-4461-a513-4f385b85a6d4",
  token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoiZGVjYWNkOWItMzNjNS00NDYxLWE1MTMtNGYzODViODVhNmQ0IiwiY2hhdF9pZCI6ImNoYXQtN2IxMGEwZjMtZjc1Ni00NDM2LThjZWMtMTNhMzIwMWM5OTVlIiwicGxhdGZvcm0iOiJ6YWkifQ.7qCRLkrQTpM6o58jiYf0eWaggON82BWj4EBrbCIZUGg",
  stage: "default",
  diskRetire: true,
};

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
    const zai = new ZAI(ZAI_CONFIG as any);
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
