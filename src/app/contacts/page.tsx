"use client";
import { Contact as ContactIcon, Mail, MessageSquare, Phone, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Chip, Empty, Input, Loading, PageHeader } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { matches } from "@/lib/derive";
import { useTable } from "@/lib/hooks";

export default function ContactsPage() {
  const ui = useUI();
  const contacts = useTable("contacts");
  const projects = useTable("projects") ?? [];
  const events = useTable("events") ?? [];
  const [q, setQ] = useState("");
  const [trade, setTrade] = useState("");
  if (!contacts) return <Loading />;
  const trades = [...new Set(contacts.map((c) => c.trade).filter(Boolean))].sort();
  const list = contacts
    .filter((c) => (!trade || c.trade === trade) && (!q || matches(q, c.name, c.company, c.trade, c.phone, c.email, c.notes)))
    .sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name));
  return (
    <div>
      <PageHeader title="Contacts" subtitle="Contractors, suppliers and vendors — your personal directory"
        actions={<Button variant="primary" onClick={() => ui.openContactForm()}><Plus size={18} /> New contact</Button>} />
      <div className="relative mb-3">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, company, trade…" className="pl-10" />
      </div>
      {trades.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Chip active={!trade} onClick={() => setTrade("")}>All</Chip>
          {trades.map((t) => <Chip key={t} active={trade === t} onClick={() => setTrade(trade === t ? "" : t)}>{t}</Chip>)}
        </div>
      )}
      {list.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {list.map((c) => {
            const jobs = projects.filter((p) => p.contactIds?.includes(c.id));
            const upcoming = events.filter((e) => e.contactId === c.id && !e.done).length;
            return (
              <Card key={c.id} className="p-3">
                <div className="flex items-start gap-3">
                  <button type="button" onClick={() => ui.openContactForm(c.id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate font-bold">{c.company || c.name}</p>
                    {c.company && c.name && <p className="truncate text-sm text-ink-2">{c.name}</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {c.trade && <Badge>{c.trade}</Badge>}
                      {upcoming > 0 && <span className="text-xs text-muted">{upcoming} scheduled</span>}
                    </div>
                  </button>
                  <div className="flex shrink-0">
                    {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name || c.company}`} className="rounded-xl p-2.5 hover:bg-hover"><Phone size={18} /></a>}
                    {c.phone && <a href={`sms:${c.phone}`} aria-label={`Text ${c.name || c.company}`} className="rounded-xl p-2.5 hover:bg-hover"><MessageSquare size={18} /></a>}
                    {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name || c.company}`} className="rounded-xl p-2.5 hover:bg-hover"><Mail size={18} /></a>}
                  </div>
                </div>
                {jobs.length > 0 && (
                  <p className="mt-2 truncate border-t border-line pt-2 text-sm text-muted">
                    Jobs: {jobs.map((j, i) => <span key={j.id}>{i > 0 && ", "}<Link href={`/project?id=${j.id}`} className="font-semibold text-ink-2 hover:underline">{j.name}</Link></span>)}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      ) : <Empty title={q || trade ? "No matches" : "No contacts yet"} icon={<ContactIcon size={28} />} action={!q && <Button variant="primary" onClick={() => ui.openContactForm()}>Add contact</Button>}>Keep your subs, suppliers and inspectors one tap away. No accounts or invitations.</Empty>}
    </div>
  );
}
