"use client";
import { Download, LogOut, RefreshCw, RotateCcw, Trash2, Upload } from "lucide-react";
import { signOut } from "@/components/Auth";
import { useSyncStatus } from "@/components/SyncBadge";
import { cloud } from "@/lib/data";
import { relative } from "@/lib/dates";
import { useState } from "react";
import { Button, Card, ErrorText, PageHeader, SectionTitle } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { removeSampleData } from "@/lib/actions";
import { store } from "@/lib/data";
import { seedSamples } from "@/lib/data/seed";
import { today } from "@/lib/dates";
import { useQuery } from "@/lib/hooks";

export default function DataBackup() {
  const ui = useUI();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const sync = useSyncStatus();
  const email = useQuery(async () => (cloud ? (await cloud.sb.auth.getUser()).data.user?.email ?? "" : ""));
  const counts = useQuery(async () => {
    const [p, l, t, ph, c] = await Promise.all(["projects", "logs", "tasks", "photos", "customers"].map((n) => store.list(n as "projects")));
    return { projects: p.length, logs: l.length, tasks: t.length, photos: ph.length, customers: c.length, samples: p.filter((x) => x.sample).length };
  });
  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setErr("");
    try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };

  const exportAll = () => run("export", async () => {
    const data = await store.exportAll();
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `reconstruction-backup-${today()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    ui.toast("Backup downloaded");
  });
  const importFile = (f?: File) => f && run("import", async () => {
    if (!confirm("Restoring replaces ALL data on this device with the backup. Continue?")) return;
    await store.importAll(JSON.parse(await f.text()));
    ui.toast("Backup restored");
  });

  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Settings" title="Data & backup" />
      <div className="space-y-5">
        {cloud && sync ? (
          <Card className="p-4">
            <SectionTitle>Cloud sync</SectionTitle>
            <p className="text-[15px] text-ink-2">
              Your data is saved on this device and synced to your private Supabase database, so your phone and computer show the same jobs.
              Changes made offline are kept and uploaded when you&apos;re back online.
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
              <div><dt className="text-muted">Status</dt><dd className="font-semibold capitalize">{sync.state === "idle" ? "Up to date" : sync.state}</dd></div>
              <div><dt className="text-muted">Waiting to upload</dt><dd className="font-semibold">{sync.pending}</dd></div>
              <div><dt className="text-muted">Last sync</dt><dd className="font-semibold">{sync.lastSync ? relative(sync.lastSync) : "—"}</dd></div>
              <div><dt className="text-muted">Signed in as</dt><dd className="truncate font-semibold">{email || "—"}</dd></div>
            </dl>
            {sync.error && <div className="mt-3"><ErrorText>{sync.error}</ErrorText></div>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => cloud!.sync.syncNow()} disabled={sync.state === "syncing"}><RefreshCw size={18} /> Sync now</Button>
              <Button variant="ghost" onClick={() => signOut()}><LogOut size={18} /> Sign out</Button>
            </div>
          </Card>
        ) : (
          <Card className="p-4">
            <SectionTitle>Where your data lives</SectionTitle>
            <p className="text-[15px] text-ink-2">
              This build stores everything — jobs, logs, tasks and original photos — <b>in this browser on this device</b>. It works offline and survives closing the app,
              but it is <b>not synced</b> between devices. Export a backup regularly and use it to move data between devices.
            </p>
          </Card>
        )}
        {counts && <p className="-mt-2 px-1 text-sm text-muted">On this device: {counts.projects} projects · {counts.logs} logs · {counts.tasks} tasks · {counts.photos} photos · {counts.customers} customers</p>}

        <Card className="p-4">
          <SectionTitle>Backup & restore</SectionTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={exportAll} disabled={!!busy}><Download size={18} /> {busy === "export" ? "Preparing…" : "Export backup (.json)"}</Button>
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-fill px-5 text-[14px] font-semibold hover:bg-hover">
              <Upload size={18} /> {busy === "import" ? "Restoring…" : "Restore from backup"}
              <input type="file" accept="application/json,.json" hidden onChange={(e) => { importFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </div>
          <p className="mt-2 text-sm text-muted">The backup includes original photos, so it can be large.</p>
        </Card>

        <Card className="p-4">
          <SectionTitle>Sample jobs</SectionTitle>
          <p className="mb-3 text-[15px] text-ink-2">Four labeled sample jobs (bathroom, kitchen, water damage, full interior) help you try the app. Removing them never touches your own data.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => run("rm", async () => { if (confirm("Remove all sample jobs, customers, tasks and logs?")) { await removeSampleData(); ui.toast("Sample data removed"); } })} disabled={!!busy || !counts?.samples}><Trash2 size={18} /> Remove sample data</Button>
            <Button onClick={() => run("seed", async () => { await seedSamples(); ui.toast("Sample jobs added"); })} disabled={!!busy || !!counts?.samples}><RotateCcw size={18} /> Re-add sample jobs</Button>
          </div>
        </Card>

        <Card className="border-danger/30 p-4">
          <SectionTitle>{cloud ? "Erase this device's copy" : "Erase everything"}</SectionTitle>
          {cloud && <p className="mb-3 text-sm text-muted">Removes the local copy only. Your cloud data stays and downloads again on next sign-in. To delete jobs everywhere, delete them in the app.</p>}
          <Button variant="danger" onClick={() => run("clear", async () => {
            if (prompt('Type ERASE to delete all data on this device.') !== "ERASE") return;
            if (cloud) { await signOut(); return; }
            await store.clearAll();
            location.href = "/";
          })}><Trash2 size={18} /> Erase all data on this device</Button>
        </Card>
        <ErrorText>{err}</ErrorText>
      </div>
    </div>
  );
}
