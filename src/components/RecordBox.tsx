"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Loader2,
  Mic,
  Square,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { saveEntries, type NewEntry } from "@/app/actions";
import { normItem, saleCost, type CostMap, type PriceUpdate } from "@/lib/costs";
import type { FollowUp } from "@/lib/parse";
import { formatNaira } from "@/lib/money";

const CATEGORIES = [
  "stock",
  "transport",
  "fuel",
  "rent",
  "staff",
  "electricity",
  "personal",
  "other",
];

const EXAMPLES = [
  "I sell 6 carton of chicken 45k",
  "I pay 3k for transport",
  "Sold 2 turkey 18,500 each, bought fuel 5k",
];

type Draft = NewEntry & { key: number };

function toEntry(d: Draft): NewEntry {
  return {
    type: d.type,
    amount_naira: d.amount_naira,
    item: d.item,
    quantity: d.quantity,
    unit: d.unit,
    category: d.category,
    note: d.note,
    unit_cost_naira: d.unit_cost_naira ?? null,
  };
}

let nextKey = 1;
const blank = (): Draft => ({
  key: nextKey++,
  type: "sale",
  amount_naira: 0,
  item: null,
  quantity: null,
  unit: null,
  category: null,
  note: null,
});

export default function RecordBox({ costs }: { costs: CostMap }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [prices, setPrices] = useState<PriceUpdate[]>([]);
  // A question we asked about the last message ("How much did you sell the chicken for?").
  const [pendingQuestion, setPendingQuestion] = useState<{ previous: string; question: string } | null>(null);
  const [followUp, setFollowUp] = useState<FollowUp | null>(null);
  const [rawInput, setRawInput] = useState<string | null>(null);
  const [source, setSource] = useState<"voice" | "text" | "manual">("text");
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "info" | "ok"; text: string } | null>(null);

  async function read(input: string = text, from: "voice" | "text" = "text") {
    if (!input.trim()) return;
    setReading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: input, followUp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "error", text: data.error ?? "Something went wrong." });
        if (data.manual) startManual(text);
        return;
      }
      setFollowUp(null);
      setPendingQuestion(
        data.needs_clarification
          ? { previous: followUp ? `${followUp.previous} … ${input}` : input, question: data.needs_clarification }
          : null,
      );
      if (data.entries.length === 0 && (data.price_updates ?? []).length === 0) {
        if (data.needs_clarification) {
          setFollowUp({
            previous: followUp ? `${followUp.previous} … ${input}` : input,
            question: data.needs_clarification,
            alreadySaved: followUp?.alreadySaved ?? [],
          });
        }
        setMessage({
          kind: "info",
          text:
            data.needs_clarification ??
            "I didn't find any sale or expense there. Try e.g. “I sell 2 carton fish 30k”.",
        });
        return;
      }
      setDrafts(data.entries.map((e: NewEntry) => ({ ...e, key: nextKey++ })));
      setPrices(data.price_updates ?? []);
      setRawInput(input);
      setSource(from);
      if (data.needs_clarification) {
        setMessage({ kind: "info", text: data.needs_clarification });
      }
    } catch {
      setMessage({ kind: "error", text: "No connection. Check your internet and try again." });
    } finally {
      setReading(false);
    }
  }

  async function startRecording() {
    setMessage(null);
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMessage({ kind: "error", text: "Voice recording doesn't work in this browser. Please type it instead." });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(
        (t) => MediaRecorder.isTypeSupported?.(t),
      );
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 32000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
        sendAudio(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 60) stopRecording();
          return s + 1;
        });
      }, 1000);
    } catch {
      setMessage({
        kind: "error",
        text: "I couldn't use your microphone. Allow microphone access for this site, or type it instead.",
      });
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setRecording(false);
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  async function sendAudio(blob: Blob) {
    if (blob.size < 1000) {
      setMessage({ kind: "info", text: "That was too short. Hold on a moment, then speak." });
      return;
    }
    setTranscribing(true);
    try {
      const form = new FormData();
      form.append("audio", blob, "note");
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ kind: "error", text: data.error ?? "Something went wrong. Please type it instead." });
        return;
      }
      setText(data.text);
      setTranscribing(false);
      await read(data.text, "voice");
    } catch {
      setMessage({ kind: "error", text: "No connection. Check your internet and try again." });
    } finally {
      setTranscribing(false);
    }
  }

  function startManual(raw: string | null = null) {
    setDrafts([blank()]);
    setPrices([]);
    setRawInput(raw);
    setSource("manual");
  }

  function update(key: number, patch: Partial<Draft>) {
    setDrafts((ds) => ds?.map((d) => (d.key === key ? { ...d, ...patch } : d)) ?? null);
  }

  async function confirm() {
    if (!drafts) return;
    if (drafts.length === 0 && prices.length === 0) return;
    if (drafts.some((d) => !(d.amount_naira > 0))) {
      setMessage({ kind: "error", text: "Every entry needs an amount." });
      return;
    }
    setSaving(true);
    const result = await saveEntries(drafts.map(toEntry), prices, rawInput, source);
    setSaving(false);
    if (!result.ok) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    if (pendingQuestion) {
      setFollowUp({
        previous: pendingQuestion.previous,
        question: pendingQuestion.question,
        alreadySaved: drafts.map((d) => `₦${d.amount_naira} ${d.item ?? d.category ?? d.type}`),
      });
    }
    const n = drafts.length;
    const p = prices.length;
    setDrafts(null);
    setPrices([]);
    setText("");
    setRawInput(null);
    const savedText =
      n === 0
        ? "Cost prices updated ✅"
        : `${n === 1 ? "Saved to your books" : `${n} entries saved`}${p ? " and prices updated" : ""} ✅`;
    setMessage(
      pendingQuestion
        ? { kind: "info", text: `${savedText} One more thing: ${pendingQuestion.question} Just say or type the answer.` }
        : { kind: "ok", text: savedText },
    );
    setPendingQuestion(null);
    router.refresh();
  }

  function cancel() {
    setDrafts(null);
    setPrices([]);
    setPendingQuestion(null);
    setFollowUp(null);
    setMessage(null);
  }

  // ---------- Confirm sheet ----------
  if (drafts) {
    return (
      <section className="mt-6">
        <h2 className="text-lg font-bold">Is this correct?</h2>
        {rawInput && (
          <p className="mt-2 rounded-xl bg-white px-3 py-2 text-sm text-foreground/75 ring-1 ring-black/5">
            <span className="font-semibold">{source === "voice" ? "I heard: " : "You wrote: "}</span>
            “{rawInput}”
          </p>
        )}
        <p className="mt-2 text-sm text-foreground/60">Check the amounts, then tap Save.</p>

        <ul className="mt-3 space-y-3">
          {drafts.map((d) => {
            const isSale = d.type === "sale";
            return (
              <li
                key={d.key}
                className={`rounded-2xl bg-white p-4 shadow-sm ring-2 ${isSale ? "ring-money-in/30" : "ring-money-out/30"}`}
              >
                <div className="flex items-center gap-2">
                  <div className="flex rounded-xl bg-background p-1 text-sm font-semibold">
                    {(["sale", "expense"] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          update(d.key, {
                            type: t,
                            category: t === "expense" ? d.category ?? "other" : null,
                          })
                        }
                        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 ${
                          d.type === t
                            ? t === "sale"
                              ? "bg-money-in text-white"
                              : "bg-money-out text-white"
                            : "text-foreground/60"
                        }`}
                      >
                        {t === "sale" ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                        {t === "sale" ? "Money in" : "Money out"}
                      </button>
                    ))}
                  </div>
                  {drafts.length > 1 && (
                    <button
                      type="button"
                      aria-label="Remove"
                      onClick={() => setDrafts(drafts.filter((x) => x.key !== d.key))}
                      className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-foreground/50"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>

                <label className="mt-3 flex items-center rounded-xl border border-black/10 px-3 focus-within:border-brand">
                  <span className="text-2xl font-bold text-foreground/50">₦</span>
                  <input
                    inputMode="decimal"
                    value={d.amount_naira ? String(d.amount_naira) : ""}
                    onChange={(e) =>
                      update(d.key, {
                        amount_naira: Number(e.target.value.replace(/[^\d.]/g, "")) || 0,
                      })
                    }
                    placeholder="0"
                    className="h-14 w-full bg-transparent px-2 text-2xl font-bold outline-none"
                    aria-label="Amount in Naira"
                  />
                </label>
                {d.amount_naira > 0 && (
                  <p className={`mt-1 text-sm font-medium ${isSale ? "text-money-in" : "text-money-out"}`}>
                    {formatNaira(d.amount_naira * 100)}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-[1fr_5rem] gap-2">
                  <input
                    value={d.item ?? ""}
                    onChange={(e) => update(d.key, { item: e.target.value || null })}
                    placeholder={isSale ? "What did you sell?" : "What for? (optional)"}
                    className="h-12 rounded-xl border border-black/10 px-3 outline-none focus:border-brand"
                  />
                  <input
                    inputMode="decimal"
                    value={d.quantity ?? ""}
                    onChange={(e) =>
                      update(d.key, { quantity: Number(e.target.value) || null })
                    }
                    placeholder="Qty"
                    className="h-12 rounded-xl border border-black/10 px-3 outline-none focus:border-brand"
                  />
                </div>

                {isSale && <SaleProfit d={d} costs={costs} onCost={(v) => update(d.key, { unit_cost_naira: v })} />}

                {!isSale && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => update(d.key, { category: c })}
                        className={`rounded-full px-3 py-1.5 text-sm capitalize ${
                          d.category === c
                            ? "bg-money-out text-white"
                            : "bg-background text-foreground/70"
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {prices.length > 0 && (
          <div className="mt-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
            <p className="font-semibold">🏷️ New cost prices</p>
            <ul className="mt-2 space-y-2">
              {prices.map((p, i) => (
                <li key={`${p.item}-${i}`} className="flex items-center justify-between gap-2">
                  <span className="capitalize">
                    {p.item}
                    <span className="text-foreground/60">
                      {" "}
                      · {formatNaira(p.unit_cost_naira * 100)}
                      {p.unit ? ` per ${p.unit}` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="Remove price"
                    onClick={() => setPrices(prices.filter((_, j) => j !== i))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-foreground/50"
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          type="button"
          onClick={() => setDrafts([...drafts, blank()])}
          className="mt-3 flex items-center gap-1 font-medium text-brand"
        >
          <Plus size={18} /> Add another
        </button>

        {message && <Message {...message} />}

        <div className="mt-4 grid grid-cols-[auto_1fr] gap-3">
          <button
            type="button"
            onClick={cancel}
            className="flex h-14 items-center gap-1 rounded-2xl bg-white px-5 font-semibold text-foreground/70 ring-1 ring-black/10"
          >
            <X size={18} /> Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={saving}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-lg font-semibold text-white disabled:opacity-60"
          >
            {saving ? <Loader2 className="animate-spin" size={20} /> : <Check size={20} />}
            Save
          </button>
        </div>
      </section>
    );
  }

  // ---------- Input box ----------
  return (
    <section className="mt-6">
      <h2 className="text-lg font-bold">What did you sell or spend?</h2>

      <div className="mt-4 flex flex-col items-center">
        <button
          type="button"
          onClick={recording ? stopRecording : startRecording}
          disabled={transcribing || reading}
          aria-label={recording ? "Stop recording" : "Start voice note"}
          className={`relative flex h-28 w-28 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-60 ${
            recording ? "bg-money-out" : "bg-brand"
          }`}
        >
          {recording && (
            <span className="absolute inset-0 animate-ping rounded-full bg-money-out/40" />
          )}
          {transcribing || reading ? (
            <Loader2 className="animate-spin" size={44} />
          ) : recording ? (
            <Square size={40} fill="currentColor" />
          ) : (
            <Mic size={48} />
          )}
        </button>
        <p className="mt-3 text-center font-medium text-foreground/70">
          {recording
            ? `Listening… ${seconds}s · tap to stop`
            : transcribing
              ? "Listening to your voice note…"
              : reading
                ? "Reading…"
                : "Tap and talk. English or Pidgin."}
        </p>
      </div>

      <p className="mt-5 text-center text-sm text-foreground/50">or type it</p>
      <div className="mt-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-brand/40">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              read();
            }
          }}
          rows={3}
          maxLength={1000}
          placeholder={
            followUp
              ? `Answer: ${followUp.question}`
              : "e.g. I sell 6 carton of chicken 45k, I pay 3k for transport"
          }
          className="w-full resize-none bg-transparent text-lg outline-none"
        />
        <button
          type="button"
          onClick={() => read()}
          disabled={reading || transcribing || !text.trim()}
          className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-white disabled:opacity-50"
        >
          {reading ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
          {reading ? "Reading…" : "Record it"}
        </button>
      </div>

      {message && <Message {...message} />}

      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setText(ex)}
            className="rounded-full bg-white px-3 py-1.5 text-sm text-foreground/70 ring-1 ring-black/5"
          >
            {ex}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => startManual(null)}
        className="mt-3 text-sm font-medium text-brand"
      >
        Or add an entry by hand
      </button>
    </section>
  );
}

function Message({ kind, text }: { kind: "error" | "info" | "ok"; text: string }) {
  const style =
    kind === "error"
      ? "bg-red-50 text-money-out"
      : kind === "ok"
        ? "bg-brand-light text-brand"
        : "bg-amber-50 text-amber-800";
  return <p className={`mt-3 rounded-xl p-3 ${style}`}>{text}</p>;
}

function SaleProfit({
  d,
  costs,
  onCost,
}: {
  d: Draft;
  costs: CostMap;
  onCost: (v: number | null) => void;
}) {
  const item = normItem(d.item);
  const cost = saleCost(d, costs);
  if (!item) return null;
  if (!d.quantity) {
    return <p className="mt-2 text-sm text-foreground/55">Add the quantity to see your profit on this sale.</p>;
  }
  const unitWord = d.unit || item;
  if (cost != null && !d.unit_cost_naira) {
    const profit = d.amount_naira * 100 - cost;
    return (
      <p className="mt-3 rounded-xl bg-background px-3 py-2 text-sm">
        Cost {formatNaira(cost)} ·{" "}
        <span className={`font-bold ${profit >= 0 ? "text-money-in" : "text-money-out"}`}>
          {profit >= 0 ? "Profit" : "Loss"} {formatNaira(Math.abs(profit))}
        </span>
      </p>
    );
  }
  const profit = cost != null ? d.amount_naira * 100 - cost : null;
  return (
    <div className="mt-3 rounded-xl bg-amber-50 p-3">
      <label className="block text-sm font-medium text-amber-900">
        How much did one {unitWord} of {item} cost you?
        <span className="mt-1 flex items-center rounded-lg bg-white px-2 ring-1 ring-amber-200">
          <span className="font-bold text-foreground/50">₦</span>
          <input
            inputMode="decimal"
            value={d.unit_cost_naira ? String(d.unit_cost_naira) : ""}
            onChange={(e) => onCost(Number(e.target.value.replace(/[^\d.]/g, "")) || null)}
            placeholder="optional"
            className="h-10 w-full bg-transparent px-1 outline-none"
          />
        </span>
      </label>
      {profit != null && (
        <p className={`mt-2 text-sm font-bold ${profit >= 0 ? "text-money-in" : "text-money-out"}`}>
          {profit >= 0 ? "Profit" : "Loss"} {formatNaira(Math.abs(profit))} on this sale
        </p>
      )}
    </div>
  );
}
