"use client";
import {
  Calendar, Camera, CircleCheck, ClipboardList, Contact as ContactIcon, FileText, Folder, Hammer, ListChecks, MapPin, Star, User,
} from "lucide-react";
import Link from "next/link";
import { saveTask } from "@/lib/actions";
import { fmtDay, relative, today } from "@/lib/dates";
import { isOverdue, statusDef } from "@/lib/derive";
import { useFileUrl, useSettings } from "@/lib/hooks";
import type { Activity, Photo, Priority, Project, Task } from "@/lib/types";
import { TASK_STATUSES } from "@/lib/types";
import { Badge, Progress, cn } from "./ui";
import { useUI } from "./ui-context";

export function StatusBadge({ status }: { status: string }) {
  const s = useSettings();
  return <Badge color={statusDef(s, status).color}>{status}</Badge>;
}

const PRI: Record<Priority, string> = { low: "#8a8478", normal: "#5b7fa6", high: "#b5803a", urgent: "#b04a3c" };
export function PriorityBadge({ priority }: { priority: Priority }) {
  if (priority === "normal") return null;
  return <Badge color={PRI[priority]}>{priority[0].toUpperCase() + priority.slice(1)}</Badge>;
}

export function Thumb({ photo, className, onClick }: { photo?: Photo; className?: string; onClick?: () => void }) {
  const url = useFileUrl(photo?.thumbId);
  const inner = url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={photo?.description || photo?.category || "Photo"} className="h-full w-full object-cover" loading="lazy" />
  ) : <div className="flex h-full w-full items-center justify-center text-muted"><Camera size={22} /></div>;
  const cls = cn("block overflow-hidden bg-hover", className);
  return onClick ? <button type="button" onClick={onClick} className={cls}>{inner}</button> : <div className={cls}>{inner}</div>;
}

export function ProjectCard({ project, cover, missing }: { project: Project; cover?: Photo; missing?: boolean }) {
  return (
    <Link href={`/project?id=${project.id}`} className="group flex gap-3 rounded-2xl border border-line bg-card p-3 transition hover:border-line-strong">
      <Thumb photo={cover} className="h-20 w-20 shrink-0 rounded-xl md:h-24 md:w-24" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 flex-1 font-bold leading-snug">{project.name}</p>
          {project.starred && <Star size={16} className="mt-0.5 shrink-0 fill-warn text-warn" aria-label="Starred" />}
        </div>
        <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted"><MapPin size={13} className="shrink-0" />{project.address || "No address"}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={project.status} />
          <PriorityBadge priority={project.priority} />
          {project.archived && <Badge>Archived</Badge>}
          {missing && <Badge color="#b04a3c">No update today</Badge>}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Progress value={project.progress} className="h-1.5" />
          <span className="w-9 text-right text-xs font-semibold text-ink-2">{project.progress}%</span>
        </div>
      </div>
    </Link>
  );
}

const KIND_ICON: Record<Activity["kind"], typeof Folder> = { project: Folder, log: ClipboardList, photo: Camera, task: ListChecks, customer: User, phase: Hammer, event: Calendar, contact: ContactIcon, document: FileText };
export function ActivityFeed({ items, projects, showProject = true, limit }: { items: Activity[]; projects: Project[]; showProject?: boolean; limit?: number }) {
  const list = [...items].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!list.length) return <p className="text-sm text-muted">No activity yet.</p>;
  return (
    <ol className="space-y-0">
      {list.map((a) => {
        const Icon = KIND_ICON[a.kind] ?? CircleCheck;
        const p = projects.find((x) => x.id === a.projectId);
        return (
          <li key={a.id} className="flex gap-3 border-b border-line py-3 last:border-0">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-hover text-ink-2"><Icon size={15} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] leading-snug">{a.text}</p>
              <p className="mt-0.5 text-xs text-muted">
                {relative(a.at)}
                {showProject && p && <> · <Link href={`/project?id=${p.id}`} className="font-semibold hover:underline">{p.name}</Link></>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function TaskRow({ task, projects, showProject = true }: { task: Task; projects?: Project[]; showProject?: boolean }) {
  const ui = useUI();
  const done = task.status === "done";
  const overdue = isOverdue(task);
  const p = projects?.find((x) => x.id === task.projectId);
  const checklistDone = task.checklist.filter((c) => c.done).length;
  return (
    <div className="flex items-start gap-3 border-b border-line py-3 last:border-0">
      <button
        type="button"
        aria-label={done ? "Mark not done" : "Mark done"}
        onClick={() => saveTask({ ...task, status: done ? "todo" : "done" })}
        className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", done ? "border-accent bg-accent text-white" : "border-line-strong hover:border-ink")}
      >
        {done && <CircleCheck size={14} />}
      </button>
      <button type="button" className="min-w-0 flex-1 text-left" onClick={() => ui.openTaskForm(task)}>
        <p className={cn("font-semibold leading-snug", done && "text-muted line-through")}>{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          {task.dueDate && <span className={cn(overdue && "font-bold text-danger")}>{overdue ? "Overdue · " : task.dueDate === today() ? "Today · " : "Due "}{fmtDay(task.dueDate)}</span>}
          {task.status !== "todo" && task.status !== "done" && <Badge>{TASK_STATUSES.find((s) => s.key === task.status)?.label}</Badge>}
          <PriorityBadge priority={task.priority} />
          {task.checklist.length > 0 && <span>{checklistDone}/{task.checklist.length} checklist</span>}
          {task.contractor && <span>{task.contractor}</span>}
          {task.recurrence !== "none" && <span>Repeats {task.recurrence}</span>}
          {showProject && p && <span className="truncate font-semibold text-ink-2">{p.name}</span>}
        </div>
      </button>
    </div>
  );
}
