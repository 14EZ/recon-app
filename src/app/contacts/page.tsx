"use client";
import { Contact as ContactIcon, Mail, MessageSquare, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Chip, Empty, Loading, PageHeader, SearchField, roundLink } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { matches } from "@/lib/derive";
import { useRows, useTable } from "@/lib/hooks";

export default function ContactsPage() {
  const ui = useUI();
  const contacts = useTable("contacts");
  const projects = useRows("projects");
  const events = useRows("events");
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState("");
  if (!contacts) return <Loading />;
  const trades = [...new Set(contacts.map((c) => c.trade).filter(Boolean))].sort();
  const list = contacts
    .filter((c) => (!trade || c.trade === trade) && (!q || matches(q, c.name, c.company, c.trade, c.phone, c.email, c.notes)))
    .sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Your directory" title="Contacts" subtitle="Contractors, suppliers and vendors"
        actions={<Button variant="primary" onClick={() => ui.openContactForm()}><Plus size={18} /> New</Button>} />
      <SearchField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, trade" aria-label="Search contacts" className="mb-2.5" />
      {trades.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Chip active={!trade} onClick={() => setTrade("")}>All</Chip>
          {trades.map((t) => <Chip key={t} active={trade === t} onClick={() => setTrade(trade === t ? "" : t)}>{t}</Chip>)}
        </div>
      )}
      {list.length ? (
        <div className="grid grid-cols-1 gap-2.5">
          {list.map((c) => {
            const jobs = projects.filter((p) => p.contactIds?.includes(c.id));
            const scheduled = events.filter((e) => e.contactId === c.id && !e.done).length;
            return (
              <Card key={c.id} className="p-4">
                <div className="flex items-start gap-2">
                  <button type="button" onClick={() => ui.openContactForm(c.id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-[16px] font-semibold">{c.company || c.name}</p>
                    {c.company && c.name && <p className="truncate text-[14px] text-ink-2">{c.name}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                      {c.trade && <Badge>{c.trade}</Badge>}
                      {scheduled > 0 && <span className="inline-flex items-center gap-1.5 text-ink-2"><span className="h-1.5 w-1.5 rounded-full bg-signal" />{scheduled} scheduled</span>}
                    </div>
                  </button>
                  <div className="flex shrink-0 gap-2">
                    {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name || c.company}`} className={roundLink("fill")}><Phone size={17} /></a>}
                    {c.phone && <a href={`sms:${c.phone}`} aria-label={`Text ${c.name || c.company}`} className={roundLink("fill")}><MessageSquare size={17} /></a>}
                    {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name || c.company}`} className={roundLink("fill")}><Mail size={17} /></a>}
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
        </div>
      ) : <Empty title={q || trade ? "No matches" : "No contacts yet"} icon={<ContactIcon size={22} />} action={!q && <Button variant="primary" onClick={() => ui.openContactForm()}>Add contact</Button>}>Keep your subs, suppliers and inspectors one tap away. No accounts or invitations.</Empty>}
    </div>
  );
}
