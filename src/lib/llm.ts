import Anthropic from "@anthropic-ai/sdk";

export class LlmUnavailableError extends Error {}

/** Plain text completion. Groq (free) if GROQ_API_KEY is set, else Claude. */
export async function complete(system: string, user: string): Promise<string> {
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
        temperature: 0.3,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Groq error ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    return String(data?.choices?.[0]?.message?.content ?? "").trim();
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) {
    const client = new Anthropic({ apiKey: anthropicKey });
    const response = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      max_tokens: 600,
      system,
      messages: [{ role: "user", content: user }],
    });
    return response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
  }

  throw new LlmUnavailableError("No AI key set");
}

export const LANGUAGE_NAMES: Record<string, string> = {
  en: "simple English",
  pcm: "Nigerian Pidgin",
  ig: "Igbo (keep numbers and Naira amounts in digits)",
  yo: "Yoruba (keep numbers and Naira amounts in digits)",
  ha: "Hausa (keep numbers and Naira amounts in digits)",
};
