"use client";
import { Download, RotateCcw, Trash2, Upload } from "lucide-react";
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
      <PageHeader title="Data & Backup" />
      <div className="space-y-5">
        <Card className="p-4">
          <SectionTitle>Where your data lives</SectionTitle>
          <p className="text-[15px] text-ink-2">
            This test build stores everything — jobs, logs, tasks and original photos — <b>in this browser on this device</b>. It works offline and survives closing the app,
            but it is <b>not synced</b> between your phone and computer yet. Cloud sync arrives when Supabase is connected. Until then, export a backup regularly
            and use it to move data between devices.
          </p>
          {counts && <p className="mt-3 text-sm text-muted">{counts.projects} projects · {counts.logs} logs · {counts.tasks} tasks · {counts.photos} photos · {counts.customers} customers</p>}
        </Card>

        <Card className="p-4">
          <SectionTitle>Backup & restore</SectionTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={exportAll} disabled={!!busy}><Download size={18} /> {busy === "export" ? "Preparing…" : "Export backup (.json)"}</Button>
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-card px-4 text-[15px] font-semibold hover:bg-hover">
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
          <SectionTitle>Erase everything</SectionTitle>
          <Button variant="danger" onClick={() => run("clear", async () => {
            if (prompt('Type ERASE to permanently delete all data on this device.') !== "ERASE") return;
            await store.clearAll();
            location.href = "/";
          })}><Trash2 size={18} /> Erase all data on this device</Button>
        </Card>
        <ErrorText>{err}</ErrorText>
      </div>
    </div>
  );
}
