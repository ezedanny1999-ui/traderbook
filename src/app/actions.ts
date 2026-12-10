"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const LANGUAGES = ["en", "pcm", "ig", "yo", "ha"];

export async function saveProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const businessName = String(formData.get("business_name") ?? "").trim();
  const language = String(formData.get("preferred_language") ?? "en");
  if (!businessName) redirect("/onboarding?error=name");

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    business_name: businessName.slice(0, 80),
    preferred_language: LANGUAGES.includes(language) ? language : "en",
  });
  if (error) {
    console.error("saveProfile failed", error);
    redirect(
      `/onboarding?error=save&detail=${encodeURIComponent(error.message)}`,
    );
  }

  redirect("/home");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
