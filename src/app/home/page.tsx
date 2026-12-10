import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("business_name")
    .eq("id", user!.id)
    .maybeSingle();

  if (!profile?.business_name) redirect("/onboarding");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-8">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm text-foreground/60">Welcome back</p>
          <h1 className="text-2xl font-extrabold">{profile.business_name}</h1>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            aria-label="Sign out"
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-foreground/70 ring-1 ring-black/5"
          >
            <LogOut size={20} />
          </button>
        </form>
      </header>

      <section className="mt-8 rounded-3xl bg-brand p-6 text-white">
        <p className="text-white/80">Today&apos;s profit</p>
        <p className="mt-1 text-4xl font-extrabold">₦0</p>
        <p className="mt-2 text-sm text-white/70">
          Recording sales by voice and text is coming next.
        </p>
      </section>
    </main>
  );
}
