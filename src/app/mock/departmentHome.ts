import type { DepartmentId } from "../suite/departments";

// Figures for department homes that have no home screen of their own yet. Every department now has one,
// so this is empty; the generic home still reads it for any department added later.
export const DEPARTMENT_HOME: Partial<Record<DepartmentId, { sub: string; stats: Array<{ label: string; value: string; sub: string }> }>> = {};
