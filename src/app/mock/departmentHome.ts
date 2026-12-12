import type { DepartmentId } from "../suite/departments";

// Mock figures for department homes that have no dedicated home screen yet.
export const DEPARTMENT_HOME: Partial<Record<DepartmentId, { sub: string; stats: Array<{ label: string; value: string; sub: string }> }>> = {
  "properties-settings": {
    sub: "Branches, hotel details, sync and print settings.",
    stats: [
      { label: "Branches", value: "3", sub: "Abuja, Lagos, Port Harcourt" },
      { label: "Rooms", value: "123", sub: "Across 6 room types" },
      { label: "VAT", value: "7.5%", sub: "Applied to every bill" },
      { label: "Print templates", value: "6", sub: "Receipts, folios, tickets" },
    ],
  },
};
