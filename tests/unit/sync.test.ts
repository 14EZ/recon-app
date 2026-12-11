// Two devices syncing through an in-memory "cloud".
import { describe, expect, it } from "vitest";
import { blankProject } from "@/lib/actions";
import { LocalStore } from "@/lib/data/local";
import type { Remote, RemoteRow } from "@/lib/data/remote";
import { SyncedStore } from "@/lib/data/synced";
import type { Project } from "@/lib/types";

class MemoryRemote implements Remote {
  tables = new Map<string, Map<string, RemoteRow>>();
  files = new Map<string, Blob>();
  clock = Date.parse("2026-01-01T00:00:00Z");
  offline = false;
  private t(name: string) { if (!this.tables.has(name)) this.tables.set(name, new Map()); return this.tables.get(name)!; }
  private check() { if (this.offline) throw new Error("network down"); }
  async pull(table: string, since: string | null) {
    this.check();
    return [...this.t(table).values()].filter((r) => !since || r.updated_at > since).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  }
  async push(table: string, rows: { id: string; data: unknown; deleted: boolean }[]) {
    this.check();
    for (const r of rows) this.t(table).set(r.id, { ...r, data: structuredClone(r.data), updated_at: new Date(++this.clock).toISOString() });
  }
  async uploadFile(id: string, blob: Blob) { this.check(); this.files.set(id, blob); }
  async downloadFile(id: string) { this.check(); return this.files.get(id) ?? null; }
  async deleteFile(id: string) { this.check(); this.files.delete(id); }
  subscribe() { return () => {}; }
}

let n = 0;
const device = (remote: Remote) => {
  const name = `dev-${++n}-${Math.random()}`;
  return new SyncedStore(new LocalStore(name), remote, name + "-sync");
};
const project = (name: string, extra: Partial<Project> = {}): Project => ({ ...blankProject(), name, ...extra });

describe("cloud sync", () => {
  it("uploads existing device data on first sign-in and downloads it on another device", async () => {
    const cloud = new MemoryRemote();
    const a = device(cloud);
    await a.put("projects", project("Kitchen"));          // made before connecting
    await a.start(); await a.syncNow();
    expect(cloud.tables.get("projects")!.size).toBe(1);

    const b = device(cloud);
    await b.start();
    expect((await b.list("projects")).map((p) => p.name)).toEqual(["Kitchen"]);
    a.stop(); b.stop();
  });

  it("propagates edits and deletes both ways", async () => {
    const cloud = new MemoryRemote();
    const a = device(cloud), b = device(cloud);
    await a.start(); await b.start();
    const p = project("Bath");
    await a.put("projects", p); await a.syncNow();
    await b.syncNow();
    await b.put("projects", { ...p, status: "In Progress" }); await b.syncNow();
    await a.syncNow();
    expect((await a.get("projects", p.id))!.status).toBe("In Progress");
    await a.remove("projects", p.id); await a.syncNow();
    await b.syncNow();
    expect(await b.get("projects", p.id)).toBeUndefined();
    a.stop(); b.stop();
  });

  it("keeps working offline and uploads when back online", async () => {
    const cloud = new MemoryRemote();
    const a = device(cloud);
    await a.start(); await a.syncNow();
    cloud.offline = true;
    await a.put("projects", project("Offline draft job"));
    await a.syncNow();
    expect(a.getStatus().state).toBe("error");
    expect(await a.pendingCount()).toBe(1);
    expect((await a.list("projects"))).toHaveLength(1); // still usable locally
    cloud.offline = false;
    await a.syncNow();
    expect(await a.pendingCount()).toBe(0);
    expect(cloud.tables.get("projects")!.size).toBe(1);
    a.stop();
  });

  it("does not overwrite unsent local edits with older cloud data", async () => {
    const cloud = new MemoryRemote();
    const a = device(cloud), b = device(cloud);
    await a.start(); await b.start();
    const p = project("Deck");
    await a.put("projects", p); await a.syncNow(); await b.syncNow();
    cloud.offline = true;
    await a.put("projects", { ...p, notes: "local, not yet sent" });
    cloud.offline = false;
    await b.put("projects", { ...p, notes: "from phone" }); await b.syncNow();
    // A pulls while its own edit is still queued: pull must skip that row, then A's push wins (last write).
    await a.syncNow();
    expect((await a.get("projects", p.id))!.notes).toBe("local, not yet sent");
    await b.syncNow();
    expect((await b.get("projects", p.id))!.notes).toBe("local, not yet sent");
    a.stop(); b.stop();
  });

  it("syncs files on demand and settings", async () => {
    const cloud = new MemoryRemote();
    const a = device(cloud), b = device(cloud);
    await a.start(); await b.start();
    const id = await a.putFile(new Blob(["photo-bytes"], { type: "image/jpeg" }));
    await a.saveSettings({ ...(await a.getSettings()), companyName: "Lopez Builders" });
    await a.syncNow(); await b.syncNow();
    expect(await (await b.getFile(id))!.text()).toBe("photo-bytes");
    expect((await b.getSettings()).companyName).toBe("Lopez Builders");
    a.stop(); b.stop();
  });

  it("doesn't duplicate sample jobs when a second device connects", async () => {
    const cloud = new MemoryRemote();
    const a = device(cloud);
    await a.put("projects", project("[Sample] A", { sample: true }));
    await a.start(); await a.syncNow();
    const b = device(cloud);
    await b.put("projects", project("[Sample] B", { sample: true }));
    await b.put("projects", project("Real job on B"));
    await b.start(); await b.syncNow();
    const names = (await b.list("projects")).map((p) => p.name).sort();
    expect(names).toEqual(["Real job on B", "[Sample] A"]);
    expect([...cloud.tables.get("projects")!.values()].filter((r) => !r.deleted)).toHaveLength(2);
    expect(cloud.tables.get("projects")!.size).toBe(2); // no tombstone for the dropped duplicate
    a.stop(); b.stop();
  });
});
