import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { LocalStore } from "./local";
import { SupabaseRemote } from "./remote";
import type { DataStore } from "./store";
import { SyncedStore } from "./synced";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Supabase client + sync engine when configured; null for the local-only build. */
export const cloud: { sb: SupabaseClient; sync: SyncedStore } | null = (() => {
  if (!url || !anonKey || typeof window === "undefined") return null;
  const sb = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  return { sb, sync: new SyncedStore(new LocalStore(), new SupabaseRemote(sb)) };
})();

export const cloudConfigured = !!(url && anonKey);

export const store: DataStore = cloud?.sync ?? new LocalStore();
export * from "./store";
