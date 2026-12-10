// These two values are public by design (they are sent to every browser).
// Data is protected by Row Level Security in the database, not by hiding these.
// Environment variables override them if set.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  "https://egeawmjgmpntukzlsfqu.supabase.co";

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_udxSgeGbsTFX7Bv3-mi_gw_7rBCO5D5";
