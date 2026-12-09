"use client";
import { Mail, MessageSquare, Phone, Plus, Search, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, Empty, Input, Loading, PageHeader } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { matches } from "@/lib/derive";
import { useTable } from "@/lib/hooks";

export default function CustomersPage() {
  const ui = useUI();
  const customers = useTable("customers");
  const projects = useTable("projects") ?? [];
  const [q, setQ] = useState("");
  if (!customers) return <Loading />;
  const list = customers.filter((c) => !q || matches(q, c.name, c.phone, c.email, c.address, c.notes)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div>
      <PageHeader title="Customers" subtitle={`${customers.length} in directory`} actions={<Button variant="primary" onClick={() => ui.openCustomerForm()}><Plus size={18} /> New customer</Button>} />
      <div className="relative mb-4">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email, address" className="pl-10" />
      </div>
      {list.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {list.map((c) => {
            const jobs = projects.filter((p) => p.customerId === c.id);
            return (
              <Card key={c.id} className="flex items-center gap-3 p-3">
                <Link href={`/customer?id=${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-hover font-bold text-ink-2">{c.name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join("") || <User size={18} />}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{c.name}</span>
                    <span className="block truncate text-sm text-muted">{c.address || c.phone || c.email || "No contact info"}</span>
                    <span className="block text-xs text-muted">{jobs.length} job{jobs.length === 1 ? "" : "s"}</span>
                  </span>
                </Link>
                {c.phone && <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="rounded-xl p-2.5 hover:bg-hover"><Phone size={18} /></a>}
                {c.phone && <a href={`sms:${c.phone}`} aria-label={`Text ${c.name}`} className="hidden rounded-xl p-2.5 hover:bg-hover sm:block"><MessageSquare size={18} /></a>}
                {c.email && <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`} className="hidden rounded-xl p-2.5 hover:bg-hover sm:block"><Mail size={18} /></a>}
              </Card>
            );
          })}
        </div>
      ) : <Empty title={q ? "No matches" : "No customers yet"} icon={<User size={28} />} action={!q && <Button variant="primary" onClick={() => ui.openCustomerForm()}>Add customer</Button>}>Customers don&apos;t get accounts — this is your private directory.</Empty>}
    </div>
  );
}
