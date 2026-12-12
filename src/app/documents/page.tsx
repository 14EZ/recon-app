"use client";
import { FolderOpen, Plus, Search } from "lucide-react";
import { useState } from "react";
import { DocList } from "@/components/Documents";
import { Button, Card, Chip, Empty, Input, Loading, PageHeader, Select } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { matches } from "@/lib/derive";
import { useSettings, useTable } from "@/lib/hooks";

export default function DocumentsPage() {
  const ui = useUI();
  const settings = useSettings();
  const docs = useTable("documents");
  const projects = useTable("projects") ?? [];
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [pid, setPid] = useState("");
  if (!docs) return <Loading />;
  const list = docs.filter((d) => (!cat || d.category === cat) && (!pid || d.projectId === pid) &&
    (!q || matches(q, d.name, d.category, d.notes, projects.find((p) => p.id === d.projectId)?.name)));
  return (
    <div>
      <PageHeader eyebrow="Contracts, permits, drawings, warranties" title="Documents"
        actions={<Button variant="primary" onClick={() => ui.openDocUpload({ projectId: pid || undefined })}><Plus size={18} /> Add documents</Button>} />
      <div className="mb-3 flex flex-col gap-2 md:flex-row">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file name, notes, project" className="rounded-full! bg-card! pl-10" />
        </div>
        <Select value={pid} onChange={(e) => setPid(e.target.value)} className="bg-card! md:w-72" aria-label="Project">
          <option value="">All projects</option>
          {projects.sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Chip active={!cat} onClick={() => setCat("")}>All</Chip>
        {settings.docCategories.map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(cat === c ? "" : c)}>{c}</Chip>)}
      </div>
      {list.length ? <Card className="px-4 py-1"><DocList docs={list} /></Card>
        : <Empty title={docs.length ? "No matching documents" : "No documents yet"} icon={<FolderOpen size={28} />} action={!docs.length && <Button variant="primary" onClick={() => ui.openDocUpload()}>Add documents</Button>}>PDFs, images, spreadsheets and other files, stored with the job.</Empty>}
    </div>
  );
}
