"use client";
import Link from "next/link";
import { fmtDateTime, fmtTime } from "@/lib/dates";
import type { DailyLog, Photo, Project } from "@/lib/types";
import { Thumb } from "./bits";
import { Badge } from "./ui";

const FIELDS: [keyof DailyLog, string][] = [
  ["workCompleted", "Completed"], ["workInProgress", "In progress"], ["workers", "On site"], ["materials", "Materials"],
  ["problems", "Problems"], ["delays", "Delays"], ["inspections", "Inspections"], ["customerRequests", "Customer requests"],
  ["additionalWork", "Additional work"], ["tomorrowPlan", "Tomorrow"], ["notes", "Notes"],
];

export function LogCard({ log, project, photos }: { log: DailyLog; project?: Project; photos: Photo[] }) {
  const ph = photos.filter((p) => p.logId === log.id || log.photoIds.includes(p.id));
  const filled = FIELDS.filter(([k]) => String(log[k] ?? "").trim());
  return (
    <Link href={`/log?id=${log.id}`} className="block rounded-[22px] bg-card p-4 transition hover:shadow-[0_2px_12px_rgba(11,11,12,.06)] md:rounded-[24px] md:px-6 md:py-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="font-bold md:hidden">{fmtDateTime(log.at)}</span>
        <span className="hidden text-[16px] font-semibold md:inline">{fmtTime(log.at)}</span>
        {log.draft && <Badge tone="amber">Draft</Badge>}
        {log.quick ? <Badge>Quick update</Badge> : <Badge tone="violet" className="hidden md:inline-flex">Full log</Badge>}
        {log.hours !== undefined && <span className="text-sm text-muted">{log.hours} h</span>}
        {project && <span className="ml-auto truncate text-sm font-semibold text-ink-2 md:text-[15px] md:font-normal md:text-muted">{project.name}</span>}
      </div>
      <dl className="space-y-1 text-[15px] md:text-[16px]">
        {filled.slice(0, 4).map(([k, label]) => (
          <div key={k} className="flex gap-2 md:gap-4">
            {!(log.quick && k === "notes") && <dt className="w-24 shrink-0 text-sm font-semibold text-muted md:w-32 md:text-[15px] md:font-normal">{label}</dt>}
            <dd className="line-clamp-2 min-w-0 whitespace-pre-line">{String(log[k])}</dd>
          </div>
        ))}
        {filled.length > 4 && <p className="text-sm text-muted">+{filled.length - 4} more fields</p>}
        {!filled.length && <p className="text-sm text-muted">Empty log</p>}
      </dl>
      {ph.length > 0 && (
        <div className="mt-3 flex gap-1.5">
          {ph.slice(0, 5).map((p) => <Thumb key={p.id} photo={p} className="h-14 w-14 rounded-lg" />)}
          {ph.length > 5 && <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-fill text-sm font-semibold">+{ph.length - 5}</span>}
        </div>
      )}
    </Link>
  );
}
