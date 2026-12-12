import type { Settings } from "../types";

export const DEFAULT_PHASES = [
  "Site preparation", "Demolition", "Framing", "Plumbing", "Electrical", "HVAC",
  "Insulation", "Inspections", "Drywall", "Waterproofing", "Tile", "Flooring",
  "Painting", "Cabinetry", "Finish installation", "Punch list", "Final walkthrough",
];

export const DEFAULT_SETTINGS: Settings = {
  id: "settings",
  companyName: "My Workspace",
  statuses: [
    { name: "Estimating", color: "#66635D", active: false },
    { name: "Approved", color: "#4A4842", active: false },
    { name: "Scheduled", color: "#4E3A9C", active: true },
    { name: "In Progress", color: "#0B0B0C", active: true },
    { name: "On Hold", color: "#B93A0E", active: false },
    { name: "Awaiting Materials", color: "#7A4F00", active: true },
    { name: "Awaiting Inspection", color: "#4E3A9C", active: true },
    { name: "Punch List", color: "#FF5A1F", active: true },
    { name: "Completed", color: "#4A4842", active: false },
    { name: "Archived", color: "#8A8478", active: false },
  ],
  phaseLibrary: DEFAULT_PHASES,
  templates: [
    { name: "Bathroom remodel", phases: ["Site preparation", "Demolition", "Plumbing", "Electrical", "Inspections", "Drywall", "Waterproofing", "Tile", "Painting", "Finish installation", "Punch list", "Final walkthrough"] },
    { name: "Kitchen remodel", phases: ["Site preparation", "Demolition", "Framing", "Plumbing", "Electrical", "Inspections", "Drywall", "Flooring", "Cabinetry", "Painting", "Finish installation", "Punch list", "Final walkthrough"] },
    { name: "Water damage reconstruction", phases: ["Site preparation", "Demolition", "Framing", "Plumbing", "Electrical", "Insulation", "Inspections", "Drywall", "Flooring", "Painting", "Punch list", "Final walkthrough"] },
    { name: "Full interior renovation", phases: DEFAULT_PHASES },
    { name: "Blank (no phases)", phases: [] },
  ],
  photoCategories: [
    "Before", "During", "After", "Demolition", "Plumbing", "Electrical",
    "Waterproofing", "Inspections", "Damage", "Deficiencies", "Completed Work",
  ],
  timezone: "America/Los_Angeles",
  remindMissingUpdates: true,
  notificationsEnabled: false,
  eventLeadMinutes: 60,
  missingUpdateTime: "16:00",
  remindTasksDue: true,
  salesmen: [],
  docCategories: ["Contract", "Permit", "Inspection record", "Drawing", "Product specification", "Warranty", "Customer correspondence", "Other"],
  contactTrades: ["General", "Plumbing", "Electrical", "HVAC", "Drywall", "Tile", "Flooring", "Painting", "Cabinetry", "Roofing", "Supplier", "Inspector"],
  seeded: false,
};

/** Status colours used before the recon redesign; swapped for the new palette if never customised. */
export const LEGACY_STATUS_COLORS: Record<string, string> = {
  Estimating: "#8a8478", Approved: "#5b7fa6", Scheduled: "#6f6aa8", "In Progress": "#3f7d5c", "On Hold": "#a07a3a",
  "Awaiting Materials": "#b5803a", "Awaiting Inspection": "#8a5ea8", "Punch List": "#2f7a86", Completed: "#4c6b3c", Archived: "#9a958c",
};
