"use client";
import { createContext, useContext } from "react";
import type { DocFile, ID, ScheduleEvent, Task } from "@/lib/types";

export interface UIActions {
  openSearch(): void;
  openQuickAdd(): void;
  openQuickUpdate(projectId?: ID): void;
  openPhotoUpload(opts?: { projectId?: ID; files?: File[]; logId?: ID; taskId?: ID }): void;
  /** Opens the camera / file picker, then the photo sheet. */
  pickPhotos(opts?: { projectId?: ID; camera?: boolean; logId?: ID; taskId?: ID }): void;
  openProjectForm(id?: ID): void;
  openTaskForm(task?: Partial<Task> & { id?: ID }): void;
  openCustomerForm(id?: ID, onSaved?: (id: ID) => void): void;
  openEventForm(event?: Partial<ScheduleEvent> & { id?: ID }): void;
  openContactForm(id?: ID, onSaved?: (id: ID) => void): void;
  openDocUpload(init?: Partial<DocFile> & { files?: File[] }): void;
  toast(msg: string): void;
}

export const UICtx = createContext<UIActions | null>(null);
export function useUI() {
  const v = useContext(UICtx);
  if (!v) throw new Error("useUI outside provider");
  return v;
}
