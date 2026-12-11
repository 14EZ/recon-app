import Dexie, { type Table } from "dexie";
import type { ID, Settings, TableName, Tables } from "../types";
import { TABLE_NAMES } from "../types";
import { DEFAULT_SETTINGS } from "./defaults";
import { type BackupFile, type DataStore, uid } from "./store";

class ReconDB extends Dexie {
  projects!: Table<Tables["projects"], ID>;
  phases!: Table<Tables["phases"], ID>;
  logs!: Table<Tables["logs"], ID>;
  tasks!: Table<Tables["tasks"], ID>;
  photos!: Table<Tables["photos"], ID>;
  customers!: Table<Tables["customers"], ID>;
  activity!: Table<Tables["activity"], ID>;
  events!: Table<Tables["events"], ID>;
  contacts!: Table<Tables["contacts"], ID>;
  documents!: Table<Tables["documents"], ID>;
  files!: Table<{ id: ID; blob: Blob }, ID>;
  settings!: Table<Settings, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      projects: "id, status, customerId, updatedAt",
      phases: "id, projectId",
      logs: "id, projectId, at",
      tasks: "id, projectId, status, dueDate",
      photos: "id, projectId, uploadedAt",
      customers: "id, name",
      activity: "id, at, projectId",
      files: "id",
      settings: "id",
    });
    this.version(2).stores({
      events: "id, projectId, date",
      contacts: "id, name",
      documents: "id, projectId",
    });
  }
}

async function blobToDataUrl(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type || "application/octet-stream"};base64,${btoa(bin)}`;
}

async function dataUrlToBlob(url: string): Promise<Blob> {
  const [head, data] = url.split(",");
  const mime = head.match(/data:(.*?);/)?.[1] ?? "application/octet-stream";
  const bin = atob(data);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export class LocalStore implements DataStore {
  readonly kind = "local" as const;
  private db: ReconDB;
  private listeners = new Set<() => void>();

  constructor(name = "recon-app") {
    this.db = new ReconDB(name);
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      // Keep multiple open tabs in sync.
      const ch = new BroadcastChannel(name);
      ch.onmessage = () => this.listeners.forEach((l) => l());
      this.channel = ch;
    }
  }
  private channel?: BroadcastChannel;

  private emit() {
    this.listeners.forEach((l) => l());
    this.channel?.postMessage("change");
  }

  private t<K extends TableName>(table: K): Table<Tables[K], ID> {
    return this.db[table] as unknown as Table<Tables[K], ID>;
  }

  list<K extends TableName>(table: K) { return this.t(table).toArray(); }
  get<K extends TableName>(table: K, id: ID) { return this.t(table).get(id); }
  async put<K extends TableName>(table: K, row: Tables[K]) { await this.t(table).put(row); this.emit(); }
  async remove<K extends TableName>(table: K, id: ID) { await this.t(table).delete(id); this.emit(); }

  async putFile(blob: Blob) { const id = uid(); await this.db.files.put({ id, blob }); return id; }
  /** Store a file under a known id (used when downloading from the cloud). */
  async putFileAs(id: ID, blob: Blob) { await this.db.files.put({ id, blob }); }
  async fileIds() { return (await this.db.files.toCollection().primaryKeys()) as ID[]; }
  /** Apply many remote changes with a single change notification. */
  async bulkApply<K extends TableName>(table: K, puts: Tables[K][], deletes: ID[]) {
    if (!puts.length && !deletes.length) return;
    await this.db.transaction("rw", this.t(table), async () => {
      if (puts.length) await this.t(table).bulkPut(puts);
      if (deletes.length) await this.t(table).bulkDelete(deletes);
    });
    this.emit();
  }
  /** Save settings without marking them as a local change (used for remote settings). */
  async applySettings(s: Settings) { await this.db.settings.put(s); this.emit(); }
  async getFile(id: ID) { return (await this.db.files.get(id))?.blob; }
  async removeFile(id: ID) { await this.db.files.delete(id); }

  async getSettings(): Promise<Settings> {
    const s = await this.db.settings.get("settings");
    return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
  }
  async saveSettings(s: Settings) { await this.db.settings.put(s); this.emit(); }

  async exportAll(): Promise<BackupFile> {
    const tables = {} as BackupFile["tables"];
    for (const n of TABLE_NAMES) (tables as Record<string, unknown>)[n] = await this.list(n);
    const files = [];
    for (const f of await this.db.files.toArray()) {
      files.push({ id: f.id, type: f.blob.type, dataUrl: await blobToDataUrl(f.blob) });
    }
    return { version: 1, exportedAt: new Date().toISOString(), settings: await this.getSettings(), tables, files };
  }

  async importAll(b: BackupFile) {
    if (b?.version !== 1 || !b.tables) throw new Error("Not a valid backup file");
    await this.db.transaction("rw", this.db.tables, async () => {
      for (const t of this.db.tables) await t.clear();
      await this.db.settings.put(b.settings);
      for (const n of TABLE_NAMES) await this.t(n).bulkPut((b.tables[n] ?? []) as never[]);
    });
    for (const f of b.files ?? []) await this.db.files.put({ id: f.id, blob: await dataUrlToBlob(f.dataUrl) });
    this.emit();
  }

  async clearAll() {
    await this.db.transaction("rw", this.db.tables, async () => {
      for (const t of this.db.tables) await t.clear();
    });
    this.emit();
  }

  subscribe(cb: () => void) {
    this.listeners.add(cb);
    return () => { this.listeners.delete(cb); };
  }
}
