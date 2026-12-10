import { saveProfile } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "pcm", label: "Pidgin" },
  { value: "ig", label: "Igbo" },
  { value: "yo", label: "Yoruba" },
  { value: "ha", label: "Hausa" },
];

export default async function OnboardingPage({
  searchParams,
}: PageProps<"/onboarding">) {
  const { error, detail } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("business_name, preferred_language")
    .eq("id", user!.id)
    .maybeSingle();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-10">
      <h1 className="text-3xl font-extrabold">Let&apos;s set up your books</h1>
      <p className="mt-2 text-foreground/70">Two quick questions.</p>

      <form action={saveProfile} className="mt-8 space-y-6">
        <label className="block">
          <span className="mb-1 block font-medium">
            What is your business called?
          </span>
          <input
            name="business_name"
            required
            maxLength={80}
            defaultValue={profile?.business_name ?? ""}
            placeholder="e.g. Mama Chioma Frozen Foods"
            className="h-14 w-full rounded-2xl border border-black/10 bg-white px-4 text-lg outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>

        <fieldset>
          <legend className="mb-2 font-medium">
            Which language do you prefer?
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {LANGUAGES.map((l) => (
              <label
                key={l.value}
                className="flex h-14 cursor-pointer items-center justify-center rounded-2xl border border-black/10 bg-white text-lg font-medium has-[:checked]:border-brand has-[:checked]:bg-brand-light has-[:checked]:text-brand"
              >
                <input
                  type="radio"
                  name="preferred_language"
                  value={l.value}
                  defaultChecked={
                    (profile?.preferred_language ?? "en") === l.value
                  }
                  className="sr-only"
                />
                {l.label}
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="rounded-xl bg-red-50 p-3 text-money-out">
            {error === "name"
              ? "Please enter your business name."
              : "We couldn't save that. Please try again."}
            {detail && (
              <span className="mt-1 block text-sm opacity-80">
                Details: {String(detail)}
              </span>
            )}
          </p>
        )}

        <button
          type="submit"
          className="h-14 w-full rounded-2xl bg-brand text-lg font-semibold text-white"
        >
          Continue
        </button>
      </form>
    </main>
  );
}
