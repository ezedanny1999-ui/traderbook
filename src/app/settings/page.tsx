import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, CheckCircle2, LogOut, Tag } from "lucide-react";
import { clearMyData, loadSampleWeek, signOut, updateSettings } from "@/app/actions";
import BottomNav from "@/components/BottomNav";
import { createClient } from "@/lib/supabase/server";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "pcm", label: "Pidgin" },
  { value: "ig", label: "Igbo" },
  { value: "yo", label: "Yoruba" },
  { value: "ha", label: "Hausa" },
];

const NOTICES: Record<string, { ok: boolean; text: string }> = {
  saved: { ok: true, text: "Saved." },
  sample: { ok: true, text: "Sample data added. Check Insights, My books and Reports." },
  cleared: { ok: true, text: "All your entries and prices were deleted." },
  confirm: { ok: false, text: "Tick the box to confirm before deleting." },
  error: { ok: false, text: "Something went wrong. Please try again." },
};

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { done } = await searchParams;
  const notice = typeof done === "string" ? NOTICES[done] : undefined;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  const card = "rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5";

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <header className="flex items-center gap-3">
          <Link
            href="/home"
            aria-label="Back"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-black/5"
          >
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold">Settings</h1>
            <p className="text-sm text-foreground/60">{user.email}</p>
          </div>
        </header>

        {notice && (
          <p
            className={`flex items-center gap-2 rounded-xl p-3 ${
              notice.ok ? "bg-brand-light text-brand" : "bg-red-50 text-money-out"
            }`}
          >
            {notice.ok && <CheckCircle2 size={18} />} {notice.text}
          </p>
        )}

        <form action={updateSettings} className={card}>
          <h2 className="text-lg font-bold">Your business</h2>
          <input
            name="business_name"
            required
            maxLength={80}
            defaultValue={profile?.business_name ?? ""}
            className="mt-3 h-12 w-full rounded-xl border border-black/10 px-3 text-lg outline-none focus:border-brand"
          />
          <p className="mt-4 font-medium">Language for summaries and answers</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {LANGUAGES.map((l) => (
              <label
                key={l.value}
                className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-black/10 font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light has-[:checked]:text-brand"
              >
                <input
                  type="radio"
                  name="preferred_language"
                  value={l.value}
                  defaultChecked={(profile?.preferred_language ?? "en") === l.value}
                  className="sr-only"
                />
                {l.label}
              </label>
            ))}
          </div>
          <button type="submit" className="mt-4 h-12 w-full rounded-xl bg-brand font-semibold text-white">
            Save
          </button>
        </form>

        <Link href="/prices" className={`${card} flex items-center justify-between font-semibold`}>
          <span className="flex items-center gap-2">
            <Tag size={18} className="text-brand" /> My cost prices
          </span>
          <span className="text-brand">→</span>
        </Link>

        <section className={card}>
          <h2 className="text-lg font-bold">Demo data</h2>
          <p className="mt-1 text-sm text-foreground/60">
            Fill this account with six realistic weeks for a frozen-food seller (chicken, turkey, titus,
            gizzard), so you can explore the charts and reports. Today stays empty.
          </p>
          <form action={loadSampleWeek}>
            <button
              type="submit"
              className="mt-3 h-12 w-full rounded-xl bg-white font-semibold text-brand ring-1 ring-brand/30"
            >
              Add sample data (6 weeks)
            </button>
          </form>

          <form action={clearMyData} className="mt-5 border-t border-black/5 pt-4">
            <label className="flex items-start gap-2 text-sm text-foreground/70">
              <input type="checkbox" name="confirm" value="yes" className="mt-0.5 h-4 w-4 accent-[#b91c1c]" />
              Yes, delete all my entries and cost prices. This cannot be undone.
            </label>
            <button
              type="submit"
              className="mt-3 h-11 w-full rounded-xl bg-red-50 font-semibold text-money-out"
            >
              Delete all my data
            </button>
          </form>
        </section>

        <form action={signOut}>
          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-foreground/70 ring-1 ring-black/10"
          >
            <LogOut size={18} /> Sign out
          </button>
        </form>
      </main>
      <BottomNav />
    </>
  );
}
