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
  /** Browser notifications while the app is open (or installed). */
  notificationsEnabled: boolean;
  /** Minutes before a scheduled event to remind. */
  eventLeadMinutes: number;
  /** HH:MM (Pacific) after which missing daily updates trigger a reminder. */
  missingUpdateTime: string;
  remindTasksDue: boolean;
  docCategories: string[];
  salesmen: string[];
  contactTrades: string[];
  seeded: boolean;
}

export interface Project {
  id: ID;
  /** Display name: the nickname if set, otherwise the address. */
  name: string;
  nickname?: string;
  /** Main project manager for the job. */
  salesman?: string;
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
  /** Map pin. Set from the address (geocoded) or dragged by hand. */
  lat?: number;
  lng?: number;
  /** The address the pin was looked up from; a changed address re-places the pin. */
  geoAddress?: string;
  /** True when the pin was placed by hand; auto-lookup then leaves it alone. */
  pinManual?: boolean;
  contactIds?: ID[]; // linked contractor/vendor contacts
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
  portfolio?: boolean;
  /** Freehand annotation strokes in 0..1 image coordinates. */
  annotations?: { color: string; points: [number, number][] }[];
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

export type EventType =
  | "work" | "subcontractor" | "delivery" | "inspection" | "meeting" | "site_visit" | "walkthrough" | "milestone" | "reminder";
export const EVENT_TYPES: { key: EventType; label: string; color: string }[] = [
  { key: "work", label: "Construction work", color: "#3f7d5c" },
  { key: "subcontractor", label: "Subcontractor visit", color: "#2f7a86" },
  { key: "delivery", label: "Material delivery", color: "#b5803a" },
  { key: "inspection", label: "Inspection", color: "#8a5ea8" },
  { key: "meeting", label: "Customer meeting", color: "#5b7fa6" },
  { key: "site_visit", label: "Site visit", color: "#6f6aa8" },
  { key: "walkthrough", label: "Walkthrough", color: "#a0603a" },
  { key: "milestone", label: "Milestone", color: "#26241f" },
  { key: "reminder", label: "Personal reminder", color: "#8a8478" },
];

export interface ScheduleEvent {
  id: ID;
  title: string;
  type: EventType;
  projectId?: ID;
  phaseId?: ID;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM (Pacific); empty = all day
  durationMin: number;
  location: string;
  contractor: string;
  contactId?: ID;
  notes: string;
  done: boolean;
  remind: boolean;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export interface Contact {
  id: ID;
  name: string;
  company: string;
  trade: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  sample?: boolean;
}

export interface DocFile {
  id: ID;
  projectId?: ID;
  customerId?: ID;
  taskId?: ID;
  phaseId?: ID;
  fileId: ID;
  name: string;
  mime: string;
  size: number;
  category: string;
  notes: string;
  uploadedAt: string;
  sample?: boolean;
}

export interface Activity {
  id: ID;
  at: string;
  projectId?: ID;
  kind: "project" | "log" | "photo" | "task" | "customer" | "phase" | "event" | "contact" | "document";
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
  events: ScheduleEvent;
  contacts: Contact;
  documents: DocFile;
}
export type TableName = keyof Tables;
export const TABLE_NAMES: TableName[] = [
  "projects", "phases", "logs", "tasks", "photos", "customers", "activity", "events", "contacts", "documents",
];
