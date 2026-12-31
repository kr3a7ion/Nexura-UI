// The suite's sidebar (design guide, PRD B2): a dark rail that anchors the light canvas. Every department the role
// may open is listed; the open one shows its screens. The active item is a gradient pill.
import { ChevronLeft, ChevronRight, LayoutGrid, LogOut } from "lucide-react";
import { EMPTY_HOTEL, PROPERTY_PROFILE, display, type Role } from "../constants";
import { Mark } from "../AuthFrame";
import { BRAND_COLOR, INK, SURFACE, ON_DARK } from "../tokens";
import { BRAND } from "../brand/Brand";
import { businessDay } from "../mock/day";
import type { Department } from "./departments";

const LINE = ON_DARK.line;
const SOFT = INK.onDarkSoft;
// Sidebar section headings use the brand's light accent so they read as labels for the links below, never as links.
const HEADING = ON_DARK.heading;
const HEADING_RULE = SURFACE.sidebarHover;

type Props = {
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
  screen: string;
  departments: Department[];
  current?: Department;
  opens: (screen: string) => boolean;
  onHome: () => void;
  onOpenDepartment: (department: Department) => void;
  onOpenScreen: (screen: string, label: string) => void;
  staffName: string;
  initials: string;
  role: Role;
  roleLabels: Record<Role, string>;
  onSwitchRole: (role: Role) => void;
  onLogout: () => void;
};

export function Sidebar({ collapsed, onCollapse, screen, departments, current, opens, onHome, onOpenDepartment, onOpenScreen, staffName, initials, role, roleLabels, onSwitchRole, onLogout }: Props) {
  const row = (active: boolean) => active
    ? { backgroundImage: BRAND_COLOR.gradient, boxShadow: BRAND_COLOR.shadow, color: "white", fontWeight: 600 }
    : { color: SOFT, fontWeight: 500 };
  const day = businessDay().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return (
    <aside className="relative z-20 flex h-full flex-shrink-0 flex-col overflow-hidden transition-[width] duration-200 motion-reduce:transition-none" style={{ width: collapsed ? 72 : 240, backgroundColor: SURFACE.sidebar, fontFamily: display }}>
      <div className="flex h-[68px] flex-shrink-0 items-center gap-2.5 px-[18px]">
        <Mark size={26} />
        {!collapsed && <span className="flex-1 text-[20px] font-bold" style={{ color: INK.onDark, letterSpacing: "-0.01em" }}>{BRAND.name}</span>}
        {!collapsed && <button aria-label="Collapse the sidebar" onClick={() => onCollapse(true)} className="flex h-8 w-8 flex-none items-center justify-center rounded-lg hover:bg-[var(--bg-sidebar-hover)]" style={{ color: SOFT }}><ChevronLeft size={14} /></button>}
      </div>
      {!collapsed && <div className="mx-3 mb-1 rounded-[10px] px-3 py-2 leading-tight" style={{ backgroundColor: SURFACE.sidebarHover }}>
        <div className="text-[13px] font-semibold" style={{ color: INK.onDark }}>{PROPERTY_PROFILE.name}</div>
        <div className="mt-0.5 text-[12px]" style={{ color: SOFT, fontFamily: "Inter, sans-serif" }}>Business day {day}</div>
      </div>}

      <nav aria-label="Departments" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-2" style={{ scrollbarWidth: "none" }}>
        {collapsed && <button aria-label="Expand the sidebar" onClick={() => onCollapse(false)} className="mb-1 flex h-10 w-full items-center justify-center rounded-[10px] hover:bg-[var(--bg-sidebar-hover)]" style={{ color: SOFT }}><ChevronRight size={14} /></button>}
        <button onClick={onHome} title={collapsed ? "Suite home" : undefined} className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm hover:bg-[var(--bg-sidebar-hover)]" style={row(screen === "suite-home")}>
          <LayoutGrid size={18} className="flex-none" />{!collapsed && "Suite home"}
        </button>
        <div className="mt-1 space-y-px">
          {[...departments.filter(d => !d.shared), ...departments.filter(d => d.shared)].map((department, i, list) => {
            const open = current?.id === department.id;
            return (
              <div key={department.id}>
                {/* Shared tools (Communications) sit below the departments, after a rule: every department uses them. */}
                {department.shared && !list[i - 1]?.shared && <div aria-hidden="true" className="mx-3 my-2 h-px" style={{ backgroundColor: LINE }} />}
                <button onClick={() => onOpenDepartment(department)} title={collapsed ? department.name : undefined} aria-current={open && screen === department.home ? "page" : undefined}
                  className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm hover:bg-[var(--bg-sidebar-hover)]" style={row(open && screen === department.home)}>
                  <department.icon size={18} className="flex-none" style={{ color: open ? "white" : SOFT }} />
                  {!collapsed && <span className="truncate" style={{ fontWeight: open ? 600 : 500, color: open ? "white" : SOFT }}>{department.name}</span>}
                </button>
                {open && !collapsed && (
                  <div role="group" aria-label={`${department.name} screens`} className="mb-2 ml-[22px] mt-0.5 border-l-2" style={{ borderColor: LINE }}>
                    {department.screens.map(group => {
                      const items = group.items.filter(item => opens(item.screen));
                      if (!items.length) return null;
                      return (
                        <div key={group.label} className="pt-1.5 first:pt-0.5">
                          {department.screens.length > 1 && (
                            // A section heading, not a link: accent caps with a rule after it, no hover, no pointer.
                            <div className="flex cursor-default select-none items-center gap-2 pb-1 pl-3.5 pr-2 pt-2 text-[10px] font-bold" style={{ color: HEADING, fontFamily: "Inter, sans-serif", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                              <span className="flex-none">{group.label}</span>
                              <span aria-hidden="true" className="h-px flex-1" style={{ backgroundColor: HEADING_RULE }} />
                            </div>
                          )}
                          {items.map(item => {
                            const active = screen === item.screen;
                            return <button key={`${group.label}-${item.screen}`} onClick={() => onOpenScreen(item.screen, item.label)} aria-current={active ? "page" : undefined}
                              className="-ml-0.5 block w-full truncate rounded-r-lg border-l-2 px-3.5 py-[7px] text-left text-[13px] hover:bg-[var(--bg-sidebar-hover)]"
                              style={{ borderColor: active ? ON_DARK.mark : "transparent", backgroundColor: active ? SURFACE.sidebarHover : "transparent", color: active ? "white" : SOFT, fontWeight: active ? 600 : 400, fontFamily: "Inter, sans-serif" }}>{item.label}</button>;
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      <div className="relative z-10 flex-shrink-0 border-t px-3 py-3" style={{ borderColor: LINE }}>
        {collapsed
          ? <button onClick={onLogout} title="Sign out" aria-label="Sign out" className="flex h-10 w-full items-center justify-center rounded-[10px] hover:bg-[var(--bg-sidebar-hover)]" style={{ color: SOFT }}><LogOut size={16} /></button>
          : <>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>{initials}</span>
              <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[13px] font-semibold" style={{ color: INK.onDark }}>{staffName}</span><span className="block truncate text-xs" style={{ color: SOFT, fontFamily: "Inter, sans-serif" }}>{roleLabels[role]}</span></span>
              <button onClick={onLogout} title="Sign out" aria-label="Sign out" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[var(--bg-sidebar-hover)]" style={{ color: SOFT }}><LogOut size={15} /></button>
            </div>
            {!EMPTY_HOTEL && <select aria-label="Switch role (demo)" value={role} onChange={event => onSwitchRole(event.target.value as Role)} className="mt-2 w-full cursor-pointer rounded-lg border px-2 py-1.5 text-xs outline-none" style={{ borderColor: ON_DARK.border, color: INK.onDark, backgroundColor: SURFACE.sidebarHover, fontFamily: "Inter, sans-serif" }}>
              {(Object.keys(roleLabels) as Role[]).map(item => <option key={item} value={item}>Demo role: {roleLabels[item]}</option>)}
            </select>}
          </>}
      </div>

    </aside>
  );
}
