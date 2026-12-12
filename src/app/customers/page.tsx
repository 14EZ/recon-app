"use client";
import { Mail, MessageSquare, Phone, Plus, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, Empty, Loading, PageHeader, SearchField, cn, roundLink } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { matches } from "@/lib/derive";
import { useRows, useTable } from "@/lib/hooks";

const initials = (name: string) =>
  name.replace(/^sample\s*[–-]\s*/i, "").split(/[\s&]+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

export default function CustomersPage() {
  const ui = useUI();
  const customers = useTable("customers");
  const projects = useRows("projects");
  const [q, setQ] = useState("");
  if (!customers) return <Loading />;
  const list = customers.filter((c) => !q || matches(q, c.name, c.phone, c.email, c.address, c.notes)).sort((a, b) => a.name.localeCompare(b.name));
  // The customer with the most active work gets the Signal avatar (one accent per view).
  const jobsOf = (id: string) => projects.filter((p) => p.customerId === id);
  const busiest = [...customers].sort((a, b) => jobsOf(b.id).length - jobsOf(a.id).length)[0]?.id;
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={`${customers.length} in directory`} title="Customers"
        actions={<Button variant="primary" onClick={() => ui.openCustomerForm()}><Plus size={18} /> New</Button>} />
      <SearchField value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email, address" aria-label="Search customers" className="mb-2.5" />
      {list.length ? (
        <Card className="px-3 py-1">
          {list.map((c, i) => {
            const jobs = jobsOf(c.id);
            return (
              <div key={c.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                <Link href={`/customer?id=${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[14px] font-bold",
                    c.id === busiest && jobs.length > 1 ? "bg-signal text-ink" : i === 0 ? "bg-ink text-bg" : "bg-fill text-ink")}>
                    {initials(c.name) || <User size={18} />}
                  </span>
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
        </Card>
      ) : <Empty title={q ? "No matches" : "No customers yet"} icon={<User size={22} />} action={!q && <Button variant="primary" onClick={() => ui.openCustomerForm()}>Add customer</Button>}>Customers don&apos;t get accounts — this is your private directory.</Empty>}
    </div>
  );
}
