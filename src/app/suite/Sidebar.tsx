// The suite's sidebar (design guide, PRD B2): a dark rail that anchors the light canvas. Every department the role
// may open is listed; the open one shows its sections, and only the section in use shows its screens (picked by Gideon,
// Figma page 11). The screen you are on is a gradient pill.
import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, LogOut } from "lucide-react";
import { EMPTY_HOTEL, PROPERTY_PROFILE, display, type Role, type Screen } from "../constants";
import { Logo, Mark } from "../brand/Brand";
import { BRAND_COLOR, INK, SURFACE, ON_DARK } from "../tokens";
import { businessDay } from "../mock/day";
import type { Department } from "./departments";

const LINE = ON_DARK.line;
const SOFT = INK.onDarkSoft;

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
  const [folded, setFolded] = useState(false);
  useEffect(() => setFolded(false), [screen]);
  const day = businessDay().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return (
    <aside className="relative z-20 flex h-full flex-shrink-0 flex-col overflow-hidden transition-[width] duration-200 motion-reduce:transition-none" style={{ width: collapsed ? 72 : 240, backgroundColor: SURFACE.sidebar, fontFamily: display }}>
      <div className="flex h-[68px] flex-shrink-0 items-center gap-2.5 px-[18px]">
        {collapsed ? <Mark size={32} /> : <span className="flex-1"><Logo size={28} onDark /></span>}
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
                <DepartmentRow department={department} open={open} home={open && screen === department.home} collapsed={collapsed} unfolded={open && !folded} onOpen={() => { setFolded(false); onOpenDepartment(department); }} onFold={() => setFolded(f => !f)} />
                {open && !collapsed && !folded && <DepartmentMenu key={department.id} department={department} screen={screen} opens={opens} onOpenScreen={onOpenScreen} />}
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

/** A department's row. The open one is a raised panel, and its arrow folds the menu under it. */
function DepartmentRow({ department, open, home, collapsed, unfolded, onOpen, onFold }: { department: Department; open: boolean; home: boolean; collapsed: boolean; unfolded: boolean; onOpen: () => void; onFold: () => void }) {
  const Icon = department.icon;
  if (!open || collapsed) return <button onClick={onOpen} title={collapsed ? department.name : undefined} aria-current={home ? "page" : undefined} className="flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm hover:bg-[var(--bg-sidebar-hover)]"
    style={home ? { backgroundImage: BRAND_COLOR.gradient, color: "white" } : { color: open ? "white" : SOFT, backgroundColor: open ? SURFACE.sidebarOpen : undefined }}>
    <Icon size={18} className="flex-none" />{!collapsed && <span className="truncate font-medium">{department.name}</span>}</button>;
  return <div className="mb-1.5 mt-1 flex h-[46px] items-center rounded-xl text-white" style={home ? { backgroundImage: BRAND_COLOR.gradient, boxShadow: BRAND_COLOR.shadow } : { backgroundColor: SURFACE.sidebarOpen }}>
    <button onClick={onOpen} aria-current={home ? "page" : undefined} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-xl pl-2 text-left text-[16px] font-extrabold">
      <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-[9px]" style={home ? { backgroundColor: ON_DARK.border } : { backgroundImage: BRAND_COLOR.gradient }}><Icon size={16} /></span>
      <span className="truncate">{department.name}</span></button>
    <button onClick={onFold} aria-expanded={unfolded} aria-label={`${department.name} menu`} className="flex h-full w-10 flex-none items-center justify-center rounded-xl"><Arrow open={unfolded} /></button>
  </div>;
}
const Arrow = ({ open }: { open: boolean }) => <ChevronDown size={16} aria-hidden="true" className="flex-none transition-transform duration-150 motion-reduce:transition-none" style={{ transform: open ? undefined : "rotate(-90deg)" }} />;

/** The open department's sections. One is open at a time: the one in use, until another header is tapped. */
function DepartmentMenu({ department, screen, opens, onOpenScreen }: { department: Department; screen: string; opens: (screen: string) => boolean; onOpenScreen: (screen: string, label: string) => void }) {
  const isOn = (s: string) => screen === s || (s === "setup" && !!department.inside?.includes(screen as Screen));
  const groups = department.screens.map(g => ({ label: g.label, items: g.items.filter(i => opens(i.screen)) })).filter(g => g.items.length);
  const inUse = (groups.find(g => g.items.some(i => isOn(i.screen))) ?? groups[0])?.label;
  const [shown, setShown] = useState<string | undefined>(inUse);
  useEffect(() => setShown(inUse), [inUse, screen]);
  const links = (items: (typeof groups)[number]["items"]) => <div className="mb-2 ml-3.5 mt-1 border-l-2 pl-2" style={{ borderColor: ON_DARK.border }}>{items.map(item => {
    const on = isOn(item.screen);
    return <button key={item.screen} onClick={() => onOpenScreen(item.screen, item.label)} aria-current={on ? "page" : undefined} className={`block w-full truncate rounded-lg px-3 py-[7px] text-left text-[13px] ${on ? "font-semibold" : "hover:bg-[var(--bg-sidebar-hover)]"}`}
      style={{ backgroundImage: on ? BRAND_COLOR.gradient : undefined, color: on ? "white" : SOFT, fontFamily: "Inter, sans-serif" }}>{item.label}</button>;
  })}</div>;
  return <div role="group" aria-label={`${department.name} screens`} className="mb-2">
    {department.screens.length < 2 ? groups.map(g => <div key={g.label}>{links(g.items)}</div>) : groups.map(g => {
      const open = shown === g.label;
      return <div key={g.label}>
        <button data-section={g.label} aria-expanded={open} onClick={() => setShown(open ? undefined : g.label)} className="mb-1 flex h-9 w-full items-center gap-2 rounded-[10px] px-3 text-left text-[14px] font-bold text-white hover:bg-[var(--bg-sidebar-hover)]" style={{ backgroundColor: open ? SURFACE.sidebarHover : SURFACE.sidebarSection }}>
          <span className="min-w-0 flex-1 truncate">{g.label}</span>
          {!open && <span aria-hidden="true" className="text-[12px] font-medium" style={{ color: SOFT, fontFamily: "Inter, sans-serif" }}>{g.items.length}</span>}
          <span style={{ color: SOFT }}><Arrow open={open} /></span></button>
        {open && links(g.items)}</div>;
    })}
  </div>;
}
