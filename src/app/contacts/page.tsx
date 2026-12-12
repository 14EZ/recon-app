"use client";
import { Contact as ContactIcon, Mail, MessageSquare, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Avatar, Panel, PanelLabel, PanelRule, Row, Split, Table, TimeBlock, Td, useMasterDetail } from "@/components/desk";
import { Badge, Button, Card, Chip, Empty, Loading, PageHeader, SearchField, Segmented, type Tone, roundLink } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { today } from "@/lib/dates";
import { matches, sortEvents } from "@/lib/derive";
import { useMediaQuery, useRows, useTable } from "@/lib/hooks";
import type { Contact, Project, ScheduleEvent } from "@/lib/types";

/** Stable chip colour per group/trade name. */
const GROUP_TONES: Tone[] = ["amber", "violet", "urgent", "neutral"];
const toneFor = (name: string) => GROUP_TONES[[...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % GROUP_TONES.length];
const shortDate = (d: string) => (d === today() ? "Today" : new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }));

export default function ContactsPage() {
  const ui = useUI();
  const contacts = useTable("contacts");
  const projects = useRows("projects");
  const events = useRows("events");
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState("");
  const list = (contacts ?? [])
    .filter((c) => (!trade || c.trade === trade) && (!q || matches(q, c.name, c.company, c.trade, c.phone, c.email, c.notes)))
    .sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));
  const md = useMasterDetail(list[0]?.id);
  const desk = useMediaQuery("(min-width: 768px)");
  if (!contacts) return <Loading />;
  const trades = [...new Set(contacts.map((c) => c.trade).filter(Boolean))].sort();
  const t = today();
  const upcomingOf = (id: string) => events.filter((e) => e.contactId === id && !e.done && e.date >= t).sort(sortEvents);
  const jobsOf = (id: string) => projects.filter((p) => p.contactIds?.includes(id));
  const current = list.find((c) => c.id === md.selected) ?? list[0];
  const title = (c: Contact) => c.company || c.name;

  return (
    <div>
      <PageHeader eyebrow="Contractors, suppliers and vendors" title="Contacts"
        actions={<Button variant="primary" onClick={() => ui.openContactForm()}><Plus size={18} /> <span>New<span className="hidden md:inline"> contact</span></span></Button>} />
      <div className="mb-2.5 flex flex-col gap-2.5 md:mb-3 lg:flex-row">
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, trade, phone" aria-label="Search contacts" className="flex-1" />
        {trades.length > 0 && (
          <>
            {!desk && <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              <Chip active={!trade} onClick={() => setTrade("")}>All</Chip>
              {trades.map((x) => <Chip key={x} active={trade === x} onClick={() => setTrade(trade === x ? "" : x)}>{x}</Chip>)}
            </div>}
            {desk && <Segmented className="lg:max-w-[55%] lg:shrink-0" value={trade || "__all"} onChange={(v) => setTrade(v === "__all" ? "" : v)}
              options={[{ key: "__all", label: "All" }, ...trades.map((x) => ({ key: x, label: x }))]} />}
          </>
        )}
      </div>
      {list.length ? (
        <>
          {/* phone: cards */}
          {!desk && <div className="grid grid-cols-1 gap-2.5">
            {list.map((c) => {
              const jobs = jobsOf(c.id);
              const scheduled = events.filter((e) => e.contactId === c.id && !e.done).length;
              return (
                <Card key={c.id} className="p-4">
                  <div className="flex items-start gap-2">
                    <button type="button" onClick={() => ui.openContactForm(c.id)} className="min-w-0 flex-1 text-left">
                      <p className="truncate text-[16px] font-semibold">{title(c)}</p>
                      {c.company && c.name && <p className="truncate text-[14px] text-ink-2">{c.name}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                        {c.trade && <Badge tone={toneFor(c.trade)}>{c.trade}</Badge>}
                        {scheduled > 0 && <span className="inline-flex items-center gap-1.5 text-ink-2"><span className="h-1.5 w-1.5 rounded-full bg-signal" />{scheduled} scheduled</span>}
                      </div>
                    </button>
                    <div className="flex shrink-0 gap-2">
                      <ContactActions c={c} />
                    </div>
                  </div>
                  {jobs.length > 0 && (
                    <p className="mt-3 truncate border-t border-line pt-3 text-[13px] text-muted">
                      Job · {jobs.map((j, i) => <span key={j.id}>{i > 0 && ", "}<Link href={`/project?id=${j.id}`} className="font-medium text-ink hover:underline">{j.name}</Link></span>)}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>}
          {/* website: table + panel */}
          {desk && <div>
            <Split side={current && <ContactPanel c={current} upcoming={upcomingOf(current.id)} jobs={jobsOf(current.id)} projects={projects} />}>
              <Table head={["Name", "Group", "Next on schedule", "Job", ""]}>
                {list.map((c) => {
                  const next = upcomingOf(c.id)[0];
                  const jobs = jobsOf(c.id);
                  return (
                    <Row key={c.id} label={title(c)} selected={md.wide && current?.id === c.id} onOpen={() => md.open(c.id, undefined, () => ui.openContactForm(c.id))}>
                      <Td className="max-w-[300px]"><p className="truncate font-semibold">{title(c)}</p>
                        <p className="truncate text-[13px] text-muted">{[c.company && c.name, c.phone].filter(Boolean).join(" · ") || "—"}</p></Td>
                      <Td>{c.trade ? <Badge tone={toneFor(c.trade)}>{c.trade}</Badge> : <span className="text-muted">—</span>}</Td>
                      <Td className="text-[15px]">{next ? `${shortDate(next.date)} · ${next.title}` : "—"}</Td>
                      <Td className="text-[15px]">{jobs.length ? jobs.map((j) => j.nickname || j.name).join(", ") : "—"}</Td>
                      <Td className="w-[110px]"><div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}><ContactActions c={c} noEmail /></div></Td>
                    </Row>
                  );
                })}
              </Table>
            </Split>
          </div>}
        </>
      ) : <Empty title={q || trade ? "No matches" : "No contacts yet"} icon={<ContactIcon size={22} />} action={!q && <Button variant="primary" onClick={() => ui.openContactForm()}>Add contact</Button>}>Keep your subs, suppliers and inspectors one tap away. No accounts or invitations.</Empty>}
    </div>
  );
}

function ContactActions({ c, noEmail }: { c: Contact; noEmail?: boolean }) {
  const who = c.name || c.company;
  return <>
    {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${who}`} className={roundLink("fill")}><Phone size={17} /></a>}
    {c.phone && <a href={`sms:${c.phone}`} aria-label={`Text ${who}`} className={roundLink("fill")}><MessageSquare size={17} /></a>}
    {!noEmail && c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${who}`} className={roundLink("fill")}><Mail size={17} /></a>}
  </>;
}

function ContactPanel({ c, upcoming, jobs, projects }: { c: Contact; upcoming: ScheduleEvent[]; jobs: Project[]; projects: Project[] }) {
  const ui = useUI();
  const pName = (id?: string) => projects.find((p) => p.id === id)?.name;
  return (
    <Panel>
      <div className="flex items-center gap-4">
        <Avatar name={c.company || c.name} tone="ink" size={56} />
        <div className="min-w-0">
          <h2 className="truncate font-display text-[24px] font-medium leading-tight tracking-[-0.02em]">{c.company || c.name}</h2>
          <p className="truncate text-[14px] text-muted">{[c.company && c.name, c.trade].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {c.phone && <a href={`tel:${c.phone}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[14px] font-semibold text-bg"><Phone size={16} /> Call</a>}
        {c.phone && <a href={`sms:${c.phone}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-fill px-5 text-[14px] font-semibold"><MessageSquare size={16} /> Text</a>}
        {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name || c.company}`} className={roundLink("fill")}><Mail size={17} /></a>}
      </div>
      <div className="mt-4 space-y-2 text-[15px]">
        {c.phone && <p className="flex items-center gap-3"><Phone size={16} className="text-muted" />{c.phone}</p>}
        {c.email && <p className="flex items-center gap-3"><Mail size={16} className="text-muted" /><span className="truncate">{c.email}</span></p>}
      </div>
      <PanelRule />
      <PanelLabel>Scheduled</PanelLabel>
      {upcoming.length ? (
        <div className="space-y-2">
          {upcoming.slice(0, 4).map((e) => (
            <button key={e.id} type="button" onClick={() => ui.openEventForm(e)} className="flex w-full items-stretch gap-3 rounded-[18px] bg-fill p-2.5 text-left">
              <TimeBlock date={e.date} />
              <div className="flex min-w-0 flex-col justify-center"><p className="truncate font-semibold">{e.title}</p>{pName(e.projectId) && <p className="truncate text-[13px] text-muted">{pName(e.projectId)}</p>}</div>
            </button>
          ))}
        </div>
      ) : <p className="text-[14px] text-muted">Nothing scheduled.</p>}
      {jobs.length > 0 && <>
        <div className="mt-5"><PanelLabel>Jobs</PanelLabel></div>
        <div className="flex flex-col gap-1.5">{jobs.map((j) => <Link key={j.id} href={`/project?id=${j.id}`} className="font-medium hover:underline">{j.name}</Link>)}</div>
      </>}
      {c.notes && <><PanelRule /><PanelLabel>Note</PanelLabel><p className="whitespace-pre-line text-[15px] text-ink-2">{c.notes}</p></>}
      <div className="mt-5"><Button onClick={() => ui.openContactForm(c.id)}>Edit contact</Button></div>
    </Panel>
  );
}
