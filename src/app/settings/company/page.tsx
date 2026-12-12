"use client";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Card, ErrorText, Field, Input, PageHeader, SectionTitle, Textarea } from "@/components/ui";
import { useUI } from "@/components/ui-context";
import { store } from "@/lib/data";
import { useSettings } from "@/lib/hooks";
import type { Settings, StatusDef } from "@/lib/types";

const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export default function CompanySettings() {
  const saved = useSettings();
  const ui = useUI();
  const [s, setS] = useState<Settings>(saved);
  const [orig, setOrig] = useState<StatusDef[]>(saved.statuses);
  const [phaseText, setPhaseText] = useState("");
  const [catText, setCatText] = useState("");
  const [docText, setDocText] = useState("");
  const [tradeText, setTradeText] = useState("");
  const [salesText, setSalesText] = useState("");
  const [tplText, setTplText] = useState<string[]>([]);
  const [err, setErr] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    store.getSettings().then((x) => {
      setS(x); setOrig(x.statuses); setPhaseText(x.phaseLibrary.join("\n")); setCatText(x.photoCategories.join("\n")); setDocText(x.docCategories.join("\n")); setTradeText(x.contactTrades.join("\n")); setSalesText(x.salesmen.join("\n"));
      setTplText(x.templates.map((t) => t.phases.join("\n"))); setLoaded(true);
    });
  }, []);

  const setStatus = (i: number, patch: Partial<StatusDef>) => setS({ ...s, statuses: s.statuses.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const move = (i: number, d: number) => {
    const a = [...s.statuses]; const j = i + d; if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]]; setS({ ...s, statuses: a });
    const o = [...orig]; [o[i], o[j]] = [o[j], o[i]]; setOrig(o);
  };

  const save = async () => {
    setErr("");
    const names = s.statuses.map((x) => x.name.trim());
    if (!s.companyName.trim()) return setErr("Company name is required");
    if (names.some((n) => !n)) return setErr("Status names can't be empty");
    if (new Set(names).size !== names.length) return setErr("Status names must be unique");
    if (!lines(catText).length) return setErr("Keep at least one photo category");
    const next: Settings = {
      ...s, companyName: s.companyName.trim(), statuses: s.statuses.map((x) => ({ ...x, name: x.name.trim() })),
      phaseLibrary: lines(phaseText), photoCategories: lines(catText),
      docCategories: lines(docText).length ? lines(docText) : ["Other"], contactTrades: lines(tradeText), salesmen: lines(salesText),
      templates: s.templates.map((t, i) => ({ name: t.name.trim() || `Template ${i + 1}`, phases: lines(tplText[i] ?? "") })),
    };
    // Carry renamed statuses over to existing projects.
    const renames = orig.map((o, i) => [o?.name, next.statuses[i]?.name] as const).filter(([a, b]) => a && b && a !== b);
    if (renames.length) {
      for (const p of await store.list("projects")) {
        const r = renames.find(([a]) => a === p.status);
        if (r) await store.put("projects", { ...p, status: r[1]! });
      }
    }
    await store.saveSettings(next);
    setOrig(next.statuses);
    ui.toast("Settings saved");
  };

  if (!loaded) return null;
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow="Settings" title="Company settings" actions={<Button variant="primary" onClick={save}>Save changes</Button>} />
      <div className="space-y-5">
        <Card className="p-4">
          <SectionTitle>Company</SectionTitle>
          <Field label="Company name" hint="Shown in the menu header."><Input value={s.companyName} onChange={(e) => setS({ ...s, companyName: e.target.value })} /></Field>
        </Card>

        <Card className="p-4">
          <SectionTitle action={<Button size="sm" onClick={() => { setS({ ...s, statuses: [...s.statuses, { name: "New status", color: "#5b7fa6", active: true }] }); setOrig([...orig, undefined as unknown as StatusDef]); }}><Plus size={16} /> Add</Button>}>Project statuses</SectionTitle>
          <p className="mb-3 text-sm text-muted">“Active” statuses expect a daily update and appear in the Active filter. Renaming updates existing jobs.</p>
          <ul className="space-y-2">
            {s.statuses.map((st, i) => (
              <li key={i} className="flex items-center gap-2">
                <input type="color" value={st.color} onChange={(e) => setStatus(i, { color: e.target.value })} aria-label="Color" className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-line bg-card p-1" />
                <Input value={st.name} onChange={(e) => setStatus(i, { name: e.target.value })} className="h-10" />
                <label className="flex shrink-0 items-center gap-1.5 text-sm font-semibold"><input type="checkbox" checked={st.active} onChange={(e) => setStatus(i, { active: e.target.checked })} className="h-5 w-5 accent-[#0b0b0c]" /> Active</label>
                <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="rounded-full p-1.5 text-muted hover:bg-hover"><ArrowUp size={16} /></button>
                <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="rounded-full p-1.5 text-muted hover:bg-hover"><ArrowDown size={16} /></button>
                <button type="button" aria-label="Remove" onClick={() => { setS({ ...s, statuses: s.statuses.filter((_, j) => j !== i) }); setOrig(orig.filter((_, j) => j !== i)); }} className="rounded-full p-1.5 text-muted hover:bg-hover"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-4">
          <SectionTitle>Construction phase library</SectionTitle>
          <Field label="One phase per line" hint="Offered when adding phases to a job."><Textarea rows={8} value={phaseText} onChange={(e) => setPhaseText(e.target.value)} /></Field>
        </Card>

        <Card className="p-4">
          <SectionTitle action={<Button size="sm" onClick={() => { setS({ ...s, templates: [...s.templates, { name: "New template", phases: [] }] }); setTplText([...tplText, ""]); }}><Plus size={16} /> Add</Button>}>Project templates</SectionTitle>
          <div className="space-y-4">
            {s.templates.map((t, i) => (
              <div key={i} className="rounded-2xl border border-line p-3">
                <div className="mb-2 flex gap-2">
                  <Input value={t.name} onChange={(e) => setS({ ...s, templates: s.templates.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} className="h-10 font-semibold" />
                  <button type="button" aria-label="Remove template" onClick={() => { setS({ ...s, templates: s.templates.filter((_, j) => j !== i) }); setTplText(tplText.filter((_, j) => j !== i)); }} className="rounded-full p-2 text-muted hover:bg-hover"><Trash2 size={16} /></button>
                </div>
                <Textarea rows={4} value={tplText[i] ?? ""} onChange={(e) => setTplText(tplText.map((x, j) => (j === i ? e.target.value : x)))} placeholder="One phase per line" />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <SectionTitle>Photo categories</SectionTitle>
          <Field label="One category per line"><Textarea rows={6} value={catText} onChange={(e) => setCatText(e.target.value)} /></Field>
        </Card>
        <Card className="p-4">
          <SectionTitle>Salesmen</SectionTitle>
          <Field label="Main project managers you assign to jobs, one per line"><Textarea rows={4} value={salesText} onChange={(e) => setSalesText(e.target.value)} /></Field>
        </Card>

        <Card className="p-4">
          <SectionTitle>Document categories</SectionTitle>
          <Field label="One category per line"><Textarea rows={6} value={docText} onChange={(e) => setDocText(e.target.value)} /></Field>
        </Card>

        <Card className="p-4">
          <SectionTitle>Contact trades</SectionTitle>
          <Field label="Suggestions when adding contacts, one per line"><Textarea rows={6} value={tradeText} onChange={(e) => setTradeText(e.target.value)} /></Field>
        </Card>
        <ErrorText>{err}</ErrorText>
        <Button variant="primary" onClick={save} className="w-full md:w-auto">Save changes</Button>
      </div>
    </div>
  );
}
