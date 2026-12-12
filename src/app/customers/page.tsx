"use client";
import { Mail, MapPin, MessageSquare, Phone, Plus, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar, Panel, PanelLabel, PanelRule, Row, Split, Table, Td, initials, useMasterDetail } from "@/components/desk";
import { Badge, Button, Card, Empty, LinkButton, Loading, PageHeader, Progress, SearchField, Segmented, cn, roundLink } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { isCompleted, matches } from "@/lib/derive";
import { useMediaQuery, useRows, useTable } from "@/lib/hooks";
import type { Customer, Project } from "@/lib/types";

type View = "all" | "active" | "past";
const openJob = (p: Project) => !p.archived && !isCompleted(p);

export default function CustomersPage() {
  const ui = useUI();
  const customers = useTable("customers");
  const projects = useRows("projects");
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>("all");
  const jobsOf = (id: string) => projects.filter((p) => p.customerId === id);
  const list = (customers ?? [])
    .filter((c) => !q || matches(q, c.name, c.phone, c.email, c.address, c.notes))
    .filter((c) => view === "all" || (view === "active" ? jobsOf(c.id).some(openJob) : jobsOf(c.id).length > 0 && !jobsOf(c.id).some(openJob)))
    .sort((a, b) => a.name.localeCompare(b.name));
  const md = useMasterDetail(list[0]?.id);
  const desk = useMediaQuery("(min-width: 768px)");
  if (!customers) return <Loading />;
  // The customer with the most jobs gets the Signal avatar (one accent per view).
  const busiest = [...customers].sort((a, b) => jobsOf(b.id).length - jobsOf(a.id).length)[0]?.id;
  const toneOf = (c: Customer, i: number) => (c.id === busiest && jobsOf(c.id).length > 1 ? "signal" : i === 0 ? "ink" : "fill") as "signal" | "ink" | "fill";
  const current = list.find((c) => c.id === md.selected) ?? list[0];

  return (
    <div>
      <PageHeader eyebrow={`${customers.length} in directory`} title="Customers"
        actions={<Button variant="primary" onClick={() => ui.openCustomerForm()}><Plus size={18} /> <span>New<span className="hidden md:inline"> customer</span></span></Button>} />
      <div className="mb-2.5 flex flex-col gap-2.5 md:mb-3 lg:flex-row">
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, address" aria-label="Search customers" className="flex-1" />
        <Segmented className="lg:w-auto lg:shrink-0" value={view} onChange={setView}
          options={[{ key: "all", label: "All" }, { key: "active", label: "Active jobs" }, { key: "past", label: "Past" }]} />
      </div>
      {list.length ? (
        <>
          {/* phone: card list */}
          {!desk && <Card className="px-3 py-1">
            {list.map((c, i) => {
              const jobs = jobsOf(c.id);
              return (
                <div key={c.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                  <Link href={`/customer?id=${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    {initials(c.name) ? <Avatar name={c.name} tone={toneOf(c, i)} /> : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-fill"><User size={18} /></span>}
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.name}</span>
                      <span className="block truncate text-[13px] text-muted">{c.address || c.phone || c.email || "No contact info"}</span>
                      <span className="block text-[12px] font-semibold">{jobs.length} job{jobs.length === 1 ? "" : "s"}</span>
                    </span>
                  </Link>
                  {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className={roundLink("fill")}><Phone size={17} /></a>}
                  {c.phone && <a href={`sms:${c.phone}`} aria-label={`Text ${c.name}`} className={cn(roundLink("fill"), "hidden sm:inline-flex")}><MessageSquare size={17} /></a>}
                  {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`} className={cn(roundLink("fill"), "hidden sm:inline-flex")}><Mail size={17} /></a>}
                </div>
              );
            })}
          </Card>}
          {/* website: table + detail panel */}
          {desk && <div>
            <Split side={current && <CustomerPanel c={current} jobs={jobsOf(current.id)} tone={toneOf(current, list.indexOf(current))} />}>
              <Table head={["Customer", "Address", "Active job", "Jobs"]}>
                {list.map((c, i) => {
                  const jobs = jobsOf(c.id);
                  const active = jobs.find(openJob);
                  return (
                    <Row key={c.id} label={c.name} selected={md.wide && current?.id === c.id} onOpen={() => md.open(c.id, `/customer?id=${c.id}`)}>
                      <Td><div className="flex items-center gap-3"><Avatar name={c.name} tone={toneOf(c, i)} />
                        <div className="min-w-0"><p className="truncate font-semibold">{c.name}</p><p className="text-[13px] text-muted">{c.phone || c.email || "—"}</p></div></div></Td>
                      <Td className="text-[15px]">{c.address || "—"}</Td>
                      <Td className="text-[15px]">{active?.nickname || active?.name || "—"}</Td>
                      <Td className="w-16 text-[15px]">{jobs.length}</Td>
                    </Row>
                  );
                })}
              </Table>
            </Split>
          </div>}
        </>
      ) : <Empty title={q || view !== "all" ? "No matches" : "No customers yet"} icon={<User size={22} />} action={!q && view === "all" && <Button variant="primary" onClick={() => ui.openCustomerForm()}>Add customer</Button>}>Customers don&apos;t get accounts — this is your private directory.</Empty>}
    </div>
  );
}

function CustomerPanel({ c, jobs, tone }: { c: Customer; jobs: Project[]; tone: "ink" | "signal" | "fill" }) {
  const ui = useUI();
  const since = new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const note = [c.notes, c.commNotes].filter(Boolean).join("\n");
  return (
    <Panel>
      <div className="flex items-center gap-4">
        <Avatar name={c.name} tone={tone === "fill" ? "ink" : tone} size={56} />
        <div className="min-w-0">
          <h2 className="truncate font-display text-[24px] font-medium leading-tight tracking-[-0.02em]">{c.name}</h2>
          <p className="text-[14px] text-muted">Customer since {since} · {jobs.length} job{jobs.length === 1 ? "" : "s"}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {c.phone && <a href={`tel:${c.phone}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-bg"><Phone size={16} /> Call</a>}
        {c.phone && <a href={`sms:${c.phone}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-fill px-5 text-[14px] font-semibold"><MessageSquare size={16} /> Text</a>}
        {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`} className={roundLink("fill")}><Mail size={17} /></a>}
      </div>
      <div className="mt-4 space-y-2 text-[15px]">
        {c.phone && <p className="flex items-center gap-3"><Phone size={16} className="text-muted" />{c.phone}</p>}
        {c.email && <p className="flex items-center gap-3"><Mail size={16} className="text-muted" /><span className="truncate">{c.email}</span></p>}
        {c.address && <p className="flex items-center gap-3"><MapPin size={16} className="shrink-0 text-muted" />{c.address}</p>}
      </div>
      <PanelRule />
      <PanelLabel>Jobs</PanelLabel>
      {jobs.length ? (
        <div className="space-y-3.5">
          {jobs.map((j) => (
            <Link key={j.id} href={`/project?id=${j.id}`} className="block">
              {openJob(j) ? <>
                <div className="flex justify-between gap-3"><span className="truncate font-semibold">{j.name}</span><span className="font-display font-medium">{j.progress}%</span></div>
                <Progress value={j.progress} className="mt-2 h-2" />
              </> : (
                <div className="flex items-center justify-between gap-3"><span className="truncate">{j.name}</span>
                  <Badge>{j.archived ? "Archived" : "Done"}{j.actualCompletion ? ` · ${new Date(j.actualCompletion + "T12:00:00").toLocaleDateString("en-US", { month: "short" })}` : ""}</Badge></div>
              )}
            </Link>
          ))}
        </div>
      ) : <p className="text-[14px] text-muted">No jobs yet.</p>}
      {note && <><PanelRule /><PanelLabel>Note</PanelLabel><p className="whitespace-pre-line text-[15px] text-ink-2">{note}</p></>}
      <div className="mt-5 flex flex-wrap gap-2">
        <LinkButton href={`/customer?id=${c.id}`}>Open customer</LinkButton>
        <Button variant="ghost" onClick={() => ui.openCustomerForm(c.id)}>Edit</Button>
      </div>
    </Panel>
  );
}
