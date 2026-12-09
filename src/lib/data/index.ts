import { LocalStore } from "./local";
import type { DataStore } from "./store";

// Swap this line for `new SupabaseStore(...)` once Supabase credentials exist.
export const store: DataStore = new LocalStore();
export * from "./store";
