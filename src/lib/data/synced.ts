/**
 * Local-first store with cloud sync.
 *
 * Every read and write goes to the on-device LocalStore, so the app is instant and works offline.
 * Writes are queued in an outbox and pushed to the cloud; changes from other devices are pulled
 * (on a timer, on reconnect and via realtime) and applied locally. Last write wins per record.
 */
import Dexie, { type Table } from "dexie";
import type { ID, Settings, TableName, Tables } from "../types";
import { TABLE_NAMES } from "../types";
import type { LocalStore } from "./local";
import type { Remote } from "./remote";
import type { BackupFile, DataStore } from "./store";

type SyncTable = TableName | "settings";
const SYNC_TABLES: SyncTable[] = ["settings", ...TABLE_NAMES];

interface OutboxItem { key: string; table: SyncTable | "file"; id: ID; op: "put" | "del"; at: number }
interface Meta { key: string; value: unknown }

class SyncDB extends Dexie {
  outbox!: Table<OutboxItem, string>;
  meta!: Table<Meta, string>;
  constructor(name: string) {
    super(name);
    this.version(1).stores({ outbox: "key, at", meta: "key" });
  }
}

export type SyncState = "idle" | "syncing" | "offline" | "error" | "paused";
export interface SyncStatus { state: SyncState; pending: number; lastSync?: string; error?: string }

export class SyncedStore implements DataStore {
  readonly kind = "supabase" as const;
  private sdb: SyncDB;
  private status: SyncStatus = { state: "paused", pending: 0 };
  private statusListeners = new Set<(s: SyncStatus) => void>();
  private running: Promise<void> | null = null;
  private again = false;
  private timer?: ReturnType<typeof setTimeout>;
  private enabled = false;
  private unsubRemote?: () => void;
  private interval?: ReturnType<typeof setInterval>;

  constructor(private local: LocalStore, private remote: Remote, name = "recon-sync") {
    this.sdb = new SyncDB(name);
  }

  /* ---------- DataStore: reads go to the device ---------- */
  list<K extends TableName>(table: K) { return this.local.list(table); }
  get<K extends TableName>(table: K, id: ID) { return this.local.get(table, id); }
  getSettings() { return this.local.getSettings(); }
  subscribe(cb: () => void) { return this.local.subscribe(cb); }

  /* ---------- DataStore: writes go to the device + outbox ---------- */
  async put<K extends TableName>(table: K, row: Tables[K]) { await this.local.put(table, row); await this.enqueue(table, row.id, "put"); }
  async remove<K extends TableName>(table: K, id: ID) { await this.local.remove(table, id); await this.enqueue(table, id, "del"); }
  async saveSettings(s: Settings) { await this.local.saveSettings(s); await this.enqueue("settings", "settings", "put"); }
  async putFile(blob: Blob) { const id = await this.local.putFile(blob); await this.enqueue("file", id, "put"); return id; }
  async removeFile(id: ID) { await this.local.removeFile(id); await this.enqueue("file", id, "del"); }

  async getFile(id: ID) {
    const hit = await this.local.getFile(id);
    if (hit || !this.enabled) return hit;
    const blob = await this.remote.downloadFile(id).catch(() => null);
    if (blob) await this.local.putFileAs(id, blob);
    return blob ?? undefined;
  }

  exportAll() { return this.local.exportAll(); }

  /** Restoring a backup replaces local data and uploads all of it. */
  async importAll(b: BackupFile) {
    await this.local.importAll(b);
    await this.enqueueEverything();
  }

  /** Clears this device only (cloud data is kept). */
  async clearAll() {
    await this.local.clearAll();
    await this.sdb.outbox.clear();
    await this.sdb.meta.clear();
    this.setStatus({ pending: 0 });
  }

  /* ---------- Sync control ---------- */
  getStatus() { return this.status; }
  onStatus(cb: (s: SyncStatus) => void) { this.statusListeners.add(cb); cb(this.status); return () => { this.statusListeners.delete(cb); }; }
  private setStatus(p: Partial<SyncStatus>) {
    this.status = { ...this.status, ...p };
    this.statusListeners.forEach((l) => l(this.status));
  }

  /** Call after sign-in. Runs the first sync (merging this device's data) and keeps syncing. */
  async start() {
    if (this.enabled) return;
    this.enabled = true;
    if (typeof navigator !== "undefined" && navigator.onLine === false && !(await this.meta("initialized"))) {
      this.enabled = false;
      throw new Error("You're offline. Connect to the internet for the first sync on this device.");
    }
    this.setStatus({ pending: await this.sdb.outbox.count() });
    // First sign-in waits for the cloud copy; later launches sync in the background.
    if (!(await this.meta("initialized"))) await this.firstSync();
    else void this.syncNow();
    this.unsubRemote = this.remote.subscribe(SYNC_TABLES, () => this.schedule(500));
    if (typeof window !== "undefined") {
      this.interval = setInterval(() => this.syncNow(), 60_000);
      window.addEventListener("online", this.onOnline);
      document.addEventListener("visibilitychange", this.onVisible);
    }
  }

  stop() {
    this.enabled = false;
    this.unsubRemote?.();
    clearInterval(this.interval);
    clearTimeout(this.timer);
    if (typeof window !== "undefined") {
      window.removeEventListener("online", this.onOnline);
      document.removeEventListener("visibilitychange", this.onVisible);
    }
    this.setStatus({ state: "paused" });
  }

  private onOnline = () => this.syncNow();
  private onVisible = () => { if (document.visibilityState === "visible") this.syncNow(); };

  pendingCount() { return this.sdb.outbox.count(); }

  /** Push local changes, then pull remote ones. Safe to call any time; runs are serialized. */
  syncNow(): Promise<void> {
    if (!this.enabled) return Promise.resolve();
    if (this.running) { this.again = true; return this.running; }
    this.running = (async () => {
      do {
        this.again = false;
        if (typeof navigator !== "undefined" && navigator.onLine === false) { this.setStatus({ state: "offline" }); break; }
        this.setStatus({ state: "syncing" });
        try {
          await this.push();
          await this.pull();
          this.setStatus({ state: "idle", error: undefined, lastSync: new Date().toISOString(), pending: await this.sdb.outbox.count() });
        } catch (e) {
          this.setStatus({ state: "error", error: (e as Error).message, pending: await this.sdb.outbox.count() });
          break;
        }
      } while (this.again);
    })().finally(() => { this.running = null; });
    return this.running;
  }

  private schedule(ms = 1500) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.syncNow(), ms);
  }

  private async enqueue(table: OutboxItem["table"], id: ID, op: OutboxItem["op"]) {
    await this.sdb.outbox.put({ key: `${table}:${id}`, table, id, op, at: Date.now() });
    this.setStatus({ pending: await this.sdb.outbox.count() });
    if (this.enabled) this.schedule();
  }

  private async enqueueEverything() {
    const items: OutboxItem[] = [];
    const at = Date.now();
    items.push({ key: "settings:settings", table: "settings", id: "settings", op: "put", at });
    for (const t of TABLE_NAMES) for (const r of await this.local.list(t)) items.push({ key: `${t}:${r.id}`, table: t, id: r.id, op: "put", at });
    for (const id of await this.local.fileIds()) items.push({ key: `file:${id}`, table: "file", id, op: "put", at });
    await this.sdb.outbox.bulkPut(items);
    this.setStatus({ pending: await this.sdb.outbox.count() });
    if (this.enabled) this.schedule(100);
  }

  private async meta<T>(key: string): Promise<T | undefined> { return (await this.sdb.meta.get(key))?.value as T | undefined; }
  private async setMeta(key: string, value: unknown) { await this.sdb.meta.put({ key, value }); }

  /**
   * First sign-in on this device: download the cloud copy, then upload anything only this device has.
   * Sample jobs are skipped if the cloud already has samples (another device seeded them).
   */
  private async firstSync() {
    this.setStatus({ state: "syncing" });
    try {
      // What this device had before connecting.
      const before = new Map<TableName, Tables[TableName][]>();
      for (const t of TABLE_NAMES) before.set(t, await this.local.list(t));
      const localSettings = await this.local.getSettings();

      const seen = await this.pull();
      const remoteHasSamples = [...(seen.get("projects")?.values() ?? [])].some((r) => (r.data as { sample?: boolean } | null)?.sample);
      const items: OutboxItem[] = [];
      const at = Date.now();
      for (const [t, rows] of before) {
        const drop: ID[] = [];
        for (const r of rows) {
          if (seen.get(t)?.has(r.id)) continue; // cloud already has it (cloud copy was applied)
          if ((r as { sample?: boolean }).sample && remoteHasSamples) { drop.push(r.id); continue; } // avoid duplicate samples
          items.push({ key: `${t}:${r.id}`, table: t, id: r.id, op: "put", at });
        }
        if (drop.length) {
          await this.local.bulkApply(t, [], drop);
          await this.sdb.outbox.bulkDelete(drop.map((id) => `${t}:${id}`));
        }
      }
      if (!seen.get("settings")?.size) {
        await this.local.applySettings(localSettings);
        items.push({ key: "settings:settings", table: "settings", id: "settings", op: "put", at });
      }
      for (const id of await this.local.fileIds()) items.push({ key: `file:${id}`, table: "file", id, op: "put", at });
      await this.sdb.outbox.bulkPut(items);
      await this.setMeta("initialized", true);
      this.setStatus({ pending: await this.sdb.outbox.count() });
    } catch (e) {
      this.setStatus({ state: "error", error: (e as Error).message });
      throw e;
    }
    void this.syncNow();
  }

  private async push() {
    const items = await this.sdb.outbox.orderBy("at").toArray();
    if (!items.length) return;
    const byTable = new Map<OutboxItem["table"], OutboxItem[]>();
    for (const it of items) byTable.set(it.table, [...(byTable.get(it.table) ?? []), it]);

    for (const [table, list] of byTable) {
      if (table === "file") {
        for (const it of list) {
          if (it.op === "put") {
            const blob = await this.local.getFile(it.id);
            if (blob) await this.remote.uploadFile(it.id, blob);
          } else await this.remote.deleteFile(it.id);
          await this.done(it);
        }
        continue;
      }
      const rows = [];
      for (const it of list) {
        const data = table === "settings" ? await this.local.getSettings() : await this.local.get(table as TableName, it.id);
        rows.push(it.op === "put" && data ? { id: it.id, data, deleted: false } : { id: it.id, data: null, deleted: true });
      }
      await this.remote.push(table, rows);
      for (const it of list) await this.done(it);
    }
  }

  /** Remove an outbox item unless it was re-queued while we were pushing. */
  private async done(it: OutboxItem) {
    await this.sdb.transaction("rw", this.sdb.outbox, async () => {
      const cur = await this.sdb.outbox.get(it.key);
      if (cur && cur.at === it.at) await this.sdb.outbox.delete(it.key);
    });
  }

  /** Returns the rows seen per table (used by the first sync). */
  private async pull() {
    const seen = new Map<SyncTable, Map<ID, { data: unknown; deleted: boolean }>>();
    const pending = new Set((await this.sdb.outbox.toArray()).map((x) => x.key));
    for (const table of SYNC_TABLES) {
      const cursorKey = `cursor:${table}`;
      const since = await this.meta<string>(cursorKey);
      // Small overlap guards against rows committed slightly out of timestamp order.
      const sinceSafe = since ? new Date(Date.parse(since) - 10_000).toISOString() : null;
      const rows = await this.remote.pull(table, sinceSafe);
      seen.set(table, new Map(rows.map((r) => [r.id, r])));
      if (!rows.length) continue;
      const fresh = rows.filter((r) => !pending.has(`${table}:${r.id}`));
      if (table === "settings") {
        const r = fresh.find((x) => x.id === "settings" && !x.deleted);
        if (r) await this.local.applySettings(r.data as Settings);
      } else {
        await this.local.bulkApply(
          table,
          fresh.filter((r) => !r.deleted && r.data).map((r) => r.data as Tables[typeof table]),
          fresh.filter((r) => r.deleted).map((r) => r.id),
        );
      }
      await this.setMeta(cursorKey, rows[rows.length - 1].updated_at);
    }
    return seen;
  }
}
