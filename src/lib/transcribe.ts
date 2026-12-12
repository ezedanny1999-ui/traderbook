export class TranscribeUnavailableError extends Error {}

// Hint words help Whisper spell Nigerian trading terms and amounts correctly.
const HINT =
  "Nigerian trader voice note in English or Pidgin about sales and expenses. " +
  "Naira amounts like 45k, 5K, 2.5k, 2,000 naira, fifteen thousand. 'I use 5K take do transport.' Words: carton, kilo, chicken, turkey, fish, " +
  "titus, gizzard, keke, transport, fuel, NEPA, I sell, I pay, I buy.";

/** Transcribe a short audio clip to text. Provider: Groq Whisper (free tier). */
export async function transcribe(
  audio: Blob,
  filename: string,
  knownItems: string[] = [],
): Promise<{ text: string; language?: string }> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new TranscribeUnavailableError("GROQ_API_KEY is not set");

  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo");
  // The trader's own product names help Whisper spell them (e.g. "turkey", not "Toki").
  const words = knownItems.length ? ` This trader sells: ${knownItems.slice(0, 25).join(", ")}.` : "";
  form.append("prompt", (HINT + words).slice(0, 800));
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Groq STT error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = await res.json();
  return { text: String(data.text ?? "").trim(), language: data.language };
}
