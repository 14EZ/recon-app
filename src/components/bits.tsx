"use client";
import {
  Calendar, Camera, Check, CircleCheck, ClipboardList, Contact as ContactIcon, FileText, Folder, Hammer, ListChecks, Star, User,
} from "lucide-react";
import Link from "next/link";
import { saveTask } from "@/lib/actions";
import { fmtDay, relative, today } from "@/lib/dates";
import { isOverdue, statusDef } from "@/lib/derive";
import { useFileUrl, useMediaQuery, useSettings } from "@/lib/hooks";
import type { Activity, Photo, Priority, Project, Task } from "@/lib/types";
import { Badge, Progress, type Tone, cn } from "./ui";
import { useUI } from "./ui-context";

export function StatusBadge({ status }: { status: string }) {
  const s = useSettings();
  return <Badge color={statusDef(s, status).color}>{status}</Badge>;
}

const PRI_TONE: Record<Priority, Tone | null> = { low: "neutral", normal: null, high: "amber", urgent: "urgent" };
export function PriorityBadge({ priority }: { priority: Priority }) {
  const tone = PRI_TONE[priority];
  if (!tone) return null;
  return <Badge tone={tone}>{priority[0].toUpperCase() + priority.slice(1)}</Badge>;
}

export function Thumb({ photo, className, onClick }: { photo?: Photo; className?: string; onClick?: () => void }) {
  const url = useFileUrl(photo?.thumbId);
  const inner = url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={photo?.description || photo?.category || "Photo"} className="h-full w-full object-cover" loading="lazy" />
  ) : <div className="flex h-full w-full items-center justify-center text-[11px] font-medium text-muted"><Camera size={20} strokeWidth={1.6} /></div>;
  const cls = cn("block overflow-hidden bg-fill", className);
  return onClick ? <button type="button" onClick={onClick} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>;
}

export function ProjectCard({ project, cover, missing }: { project: Project; cover?: Photo; missing?: boolean }) {
  return (
    <Link href={`/project?id=${project.id}`} className="group flex gap-3.5 rounded-[22px] bg-card p-2.5 transition hover:shadow-[0_2px_12px_rgba(11,11,12,.06)]">
      <Thumb photo={cover} className="h-16 w-[76px] shrink-0 rounded-2xl md:h-20 md:w-24" />
      <div className="min-w-0 flex-1 py-1 pr-1.5">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 flex-1 text-[16px] font-semibold leading-snug">{project.name}</p>
          {project.starred && <Star size={15} className="mt-1 shrink-0 fill-signal text-signal" aria-label="Starred" />}
        </div>
        <p className="mt-0.5 truncate text-[13px] text-muted">{project.nickname ? project.address : project.address && project.name !== project.address ? project.address : project.contactName || "\u00a0"}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={project.status} />
          <PriorityBadge priority={project.priority} />
          {project.archived && <Badge>Archived</Badge>}
          {missing && <Badge tone="alert">No update today</Badge>}
        </div>
        <Progress value={project.progress} label className="mt-2.5" />
      </div>
    </Link>
  );
}

const KIND_ICON: Record<Activity["kind"], typeof Folder> = { project: Folder, log: ClipboardList, photo: Camera, task: ListChecks, customer: User, phase: Hammer, event: Calendar, contact: ContactIcon, document: FileText };
export function ActivityFeed({ items, projects, showProject = true, limit }: { items: Activity[]; projects: Project[]; showProject?: boolean; limit?: number }) {
  const list = [...items].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!list.length) return <p className="py-2 text-[14px] text-muted">No activity yet.</p>;
  return (
    <ol>
      {list.map((a) => {
        const Icon = KIND_ICON[a.kind] ?? CircleCheck;
        const p = projects.find((x) => x.id === a.projectId);
        return (
          <li key={a.id} className="flex gap-3 border-b border-line py-3 last:border-0">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fill text-ink"><Icon size={15} strokeWidth={1.8} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-snug">{a.text}</p>
              <p className="mt-0.5 text-[12px] text-muted">
                {relative(a.at)}
                {showProject && p && <> · <Link href={`/project?id=${p.id}`} className="font-semibold text-ink-2 hover:text-ink">{p.name}</Link></>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Round check + title; project shown as an eyebrow above the title (as in the design). */
export function TaskRow({ task, projects, showProject = true, compact }: { task: Task; projects?: Project[]; showProject?: boolean; compact?: boolean }) {
  const ui = useUI();
  /** Website layout (title · date column · chips) on wide screens; compact rows keep the phone layout. */
  const wide = useMediaQuery("(min-width: 768px)") && !compact;
  const done = task.status === "done";
  const overdue = isOverdue(task);
  const p = projects?.find((x) => x.id === task.projectId);
  const checklistDone = task.checklist.filter((c) => c.done).length;
  const isToday = task.dueDate === today();
  const short = (d: string) => fmtDay(d).replace(/, \d{4}$/, "");
  const chips = <>
    {task.status === "blocked" && <Badge tone="violet">Blocked</Badge>}
    {task.status === "in_progress" && <Badge>In progress</Badge>}
    {task.status === "scheduled" && <Badge tone="violet">Scheduled</Badge>}
    <PriorityBadge priority={task.priority} />
  </>;
  return (
    <div className={cn("flex gap-3.5 border-b border-line last:border-0", wide ? "items-center py-3.5" : "items-start py-3")}>
      <button
        type="button"
        aria-label={done ? "Mark not done" : "Mark done"}
        onClick={() => saveTask({ ...task, status: done ? "todo" : "done" })}
        className={cn("mt-[1px] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-[1.8px] transition", done ? "border-ink bg-ink text-bg" : "border-line-strong bg-card hover:border-ink")}
      >
        {done && <Check size={14} strokeWidth={2.5} />}
      </button>
      {wide ? (
        <button type="button" className="flex min-w-0 flex-1 items-center gap-4 text-left" onClick={() => ui.openTaskForm(task)}>
          <div className="min-w-0 flex-1">
            <p className={cn("text-[16px] font-medium leading-snug", done && "text-muted line-through")}>{task.title}</p>
            <p className="mt-0.5 truncate text-[14px] text-muted">
              {[showProject && p?.name, task.checklist.length > 0 && `${checklistDone}/${task.checklist.length} checklist`, task.contractor, task.recurrence !== "none" && `Repeats ${task.recurrence}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className={cn("w-28 shrink-0 text-[15px] font-semibold", overdue && !done ? "text-danger" : "text-ink")}>
            {task.dueDate && !done ? (isToday ? "Today" : short(task.dueDate)) : ""}
          </span>
          <span className="flex min-w-[140px] shrink-0 flex-wrap justify-end gap-1.5">{chips}</span>
        </button>
      ) : (
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => ui.openTaskForm(task)}>
          {showProject && p && <p className="mb-1 truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{p.name}</p>}
          <p className={cn("text-[15px] font-medium leading-snug", done && "text-muted line-through")}>{task.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]">
            {task.dueDate && !done && (overdue
              ? <span className="font-semibold text-danger">{short(task.dueDate)}</span>
              : isToday ? <Badge>Today</Badge> : <span className="text-muted">Due {short(task.dueDate)}</span>)}
            {chips}
            {task.checklist.length > 0 && <span className="text-muted">{checklistDone}/{task.checklist.length} checklist</span>}
            {task.contractor && <span className="text-muted">{task.contractor}</span>}
            {task.recurrence !== "none" && <span className="text-muted">Repeats {task.recurrence}</span>}
          </div>
        </button>
      )}
    </div>
  );
}
