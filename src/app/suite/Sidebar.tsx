// The suite's sidebar (design concept B): white, every department listed, the open one shows its screens,
// and "Nexura" set large at the foot, cropped by the edge, as on sign-in.
import { CaretLeft, CaretRight, SignOut, SquaresFour } from "@phosphor-icons/react";
import { PROPERTY_PROFILE, TEAL, TEXT, display, type Role } from "../constants";
import { Mark, NEXURA_DEEP, NEXURA_INK } from "../AuthFrame";
import { BRAND } from "../brand/Brand";
import { businessDay } from "../mock/day";
import type { Department } from "./departments";

const LINE = "#D7E3E1";
const ACTIVE_BG = "#E8F3F2";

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
  const row = (active: boolean) => ({ backgroundColor: active ? ACTIVE_BG : "transparent", color: active ? NEXURA_DEEP : NEXURA_INK, fontWeight: active ? 700 : 500 });
  const day = businessDay().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return (
    <aside className="relative z-20 flex h-full flex-shrink-0 flex-col overflow-hidden bg-white transition-[width] duration-200" style={{ width: collapsed ? 68 : 280, borderRight: `1px solid ${LINE}` }}>
      <div className="flex h-16 flex-shrink-0 items-center gap-3 px-[18px]">
        <Mark size={32} />
        {!collapsed && <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-[15px] font-bold" style={{ fontFamily: display, color: TEXT }}>{PROPERTY_PROFILE.name}</div>
          <div className="truncate text-xs" style={{ color: NEXURA_INK }}>Business day {day}</div>
        </div>}
        {!collapsed && <button aria-label="Collapse the sidebar" onClick={() => onCollapse(true)} className="flex h-8 w-8 flex-none items-center justify-center rounded-lg hover:bg-[#E8F3F2]" style={{ color: NEXURA_INK }}><CaretLeft size={14} weight="bold" /></button>}
      </div>

      <nav aria-label="Departments" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" style={{ scrollbarWidth: "none" }}>
        {collapsed && <button aria-label="Expand the sidebar" onClick={() => onCollapse(false)} className="mb-1 flex h-10 w-full items-center justify-center rounded-[10px] hover:bg-[#E8F3F2]" style={{ color: NEXURA_INK }}><CaretRight size={14} weight="bold" /></button>}
        <button onClick={onHome} title={collapsed ? "Suite home" : undefined} className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm" style={row(screen === "suite-home")}>
          <SquaresFour size={18} className="flex-none" />{!collapsed && "Suite home"}
        </button>
        <div className="mt-1 space-y-px">
          {departments.map(department => {
            const open = current?.id === department.id;
            return (
              <div key={department.id}>
                <button onClick={() => onOpenDepartment(department)} title={collapsed ? department.name : undefined} aria-current={open && screen === department.home ? "page" : undefined}
                  className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm hover:bg-[#F2F7F6]" style={row(open && screen === department.home)}>
                  <department.icon size={18} className="flex-none" style={{ color: open ? NEXURA_DEEP : NEXURA_INK }} />
                  {!collapsed && <span className="truncate" style={{ fontWeight: open ? 700 : 500, color: open ? NEXURA_DEEP : NEXURA_INK }}>{department.name}</span>}
                </button>
                {open && !collapsed && (
                  <div role="group" aria-label={`${department.name} screens`} className="mb-2 ml-[22px] mt-0.5 border-l-2" style={{ borderColor: LINE }}>
                    {department.screens.map(group => {
                      const items = group.items.filter(item => opens(item.screen));
                      if (!items.length) return null;
                      return (
                        <div key={group.label} className="pt-1.5">
                          {department.screens.length > 1 && <div className="px-3.5 pb-0.5 pt-1 text-xs font-medium" style={{ color: "#6B7F7C" }}>{group.label}</div>}
                          {items.map(item => {
                            const active = screen === item.screen;
                            return <button key={`${group.label}-${item.screen}`} onClick={() => onOpenScreen(item.screen, item.label)} aria-current={active ? "page" : undefined}
                              className="-ml-0.5 block w-full truncate rounded-r-lg border-l-2 px-3.5 py-[7px] text-left text-[13px]"
                              style={{ borderColor: active ? NEXURA_DEEP : "transparent", backgroundColor: active ? ACTIVE_BG : "transparent", color: active ? NEXURA_DEEP : NEXURA_INK, fontWeight: active ? 600 : 400 }}>{item.label}</button>;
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

      <div className="relative z-10 flex-shrink-0 border-t bg-white px-3 py-3" style={{ borderColor: LINE }}>
        {collapsed
          ? <button onClick={onLogout} title="Sign out" aria-label="Sign out" className="flex h-10 w-full items-center justify-center rounded-[10px] hover:bg-[#E8F3F2]" style={{ color: NEXURA_INK }}><SignOut size={16} /></button>
          : <>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundColor: NEXURA_DEEP }}>{initials}</span>
              <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-[13px] font-semibold" style={{ color: TEXT }}>{staffName}</span><span className="block truncate text-xs" style={{ color: NEXURA_INK }}>{roleLabels[role]}</span></span>
              <button onClick={onLogout} title="Sign out" aria-label="Sign out" className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[#E8F3F2]" style={{ color: NEXURA_INK }}><SignOut size={15} /></button>
            </div>
            <select aria-label="Switch role (demo)" value={role} onChange={event => onSwitchRole(event.target.value as Role)} className="mt-2 w-full cursor-pointer rounded-lg border px-2 py-1.5 text-xs outline-none" style={{ borderColor: LINE, color: NEXURA_INK }}>
              {(Object.keys(roleLabels) as Role[]).map(item => <option key={item} value={item}>Demo role: {roleLabels[item]}</option>)}
            </select>
          </>}
      </div>

      {/* The name. Decorative: the mark at the top carries "Nexura" for screen readers. */}
      {!collapsed && <div aria-hidden="true" className="relative h-[92px] flex-shrink-0 overflow-hidden">
        <p className="pointer-events-none absolute -left-2 m-0 select-none whitespace-nowrap font-extrabold leading-none"
          style={{ fontFamily: display, fontSize: 132, letterSpacing: "-0.06em", color: TEAL, bottom: "-0.24em" }}>{BRAND.name}</p>
      </div>}
    </aside>
  );
}
