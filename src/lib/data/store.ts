/**
 * Backend-agnostic data store contract.
 *
 * The app only talks to this interface. Today it is backed by IndexedDB in the
 * browser (local.ts). When Supabase is ready, implement the same interface in
 * supabase.ts (tables with the same names, files in Supabase Storage) and switch
 * the export in ./index.ts. Nothing else in the app should need to change.
 */
import type { ID, Settings, TableName, Tables } from "../types";

export interface BackupFile {
  version: 1;
  exportedAt: string;
  settings: Settings;
  tables: { [K in TableName]: Tables[K][] };
  files: { id: ID; type: string; dataUrl: string }[];
}

export interface DataStore {
  readonly kind: "local" | "supabase";
  list<K extends TableName>(table: K): Promise<Tables[K][]>;
  get<K extends TableName>(table: K, id: ID): Promise<Tables[K] | undefined>;
  put<K extends TableName>(table: K, row: Tables[K]): Promise<void>;
  remove<K extends TableName>(table: K, id: ID): Promise<void>;

  putFile(blob: Blob): Promise<ID>;
  getFile(id: ID): Promise<Blob | undefined>;
  removeFile(id: ID): Promise<void>;

  getSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;

  exportAll(): Promise<BackupFile>;
  importAll(b: BackupFile): Promise<void>;
  clearAll(): Promise<void>;

  /** Called after any write; returns an unsubscribe function. */
  subscribe(cb: () => void): () => void;
}

export function uid(): ID {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
