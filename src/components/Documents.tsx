"use client";
import { Download, ExternalLink, File, FileImage, FileSpreadsheet, FileText, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteDocument, updateDocument } from "@/lib/actions";
import { store } from "@/lib/data";
import { fmtDateTime } from "@/lib/dates";
import { useSettings, useTable } from "@/lib/hooks";
import type { DocFile } from "@/lib/types";
import { fmtSize } from "./forms2";
import { Button, Select, cn } from "./ui";

export function docIcon(mime: string, name: string) {
  if (mime.startsWith("image/")) return FileImage;
  if (mime === "application/pdf" || /\.pdf$/i.test(name)) return FileText;
  if (/sheet|excel|csv/.test(mime) || /\.(xlsx?|csv|numbers)$/i.test(name)) return FileSpreadsheet;
  if (mime.startsWith("text/") || /word|document/.test(mime)) return FileText;
  return File;
}

async function openBlob(d: DocFile, download: boolean) {
  const blob = await store.getFile(d.fileId);
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  if (download) {
    const a = document.createElement("a"); a.href = url; a.download = d.name; a.click();
  } else window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function DocList({ docs, showProject = true }: { docs: DocFile[]; showProject?: boolean }) {
  const projects = useTable("projects") ?? [];
  const [preview, setPreview] = useState<DocFile | null>(null);
  const sorted = [...docs].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  return (
    <>
      <ul className="divide-y divide-line">
        {sorted.map((d) => {
          const Icon = docIcon(d.mime, d.name);
          const p = projects.find((x) => x.id === d.projectId);
          return (
            <li key={d.id} className="flex items-center gap-3 py-2.5">
              <button type="button" onClick={() => setPreview(d)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-hover text-ink-2"><Icon size={19} /></span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{d.name}</span>
                  <span className="block truncate text-xs text-muted">{d.category} · {fmtSize(d.size)} · {fmtDateTime(d.uploadedAt)}{showProject && p ? ` · ${p.name}` : ""}</span>
                </span>
              </button>
              <button type="button" aria-label={`Download ${d.name}`} onClick={() => openBlob(d, true)} className="rounded-xl p-2 text-ink-2 hover:bg-hover"><Download size={18} /></button>
            </li>
          );
        })}
      </ul>
      {preview && <DocPreview doc={preview} onClose={() => setPreview(null)} />}
    </>
  );
}

function DocPreview({ doc, onClose }: { doc: DocFile; onClose: () => void }) {
  const settings = useSettings();
  const tasks = useTable("tasks") ?? [];
  const phases = useTable("phases") ?? [];
  const [url, setUrl] = useState<string>();
  const [d, setD] = useState(doc);
  useEffect(() => {
    let u: string | undefined;
    store.getFile(doc.fileId).then((b) => { if (b) { u = URL.createObjectURL(b); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [doc.fileId]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  const isImg = d.mime.startsWith("image/");
  const isPdf = d.mime === "application/pdf";
  const isText = d.mime.startsWith("text/") || /\.(txt|csv)$/i.test(d.name);
  const patch = (p: Partial<DocFile>) => { setD({ ...d, ...p }); updateDocument(d.id, p); };
  const remove = async () => { if (confirm(`Delete ${d.name}?`)) { await deleteDocument(d.id); onClose(); } };
  const task = tasks.find((t) => t.id === d.taskId);
  const phase = phases.find((p) => p.id === d.phaseId);
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-bg" role="dialog" aria-modal="true" aria-label={d.name}>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 hover:bg-hover"><X size={22} /></button>
        <p className="min-w-0 flex-1 truncate font-bold">{d.name}</p>
        <Button size="sm" onClick={() => openBlob(d, false)}><ExternalLink size={16} /> Open</Button>
        <Button size="sm" onClick={() => openBlob(d, true)}><Download size={16} /> Download</Button>
        <Button size="sm" variant="danger" onClick={remove} aria-label="Delete"><Trash2 size={16} /></Button>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className={cn("flex min-h-0 items-center justify-center overflow-auto bg-hover p-2", !url && "animate-pulse")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url && isImg && <img src={url} alt={d.name} className="max-h-full max-w-full object-contain" />}
          {url && isPdf && <iframe src={url} title={d.name} className="h-full min-h-[60vh] w-full rounded-xl bg-white" />}
          {url && isText && <iframe src={url} title={d.name} className="h-full min-h-[60vh] w-full rounded-xl bg-white" />}
          {url && !isImg && !isPdf && !isText && (
            <div className="text-center text-muted"><File size={40} className="mx-auto mb-2" /><p>No preview for this file type.</p><p className="text-sm">Use Open or Download.</p></div>
          )}
        </div>
        <div className="space-y-3 overflow-y-auto border-t border-line p-4 md:border-l md:border-t-0">
          <label className="block"><span className="mb-1 block text-sm font-semibold text-ink-2">Category</span>
            <Select value={d.category} onChange={(e) => patch({ category: e.target.value })}>
              {[...new Set([...settings.docCategories, d.category])].map((c) => <option key={c}>{c}</option>)}
            </Select>
          </label>
          <p className="text-sm text-muted">{fmtSize(d.size)} · uploaded {fmtDateTime(d.uploadedAt)}</p>
          {d.projectId && <p className="text-sm"><Link href={`/project?id=${d.projectId}&tab=documents`} className="font-semibold hover:underline" onClick={onClose}>Open project →</Link></p>}
          {phase && <p className="text-sm">Phase: <b>{phase.name}</b></p>}
          {task && <p className="text-sm">Task: <b>{task.title}</b></p>}
          <label className="block"><span className="mb-1 block text-sm font-semibold text-ink-2">Notes</span>
            <textarea defaultValue={d.notes} onBlur={(e) => e.target.value !== d.notes && patch({ notes: e.target.value })} className="min-h-24 w-full rounded-xl border border-line bg-card px-3 py-2" />
          </label>
        </div>
      </div>
    </div>
  );
}
