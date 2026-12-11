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
    { name: "Estimating", color: "#8a8478", active: false },
    { name: "Approved", color: "#5b7fa6", active: false },
    { name: "Scheduled", color: "#6f6aa8", active: true },
    { name: "In Progress", color: "#3f7d5c", active: true },
    { name: "On Hold", color: "#a07a3a", active: false },
    { name: "Awaiting Materials", color: "#b5803a", active: true },
    { name: "Awaiting Inspection", color: "#8a5ea8", active: true },
    { name: "Punch List", color: "#2f7a86", active: true },
    { name: "Completed", color: "#4c6b3c", active: false },
    { name: "Archived", color: "#9a958c", active: false },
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
