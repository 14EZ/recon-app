"use client";
import { Columns2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Thumb } from "@/components/bits";
import { CompareSlider } from "@/components/Compare";
import { Card, Empty, Field, Loading, PageHeader, Select, cn } from "@/components/ui";
import { useRows, useTable } from "@/lib/hooks";
import type { Photo } from "@/lib/types";

const isBefore = (p: Photo) => /before|damage|demolition/i.test(p.category);
const isAfter = (p: Photo) => /after|completed/i.test(p.category);
const when = (p: Photo) => p.takenAt ?? p.uploadedAt;

export default function BeforeAfterPage() {
  const photos = useTable("photos");
  const projects = useRows("projects");
  const [pid, setPid] = useState("");
  const [bid, setBid] = useState("");
  const [aid, setAid] = useState("");

  const withPhotos = useMemo(() => projects.filter((p) => (photos ?? []).some((x) => x.projectId === p.id)).sort((a, b) => a.name.localeCompare(b.name)), [projects, photos]);
  const projectId = pid || withPhotos[0]?.id || "";
  const mine = useMemo(() => (photos ?? []).filter((p) => p.projectId === projectId).sort((a, b) => when(a).localeCompare(when(b))), [photos, projectId]);
  if (!photos) return <Loading />;
  if (!withPhotos.length) return <div><PageHeader eyebrow="Marketing" title="Before & After" /><Empty title="No photos yet" icon={<Columns2 size={28} />}>Take “Before” photos at the start of a job and “After” photos at the end to compare them here.</Empty></div>;

  const before = mine.find((p) => p.id === bid) ?? mine.find(isBefore) ?? mine[0];
  const after = mine.find((p) => p.id === aid) ?? [...mine].reverse().find(isAfter) ?? mine[mine.length - 1];

  return (
    <div>
      <PageHeader eyebrow="Drag the handle to compare" title="Before & After" />
      <Field label="Project" className="mb-4 md:w-96">
        <Select value={projectId} onChange={(e) => { setPid(e.target.value); setBid(""); setAid(""); }} className="bg-card!">
          {withPhotos.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      {before && after && before.id !== after.id ? <CompareSlider key={before.id + after.id} before={before} after={after} />
        : <Empty title="Need two photos">Add at least one more photo to this job to compare.</Empty>}
      <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Picker title="Before" photos={mine} selected={before?.id} onPick={setBid} />
        <Picker title="After" photos={[...mine].reverse()} selected={after?.id} onPick={setAid} />
      </div>
    </div>
  );
}

function Picker({ title, photos, selected, onPick }: { title: string; photos: Photo[]; selected?: string; onPick: (id: string) => void }) {
  return (
    <Card className="p-3">
      <p className="mb-2 font-bold">{title}</p>
      <div className="no-scrollbar flex gap-2 overflow-x-auto">
        {photos.map((p) => (
          <div key={p.id} className="shrink-0 text-center">
            <Thumb photo={p} onClick={() => onPick(p.id)} className={cn("h-20 w-20 rounded-xl ring-offset-2", selected === p.id && "ring-2 ring-ink")} />
            <span className="mt-0.5 block max-w-20 truncate text-[10px] text-muted">{p.category}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}
