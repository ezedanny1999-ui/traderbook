import { NextResponse } from "next/server";
import { answerQuestion } from "@/lib/agent";
import { loadBooks } from "@/lib/data";

export async function POST(request: Request) {
  const books = await loadBooks();
  if (!books) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 300) : "";
  if (!question) return NextResponse.json({ error: "Type a question first." }, { status: 400 });

  try {
    return NextResponse.json({ answer: await answerQuestion(books, question) });
  } catch (err) {
    console.error("ask failed", err);
    return NextResponse.json(
      { error: "The AI helper is not available right now. Try again in a minute." },
      { status: 503 },
    );
  }
}
