"use client";
import { ArrowLeft, Mail, MapPin, MessageSquare, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ProjectCard } from "@/components/bits";
import { DocList } from "@/components/Documents";
import { Button, Card, Empty, LinkButton, Loading, SectionTitle } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { blankProject, createProject, deleteCustomer } from "@/lib/actions";
import { useRow, useTable } from "@/lib/hooks";

function CustomerDetail() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const ui = useUI();
  const c = useRow("customers", id);
  const projects = useTable("projects") ?? [];
  const photos = useTable("photos") ?? [];
  const docs = useTable("documents") ?? [];
  if (c === undefined) return <Loading />;
  if (!c) return <Empty title="Customer not found" action={<LinkButton href="/customers">Back</LinkButton>} />;
  const jobs = projects.filter((p) => p.customerId === c.id);
  const remove = async () => {
    if (!confirm(`Delete ${c.name}? Their jobs are kept but unlinked.`)) return;
    await deleteCustomer(c.id); router.push("/customers");
  };
  const newJob = async () => {
    const p = await createProject({ ...blankProject(), name: c.address || `${c.name} – new job`, nickname: c.address ? undefined : `${c.name} – new job`, customerId: c.id, contactName: c.name, contactPhone: c.phone, contactEmail: c.email, address: c.address });
    ui.openProjectForm(p.id);
    router.push(`/project?id=${p.id}`);
  };
  const action = "inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-card px-4 font-semibold hover:bg-hover";
  return (
    <div>
      <Link href="/customers" className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} /> Customers</Link>
      <Card className="mb-5 p-5">
        <div className="flex items-start gap-2">
          <h1 className="flex-1 text-2xl font-bold">{c.name}</h1>
          <Button size="sm" onClick={() => ui.openCustomerForm(c.id)}><Pencil size={15} /> Edit</Button>
          <Button size="sm" variant="danger" onClick={remove} aria-label="Delete customer"><Trash2 size={15} /></Button>
        </div>
        {c.address && <p className="mt-1 flex items-center gap-1 text-ink-2"><MapPin size={15} />{c.address}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {c.phone && <a className={action} href={`tel:${c.phone}`}><Phone size={17} /> Call</a>}
          {c.phone && <a className={action} href={`sms:${c.phone}`}><MessageSquare size={17} /> Text</a>}
          {c.email && <a className={action} href={`mailto:${c.email}`}><Mail size={17} /> Email</a>}
        </div>
        <dl className="mt-4 grid gap-3 text-[15px] md:grid-cols-2">
          {c.phone && <div><dt className="text-xs font-semibold uppercase text-muted">Phone</dt><dd>{c.phone}</dd></div>}
          {c.email && <div><dt className="text-xs font-semibold uppercase text-muted">Email</dt><dd className="break-all">{c.email}</dd></div>}
          {c.commNotes && <div className="md:col-span-2"><dt className="text-xs font-semibold uppercase text-muted">Communication notes</dt><dd className="whitespace-pre-line">{c.commNotes}</dd></div>}
          {c.notes && <div className="md:col-span-2"><dt className="text-xs font-semibold uppercase text-muted">Notes</dt><dd className="whitespace-pre-line">{c.notes}</dd></div>}
        </dl>
      </Card>
      <SectionTitle action={<Button size="sm" onClick={newJob}><Plus size={16} /> New job</Button>}>Jobs</SectionTitle>
      {jobs.length ? <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{jobs.map((p) => <ProjectCard key={p.id} project={p} cover={photos.find((x) => x.id === p.coverPhotoId)} />)}</div>
        : <p className="text-sm text-muted">No jobs linked yet.</p>}
      <div className="mt-6">
        <SectionTitle action={<Button size="sm" onClick={() => ui.openDocUpload({ customerId: c.id, projectId: jobs[0]?.id, category: "Customer correspondence" })}><Plus size={16} /> Add</Button>}>Documents</SectionTitle>
        {(() => { const mine = docs.filter((d) => d.customerId === c.id || jobs.some((j) => j.id === d.projectId)); return mine.length ? <Card className="px-4 py-1"><DocList docs={mine} /></Card> : <p className="text-sm text-muted">No documents.</p>; })()}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Loading />}><CustomerDetail /></Suspense>;
}
