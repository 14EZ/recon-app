/**
 * Cloud side of sync. `Remote` is what the sync engine needs; `SupabaseRemote` implements it.
 * Tests use an in-memory implementation.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export interface RemoteRow { id: string; data: unknown; deleted: boolean; updated_at: string }

export interface Remote {
  /** Rows changed after `since` (ISO), oldest first. */
  pull(table: string, since: string | null): Promise<RemoteRow[]>;
  push(table: string, rows: { id: string; data: unknown; deleted: boolean }[]): Promise<void>;
  uploadFile(id: string, blob: Blob): Promise<void>;
  downloadFile(id: string): Promise<Blob | null>;
  deleteFile(id: string): Promise<void>;
  /** Calls back when any table changes on another device. */
  subscribe(tables: string[], onChange: () => void): () => void;
}

const PAGE = 1000;

export class SupabaseRemote implements Remote {
  constructor(private sb: SupabaseClient) {}

  async pull(table: string, since: string | null) {
    const out: RemoteRow[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = this.sb.from(table).select("id,data,deleted,updated_at").order("updated_at").order("id").range(from, from + PAGE - 1);
      if (since) q = q.gt("updated_at", since);
      const { data, error } = await q;
      if (error) throw new Error(`${table}: ${error.message}`);
      out.push(...(data as RemoteRow[]));
      if (!data || data.length < PAGE) return out;
    }
  }

  async push(table: string, rows: { id: string; data: unknown; deleted: boolean }[]) {
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await this.sb.from(table).upsert(rows.slice(i, i + 200), { onConflict: "id" });
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  }

  async uploadFile(id: string, blob: Blob) {
    const { error } = await this.sb.storage.from("files").upload(id, blob, { upsert: true, contentType: blob.type || "application/octet-stream" });
    if (error) throw new Error(`file upload: ${error.message}`);
  }

  async downloadFile(id: string) {
    const { data, error } = await this.sb.storage.from("files").download(id);
    if (error) return null;
    return data;
  }

  async deleteFile(id: string) {
    await this.sb.storage.from("files").remove([id]);
  }

  subscribe(tables: string[], onChange: () => void) {
    let ch = this.sb.channel("recon-sync");
    for (const t of tables) ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t }, onChange);
    ch.subscribe();
    return () => { this.sb.removeChannel(ch); };
  }
}
