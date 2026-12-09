export type ID = string;

export type Priority = "low" | "normal" | "high" | "urgent";
export const PRIORITIES: Priority[] = ["low", "normal", "high", "urgent"];

export interface StatusDef {
  name: string;
  color: string; // hex accent
  active: boolean; // counts as an active job (expects daily updates)
}

export interface ProjectTemplate {
  name: string;
  phases: string[];
}

export interface Settings {
  id: "settings";
  companyName: string;
  statuses: StatusDef[];
  phaseLibrary: string[];
  templates: ProjectTemplate[];
  photoCategories: string[];
  timezone: string;
  remindMissingUpdates: boolean;
  seeded: boolean;
}

export interface Project {
  id: ID;
  name: string;
  coverPhotoId?: ID;
  customerId?: ID;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  description: string;
  scope: string;
  startDate?: string; // YYYY-MM-DD
  estCompletion?: string;
  actualCompletion?: string;
  progress: number; // 0-100
  progressMode: "manual" | "tasks" | "phases";
  priority: Priority;
  status: string;
  notes: string;
  nextAction: string;
  nextActionDate?: string;
  lastUpdateAt?: string; // ISO
  starred: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export type PhaseStatus = "not_started" | "in_progress" | "done";
export interface Phase {
  id: ID;
  projectId: ID;
  name: string;
  order: number;
  status: PhaseStatus;
  progress: number;
  weight: number;
  startDate?: string;
  endDate?: string;
  contractor: string;
  notes: string;
  dependsOn: ID[];
  sample?: boolean;
}

export interface DailyLog {
  id: ID;
  projectId: ID;
  at: string; // ISO date-time of the log
  workCompleted: string;
  workInProgress: string;
  workers: string;
  hours?: number;
  materials: string;
  problems: string;
  delays: string;
  inspections: string;
  customerRequests: string;
  additionalWork: string;
  tomorrowPlan: string;
  notes: string;
  photoIds: ID[];
  draft: boolean;
  quick: boolean;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export type TaskStatus = "todo" | "in_progress" | "blocked" | "scheduled" | "done";
export const TASK_STATUSES: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "To Do" },
  { key: "in_progress", label: "In Progress" },
  { key: "blocked", label: "Blocked" },
  { key: "scheduled", label: "Scheduled" },
  { key: "done", label: "Completed" },
];

export interface ChecklistItem {
  id: ID;
  text: string;
  done: boolean;
}

export interface Task {
  id: ID;
  title: string;
  description: string;
  projectId?: ID;
  phaseId?: ID;
  contractor: string;
  priority: Priority;
  startDate?: string;
  dueDate?: string;
  status: TaskStatus;
  checklist: ChecklistItem[];
  notes: string;
  recurrence: "none" | "daily" | "weekly" | "monthly";
  dependsOn: ID[];
  photoIds: ID[];
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export interface Photo {
  id: ID;
  projectId: ID;
  fileId: ID; // original
  thumbId: ID; // optimized thumbnail
  fileName: string;
  mime: string;
  description: string;
  category: string;
  takenAt?: string;
  uploadedAt: string;
  favorite: boolean;
  logId?: ID;
  taskId?: ID;
  phaseId?: ID;
  sample?: boolean;
}

export interface Customer {
  id: ID;
  name: string;
  phone: string;
  email: string;
  address: string;
  commNotes: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export interface Activity {
  id: ID;
  at: string;
  projectId?: ID;
  kind: "project" | "log" | "photo" | "task" | "customer" | "phase";
  action: string; // created / updated / deleted / status / progress ...
  text: string;
  refId?: ID;
  sample?: boolean;
}

export interface Tables {
  projects: Project;
  phases: Phase;
  logs: DailyLog;
  tasks: Task;
  photos: Photo;
  customers: Customer;
  activity: Activity;
}
export type TableName = keyof Tables;
export const TABLE_NAMES: TableName[] = [
  "projects", "phases", "logs", "tasks", "photos", "customers", "activity",
];
