// Lean shell: sidebar, header, notification panel, Router, App root.
// All screen components live in Screens.tsx. All data/constants in constants.ts.
import { bookingsToFind } from "./mock/invoices";
import { accessVersion } from "./mock/roleAccess";
import { Approvers, Deadlines, HotelConfiguration, RoleAccess, WhoIsTold } from "./SettingsScreens";
import { CityLedger, FinanceFolios, NightAuditScreen, PaymentsToday, RefundsAndWriteOffs } from "./FinanceScreens";
import { DiningReservations, KitchenBoard, MenuSetup, PosTerminal, RoomChargesToday, RoomServiceOrders, TakingsToday } from "./RestaurantScreens";
import { seedDemoBills } from "./mock/restaurant";
import { seedDemoDining } from "./mock/dining";
import { seedDemoPayables } from "./mock/payables";
import { EMPTY_HOTEL } from "./constants";
import type { StoreName } from "./mock/stores";
import { Products, Suppliers, PurchaseOrdersScreen } from "./PurchasingScreens";
import { AskStoreHouseDialog, DepartmentStoreRequests, StoreRequests } from "./RequisitionScreens";
import { StaffAccounts } from "./StaffAccountsScreen";
import { AttendanceTimeline, StaffScreen } from "./HRScreens";
import { AnnouncementsScreen, InboxScreen } from "./CommsScreens";
import { DispatchColumns, FuelScreen, TripsScreen, VehiclesScreen } from "./FleetDispatchScreens";
import { SetupWizard } from "./SetupWizard";
import { isSetUp, startFresh } from "./mock/hotelSetup";
import { VehicleRequests } from "./VehicleRequestScreens";
import { canOpen } from "./mock/staff";
import { gateOnly, postOpens } from "./mock/posts";
import { checkGate } from "./mock/gate";
import { PageHead } from "./suite/kit";
import { GateApp } from "./suite/gate/GateApp";
import { GatePage } from "./suite/gate/GatePage";
import { SecurityPostsPage } from "./suite/gate/SecurityPostsPage";
import { VehicleLogPage } from "./suite/gate/VehicleLogPage";
import { canSeeDoorHistory } from "./mock/doors";
import { storesFor } from "./mock/stores";
import { NavContext, OpensContext, type NavFn } from "./suite/opens";
import { DepartmentLevels, levelDepartments } from "./TeamScreens";
import { teamScreen } from "./mock/teams";
import { TeamRoster } from "./suite/team/RosterScreen";
import { TeamHandoverScreen } from "./suite/team/HandoverScreen";
import { TeamSetup } from "./suite/team/SetupScreen";
import { Component, type ReactNode, useContext, useState, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { lazy, Suspense } from "react";
import { ChevronLeft, BedDouble, Bell, BriefcaseMedical, Car, ChevronDown, CircleX, Clock, LayoutGrid, Lock, LogOut, Menu, Package, Plus, Search, Shield, TriangleAlert, User, Users } from "lucide-react";

// ─── Shared data & types ─────────────────────────────────────────────────────
import {
  type Role, type Screen, type Toast, uid, sans, display, PRIMARY, ERROR, BORDER, TEXT, MUTED, SUBTLE, BG, DEMO_STATE, BLUE_INK
} from "./constants";
import { LoginScreen, ForceChangePasswordScreen, LockScreen, ChooseHotelScreen } from "./AuthScreens";
import type { LoginAccount } from "./mock/staffLogin";
import AdminConsole from "./PlatformAdminConsole";
import OrgPortal from "./OrgPortalScreens";
import { ReceiptsAndPapers } from "./suite/setup/ReceiptsAndPapers";
import { PaperHost } from "./suite/Paper";
import { FieldApp } from "./FieldApp";
import { GuestPortalClosed } from "./GuestPortalClosed";
import { GuestPortal } from "./GuestPortal";
import { stayForLink, tokenFromHash } from "./mock/guestLinks";
import { GuestRequests } from "./GuestRequestsScreen";
import { Sidebar } from "./suite/Sidebar";
import { BRAND_INK } from "./AuthFrame";
import { BRAND_COLOR, CARD_SHADOW, INK, MAIN_FILL, STATUS, SURFACE, TONE, SCRIM, SHADOW, ON_DARK, DANGER } from "./tokens";
import { changeMark, changesSince, liveCounts, mainActionFor, netState, urgentFor } from "./suite/live";
import { applyPrefs } from "./when";
import { NetPill, OfflineStrip, SaveProblemStrip, ServerDownStrip, UrgentBanner } from "./suite/NetStatus";
import FrontOfficeHome from "./suite/home/front-officeHome";
import SecurityHome from "./suite/security/SecurityHome";
import { SecurityLogPage } from "./suite/security/SecurityLogPage";
import { SecurityRoster } from "./suite/security/SecurityRoster";
import { checkPlaces } from "./mock/securityRoster";
import { checkGuardPapers, recordGuardShifts } from "./mock/guards";
import { GuardsPage } from "./suite/security/GuardsPage";
import { GuardCompanyPage } from "./suite/security/GuardCompanyPage";
import HousekeepingHome from "./suite/home/housekeepingHome";
import MaintenanceHome from "./suite/home/maintenanceHome";
import RestaurantPosHome from "./suite/home/restaurant-posHome";
import FinanceHome from "./suite/home/financeHome";
import InventoryHome from "./suite/home/inventoryHome";
import HrHome from "./suite/home/hrHome";
import { SuiteHome, DepartmentHome } from "./suite/SuiteHome";
import { escalate, resumeClock } from "./mock/maintenance";
import { backToSample, openSaved, startSaving } from "./saved";
import { startSigning } from "./mock/signing";
import { liftDueDnd } from "./mock/roomSignals";
import { settleEntries } from "./mock/roomEntry";
import { generateDue } from "./mock/ppm";
import { PowerStrip, seesPowerStrip } from "./PlantScreens";
import { setupOpens } from "./mock/setupHome";
import { canChangeSetup } from "./mock/settingsLog";
import { SetupHome } from "./suite/setup/SetupHome";
import { AskIT } from "./suite/setup/AskIT";
import { Safety, IncidentDialog } from "./SafetyScreens";
import { Stores } from "./StoreScreens";
import { GuestKeys, KeyLog, DoorPasscodes, LocksAndDoors, DoorHistory, StaffKeys } from "./AccessScreens";
import { checkStaffKeys } from "./mock/staffKeys";
import { reportIncident } from "./mock/safety";
import { subscribe, getVersion, setCurrentUser, noticesFor, isRead, markRead, type Notice, type Level } from "./mock/notify";
import { recordError } from "./mock/errors";
import { inboxFor, inboxUnread, markAllInboxRead, markItemRead, type InboxItem } from "./mock/inbox";
import { subscribeMessages, messagesVersion } from "./mock/messages";
import { pendingArrival } from "./mock/quickCheckIn";
import { CheckInDrawer } from "./suite/CheckInDrawer";
import {
  DEPARTMENTS, departmentsForRole, holdsScreen, roleReaches,
  type Department, type DepartmentId,
} from "./suite/departments";
import { accountOf } from "./mock/accounts";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "./components/ui/command";
const CommunicationsHome = lazy(() => import("./suite/home/communicationsHome"));
const FleetHome = lazy(() => import("./suite/home/fleetHome"));

type AuthState = "login" | "field-app" | "choose-hotel" | "guest-access" | "hms" | "admin-console" | "org-portal" | "force-change-password";

// ─── Screen components & primitives ──────────────────────────────────────────
import {
  // Primitives used in the shell
  EmptyState, ScreenLoading, ScreenError, ToastC,
  // All screen components
  DashboardMgmt,
  ReservationGrid, NewReservation, ReservationSearch, ReservationDetail,
  GroupBookings, Waitlist, RateManagement, CancellationRefund,
  RoomTypeManagement, RateCalendar, AvailabilityBoard,
  CheckInWizard, CheckOut, InHouseGuests, GuestProfiles,
  ArrivalsScreen, DeparturesScreen, FolioScreen, WalkInReg, RoomAssignmentBoard,
  HKBoard, HKMyTasks, InspectionLog, LinenSupplies, HousekeepingSchedule,
  LostFound, DNDLog,
  WorkOrders, WorkOrderDetail, MaintenanceRoster, MaintenanceHandover, Permits, MaintenanceSetup, AssetRegister, PlannedWork, VendorContacts,
  InvoiceReceipts, AccountsPayable, RevenueReports, TaxConfiguration, AccountingExport, CreditNotes,
  ComplaintManagement, ComplaintDashboard,
  ShiftScheduler, PayrollSummary, LeaveManagement,
  BranchOverview, BranchComparison, CentralSyncStatus, PrintSettings,
  ReportsHome, DailyReport, OccupancyReports, DepartmentReports, GuestAnalytics, InventoryReports, StaffReports,
  ITHome, ITLocks, SchemaUpdateStatus, DeviceManagement, BackupRestore, AuditLog, ErrorLog,
  DoorLockSettings, MyPreferences, SyncSettings,
  VehicleRequestForm, DriverRoster, FleetCosting, DriverAccessLog,
  PowerDiesel
} from "./Screens";
import { FaultReports } from "./FaultScreens";

// ─── Placeholder for unbuilt screens ─────────────────────────────────────────
function PlaceholderScreen({ title, desc, icon: Icon }: { title: string; desc: string; icon: React.ElementType }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-6"><div><h1 className="text-xl font-bold" style={{ color: TEXT }}>{title}</h1></div></div>
      <div className="bg-white rounded-xl border" style={{ borderColor: BORDER }}>
        <EmptyState icon={Icon} message={desc} cta={`Open ${title}`} />
      </div>
    </div>
  );
}

// ─── Nav type ─────────────────────────────────────────────────────────────────
// Screens pass plain strings; the shell narrows them when it navigates.

// ─── Router ───────────────────────────────────────────────────────────────────
function Router({ screen, add, role, nav, staffName, navParam, department }: { screen: Screen; add: (t: Omit<Toast, "id">) => void; role: Role; nav: NavFn; staffName: string; navParam: string; department?: DepartmentId }) {
  if (screen === "internal-chat") screen = "inbox"; // the old chat route opens the inbox, under the same checks
  // A department's manager or HR can close screens for a person (Department Team).
  if (!canOpen(staffName, role, screen)) return <NoAccess what="This screen" who="people your department's manager has given it to" />;
  if (!roleReaches(role, screen)) return <NoAccess what="This screen" who="the departments that use it" />;
  if (!postOpens(staffName, role, screen)) return <NoAccess what="This screen" who="the Security posts that need it" />;
  if (!setupOpens(staffName, role, screen)) return <NoAccess what="This setup page" who="IT, hotel managers and the department's own manager" />;
  if ((screen as string) === "dept-front-office") return <FrontOfficeHome nav={nav} role={role} staffName={staffName} add={add} />;
  if ((screen as string) === "dept-access-security") return <SecurityHome nav={nav} add={add} staffName={staffName} role={role} />;
  if ((screen as string) === "dept-housekeeping") return <HousekeepingHome nav={nav} />;
  if ((screen as string) === "dept-maintenance") return <MaintenanceHome nav={nav} role={role} staffName={staffName} />;
  if ((screen as string) === "dept-restaurant-pos") return <RestaurantPosHome nav={nav} />;
  if ((screen as string) === "dept-finance") return <FinanceHome nav={nav} />;
  if ((screen as string) === "dept-inventory") return <InventoryHome nav={nav} add={add} staffName={staffName} role={role} />;
  if ((screen as string) === "dept-hr") return <HrHome nav={nav} />;
  if ((screen as string) === "dept-communications") return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><CommunicationsHome nav={nav} staffName={staffName} role={role} /></Suspense>;
  if ((screen as string) === "dept-reports") return <ReportsHome add={add} nav={nav} />;
  if (screen === "setup") return <SetupHome add={add} nav={nav as (s: Screen, l: string, p?: string) => void} staffName={staffName} role={role} />;
  if ((screen as string) === "dept-it-system") return <ITHome add={add} nav={nav as (s: Screen, l: string, p?: string) => void} staffName={staffName} role={role} />;
  if ((screen as string) === "dept-fleet") return <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white" />}><FleetHome nav={nav} add={add} staffName={staffName} role={role} /></Suspense>;
  if (screen === "dashboard-mgmt") return <DashboardMgmt add={add} nav={nav} />;
  // Reservations
  if (screen === "reservation-grid") return <ReservationGrid add={add} nav={nav} staffName={staffName} />;
  if (screen === "new-reservation") return <NewReservation add={add} nav={nav} initialGuestName={navParam} staffName={staffName} />;
  if (screen === "reservation-search") return <ReservationSearch add={add} nav={nav} />;
  if (screen === "reservation-detail") return <ReservationDetail add={add} nav={nav} resId={navParam} />;
  if (screen === "group-bookings") return <GroupBookings add={add} />;
  if (screen === "waitlist") return <Waitlist add={add} nav={nav} staffName={staffName} />;
  if (screen === "rate-management") return <RateManagement add={add} />;
  if (screen === "cancellation") return <CancellationRefund add={add} staffName={staffName} initialId={navParam} />;
  if (screen === "room-types") return <RoomTypeManagement add={add} />;
  if (screen === "rate-calendar") return <RateCalendar add={add} />;
  if (screen === "availability-board") return <AvailabilityBoard add={add} nav={nav} />;
  // Front Desk
  if (screen === "check-in") return <CheckInWizard add={add} initialReservationId={navParam} staffName={staffName} />;
  if (screen === "check-out") return <CheckOut add={add} initialReservationId={navParam} staffName={staffName} role={role} />;
  if (screen === "in-house-guests") return <InHouseGuests add={add} nav={nav} staffName={staffName} />;
  if (screen === "guest-profiles") return <GuestProfiles add={add} nav={nav} staffName={staffName} initialId={navParam} />;
  if (screen === "folio") return <FolioScreen add={add} nav={nav} stayId={navParam} staffName={staffName} />;
  if (screen === "finance-folio") return <FinanceFolios add={add} staffName={staffName} role={role} />;
  if (screen === "arrivals") return <ArrivalsScreen add={add} nav={nav} staffName={staffName} />;
  if (screen === "departures") return <DeparturesScreen add={add} nav={nav} staffName={staffName} />;
  if (screen === "room-assignment") return <RoomAssignmentBoard key={navParam} add={add} nav={nav} initialId={navParam} staffName={staffName} />;
  if (screen === "walk-in") return <WalkInReg add={add} nav={nav} staffName={staffName} />;
  if (screen === "key-card") return <GuestKeys add={add} staffName={staffName} />;
  if (screen === "staff-keys") return <StaffKeys add={add} role={role} staffName={staffName} />;
  if (screen === "gate") return <><PageHead title="Gate" sub="Cars in, cars out, and the front desk's questions." /><GatePage add={add} staffName={staffName} role={role} /></>;
  if (screen === "security-log") return <SecurityLogPage add={add} staffName={staffName} role={role} />;
  if (screen === "sec-roster") return <SecurityRoster add={add} staffName={staffName} role={role} />;
  if (screen === "vehicle-log") return <VehicleLogPage add={add} staffName={staffName} role={role} />;
  if (screen === "security-company") return <GuardCompanyPage add={add} role={role} staffName={staffName} />;
  if (screen === "sec-guards") return <GuardsPage add={add} role={role} staffName={staffName} nav={nav} />;
  if (screen === "security-posts") return <SecurityPostsPage add={add} role={role} staffName={staffName} />;
  if (screen === "room-access") return <LocksAndDoors add={add} role={role} staffName={staffName} />;
  if (screen === "door-history") return canSeeDoorHistory(role) ? <DoorHistory /> : <NoAccess what="Door History" who="Security and managers" />;
  if (screen === "key-card-log") return <KeyLog />;
  if (screen === "vehicle-requests") return <VehicleRequests add={add} nav={nav} role={role} staffName={staffName} />;
  if (screen === "department-levels") return <DepartmentLevels add={add} role={role} staffName={staffName} />;
  if (screen === "pin-management") return <DoorPasscodes add={add} staffName={staffName} />;
  // Housekeeping
  if (screen === "hk-board") return <HKBoard add={add} nav={nav} staffName={staffName} />;
  if (screen === "hk-tasks") return <HKMyTasks add={add} staffName={staffName} />;
  if (screen === "hk-inspection") return <InspectionLog add={add} staffName={staffName} navParam={navParam} />;
  if (screen === "linen-supplies") return <LinenSupplies add={add} />;
  if (screen === "hk-schedule") return <HousekeepingSchedule add={add} />;
  if (screen === "lost-found") return <LostFound add={add} staffName={staffName} />;
  if (screen === "dnd-log") return <DNDLog add={add} staffName={staffName} role={role} />;
  // Maintenance
  if (screen === "fault-reports") return <FaultReports add={add} nav={nav} role={role} staffName={staffName} dept={DEPT_OF[role] ?? "Management"} inMaintenance={department === "maintenance"} />;
  if (screen === "work-orders") return <WorkOrders add={add} nav={nav} staffName={staffName} />;
  if (screen === "mx-setup") return <MaintenanceSetup add={add} staffName={staffName} role={role} />;
  if (screen === "store-requests") return <StoreRequests add={add} staffName={staffName} role={role} />;
  if (screen === "my-store-requests") return <DepartmentStoreRequests add={add} staffName={staffName} role={role} />;
  if (screen === "mx-stores" || screen === "inv-stores") return <Stores key={`${screen}-${navParam}`} add={add} staffName={staffName} role={role} stores={screen === "inv-stores" ? storesFor(staffName, role) : ["Maintenance store"]} initial={navParam as StoreName} />;
  if (screen === "mx-safety") return <Safety add={add} staffName={staffName} role={role} />;
  if (screen === "mx-permits") return <Permits add={add} nav={nav} staffName={staffName} />;
  if (screen === "mx-handover") return <MaintenanceHandover add={add} nav={nav} staffName={staffName} />;
  if (screen === "mx-roster") return <MaintenanceRoster add={add} staffName={staffName} />;
  const team = teamScreen(screen);
  if (team?.kind === "roster") return <TeamRoster key={screen} dept={team.team.id} add={add} staffName={staffName} role={role} />;
  if (team?.kind === "handover") return <TeamHandoverScreen key={screen} dept={team.team.id} add={add} staffName={staffName} role={role} />;
  if (team?.kind === "setup") return <TeamSetup key={`${screen}-${navParam}`} dept={team.team.id} add={add} staffName={staffName} role={role} find={navParam} />;
  if (screen === "work-order-detail") return <WorkOrderDetail key={navParam} add={add} nav={nav} id={navParam} staffName={staffName} />;
  if (screen === "asset-register") return <AssetRegister add={add} nav={nav} staffName={staffName} />;
  if (screen === "preventive-schedule") return <PlannedWork add={add} nav={nav} />;
  if (screen === "vendor-contacts") return <VendorContacts add={add} nav={nav} staffName={staffName} />;
  // Restaurant
  if (screen === "pos-terminal") return <PosTerminal key={navParam} add={add} staffName={staffName} role={role} initialTable={navParam || undefined} />;
  if (screen === "kitchen-display") return <KitchenBoard add={add} staffName={staffName} />;
  if (screen === "menu-management") return <MenuSetup add={add} staffName={staffName} role={role} />;
  if (screen === "dining-reservations") return <DiningReservations add={add} staffName={staffName} nav={nav} />;
  if (screen === "room-service") return <RoomServiceOrders nav={nav} />;
  if (screen === "room-charges") return <RoomChargesToday />;
  if (screen === "cash-drawer") return <TakingsToday />;
  // Communications
  if (screen === "inbox") return <InboxScreen add={add} staffName={staffName} role={role} nav={nav as (s: string, l: string, p?: string) => void} param={navParam} />;
  if (screen === "guest-requests") return <GuestRequests add={add} staffName={staffName} role={role} />;
  if (screen === "announcements") return <AnnouncementsScreen add={add} staffName={staffName} role={role} />;
  if (screen === "complaint-management") return <ComplaintManagement add={add} />;
  if (screen === "complaint-dashboard") return <ComplaintDashboard />;
  // Finance — Batch 11
  if (screen === "night-audit") return <NightAuditScreen add={add} nav={nav} staffName={staffName} role={role} />;
  if (screen === "city-ledger") return <CityLedger add={add} staffName={staffName} role={role} />;
  if (screen === "tax-config") return <TaxConfiguration add={add} role={role} staffName={staffName} />;
  if (screen === "refund-processing") return <RefundsAndWriteOffs add={add} staffName={staffName} role={role} />;
  // Finance
  if (screen === "invoices") return <InvoiceReceipts />;
  if (screen === "accounts-payable") return <AccountsPayable add={add} staffName={staffName} role={role} />;
  if (screen === "daily-summary") return <PaymentsToday />;
  if (screen === "rp-revenue" || screen === "revenue-reports") return <RevenueReports add={add} />;
  if (screen === "rp-daily") return <DailyReport add={add} />;
  if (screen === "accounting-export") return <AccountingExport add={add} staffName={staffName} role={role} />;
  if (screen === "credit-notes") return <CreditNotes />;
  // Inventory
  if (screen === "products") return <Products />;
  if (screen === "suppliers") return <Suppliers add={add} staffName={staffName} role={role} />;
  if (screen === "purchase-orders") return <PurchaseOrdersScreen add={add} staffName={staffName} role={role} />;
  // HR
  if (screen === "staff-directory") return <StaffScreen add={add} staffName={staffName} role={role} />;
  if (screen === "attendance") return <AttendanceTimeline add={add} staffName={staffName} role={role} />;
  if (screen === "leave-management") return <LeaveManagement add={add} staffName={staffName} />;
  if (screen === "shift-scheduler") return <ShiftScheduler add={add} />;
  if (screen === "payroll") return <PayrollSummary add={add} />;
  // Multi-Branch
  if (screen === "branch-overview") return <BranchOverview add={add} nav={nav} />;
  if (screen === "branch-comparison") return <BranchComparison add={add} />;
  if (screen === "sync-status") return <CentralSyncStatus add={add} />;
  // Reports
  if (screen === "rp-occupancy") return <OccupancyReports add={add} />;
  if (screen === "rp-department") return <DepartmentReports add={add} nav={nav} role={role} />;
  if (screen === "rp-guest") return <GuestAnalytics add={add} />;
  if (screen === "rp-inventory") return <InventoryReports add={add} />;
  if (screen === "rp-staff") return <StaffReports add={add} role={role} />;
  // IT Admin
  // IT & System (PRD E7). System Health is now part of Server and backups.
  const it = { add, staffName, role, nav: nav as (s: Screen, l: string, p?: string) => void, param: navParam };
  if (screen === "user-management") return <StaffAccounts add={add} staffName={staffName} role={role} />;
  if (screen === "schema-update") return <SchemaUpdateStatus add={add} />;
  if (screen === "it-locks") return <ITLocks {...it} />;
  if (screen === "settings-roles") return <RoleAccess {...it} />;
  if (screen === "settings-told") return <WhoIsTold {...it} />;
  if (screen === "settings-deadlines") return <Deadlines {...it} />;
  if (screen === "settings-approvers") return <Approvers {...it} />;
  if (screen === "device-management") return <DeviceManagement {...it} />;
  if (screen === "backup-restore" || screen === "system-health") return <BackupRestore {...it} />;
  if (screen === "audit-log") return <AuditLog {...it} />;
  if (screen === "error-log") return <ErrorLog {...it} />;
  // Settings
  if (screen === "hotel-config") return <HotelConfiguration {...it} />;
  if (screen === "door-lock-settings") return <DoorLockSettings add={add} role={role} staffName={staffName} />;
  if (screen === "my-preferences") return <MyPreferences add={add} staffName={staffName} />;
  if (screen === "settings-sync") return <SyncSettings add={add} staffName={staffName} role={role} />;
  if (screen === "print-settings") return <PrintSettings add={add} staffName={staffName} role={role} />;
  if (screen === "print-templates") return <ReceiptsAndPapers add={add} staffName={staffName} role={role} />;
  // Fleet
  if (screen === "dispatch-board") return <DispatchColumns add={add} staffName={staffName} role={role} />;
  if (screen === "fleet-trips") return <TripsScreen add={add} staffName={staffName} role={role} />;
  if (screen === "new-trip") return <VehicleRequestForm add={add} nav={nav} role={role} staffName={staffName} />;
  if (screen === "driver-roster") return <DriverRoster add={add} />;
  if (screen === "driver-access-log") return <DriverAccessLog add={add} driverName={role === "DRV" ? staffName : undefined} role={role} />;
  if (screen === "fleet-costing") return <FleetCosting add={add} />;
  // Fleet Assets & Fuel
  if (screen === "vehicle-register") return <VehiclesScreen add={add} staffName={staffName} role={role} />;
  if (screen === "fuel-log") return <FuelScreen add={add} staffName={staffName} role={role} />;
  if (screen === "generator-diesel") return <PowerDiesel add={add} staffName={staffName} />;

  return <PlaceholderScreen title="Screen" desc="This screen is coming soon." icon={LayoutGrid} />;
}

// ─── App Root ─────────────────────────────────────────────────────────────────
const IDLE_LOCK_MS = 15 * 60 * 1000;

// A bug in one screen must not blank the whole suite: keep the shell and offer a way out.
class ScreenErrorBoundary extends Component<{ children: ReactNode; onHome: () => void; screen: string; who: string }, { failed: boolean; startOver?: boolean }> {
  state = { failed: false, startOver: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("Screen failed to render", error); recordError(this.props.screen, error instanceof Error ? error.message : String(error), this.props.who); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-16 max-w-md rounded-2xl border bg-white p-8 text-center" style={{ borderColor: BORDER }}>
        <h1 className="text-lg font-bold" style={{ color: TEXT }}>This screen could not open</h1>
        <p className="mt-2 text-sm" style={{ color: MUTED }}>Nothing was lost. Go back to Suite Home and try again. If it keeps happening, tell your IT administrator which screen it was.</p>
        <button onClick={this.props.onHome} className="mt-5 h-11 rounded-[10px] px-5 text-sm font-semibold text-white" style={{ backgroundColor: PRIMARY }}>Back to Suite home</button>
        {/* Records saved by an older version can be what breaks a screen, so there is a way out. */}
        {this.state.startOver
          ? <p className="mt-4 text-sm" style={{ color: MUTED }}>This deletes every record saved in this browser. <button onClick={backToSample} className="font-semibold underline" style={{ color: DANGER.hover }}>Delete and open the sample hotel</button></p>
          : <button onClick={() => this.setState({ startOver: true })} className="mt-4 block w-full text-sm font-semibold underline" style={{ color: MUTED }}>It keeps happening: start over</button>}
      </div>
    );
  }
}

// ─── App Root — manages auth layer routing ────────────────────────────────────
// Demo: a couple of tables with bills going (not on a new hotel).
// A hotel saved in this browser is put back instead, just as it was left.
const savedAt = openSaved();
if (savedAt !== null) resumeClock(savedAt);
else if (!EMPTY_HOTEL) { seedDemoBills(); seedDemoDining(); seedDemoPayables(); }

// A new hotel server shows first-run setup. #fresh starts a new hotel so setup can be tried; #sample goes back to the sample hotel.
if (window.location.hash === "#fresh") startFresh();
if (["#fresh", "#sample"].includes(window.location.hash)) window.history.replaceState(null, "", window.location.pathname);
if (!DEMO_STATE) startSaving(EMPTY_HOTEL);

export default function App() {
  return <><SaveProblemStrip /><AppRoutes /></>;
}

/** A guest's private link (#guest/<token>) opens their own stay; any other guest address shows the closed page. */
function GuestAccess() {
  const [token] = useState(() => tokenFromHash(window.location.hash));
  const [stay, setStay] = useState(() => stayForLink(token));
  return stay ? <GuestPortal stay={stay} token={token} onEnded={() => setStay(null)} /> : <GuestPortalClosed ended={!!token} />;
}

function AppRoutes() {
  const [authState, setAuthState] = useState<AuthState>(/^#(guest|portal)/.test(window.location.hash) ? "guest-access" : "login");
  const [loggedRole, setLoggedRole] = useState<Role>("MGT");
  const [staffName, setStaffName]   = useState("Adaeze Okonkwo");
  const [account, setAccount] = useState<LoginAccount | null>(null);
  const [locked, setLocked] = useState(false);
  const [setUpDone, setSetUpDone] = useState(isSetUp);
  // Owners and platform admins sign in at #/owner or #/platform; everyone else uses the hotel terminal login.
  const isCloudHash = () => /^#\/(owner|platform)/.test(window.location.hash);
  const [cloudLogin, setCloudLogin] = useState(isCloudHash);
  useEffect(() => {
    const onHash = () => setCloudLogin(isCloudHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const handleLogin = (next: LoginAccount, mustChange = false) => {
    setAccount(next);
    setLoggedRole(next.role as Role);
    setStaffName(next.name);
    if (next.role === "ORG") { setAuthState(next.branches > 1 ? "choose-hotel" : "org-portal"); return; }
    if (next.destination !== "hms") { setAuthState(next.destination); return; }
    if (mustChange) { setAuthState("force-change-password"); return; }
    setAuthState("hms");
  };

  const handleLogout = () => { setLocked(false); setAccount(null); setAuthState("login"); };

  // Shared terminals: lock the suite after 15 minutes without a key press or pointer move.
  const signedIn = authState === "hms" || authState === "admin-console" || authState === "org-portal";
  useEffect(() => {
    if (!signedIn || locked) return;
    let timer = window.setTimeout(() => setLocked(true), IDLE_LOCK_MS);
    const reset = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setLocked(true), IDLE_LOCK_MS); };
    const events = ["pointerdown", "pointermove", "keydown", "wheel"] as const;
    events.forEach(name => window.addEventListener(name, reset, { passive: true }));
    return () => { window.clearTimeout(timer); events.forEach(name => window.removeEventListener(name, reset)); };
  }, [signedIn, locked]);
  const lock = locked && account ? <LockScreen account={account} onUnlock={() => setLocked(false)} onSignOut={handleLogout} /> : null;

  if (!setUpDone) return <SetupWizard onDone={() => { setSetUpDone(true); setAuthState("login"); }} />;
  if (authState === "login") return <LoginScreen key={cloudLogin ? "cloud" : "staff"} kind={cloudLogin ? "cloud" : "staff"} onLogin={handleLogin} />;
  if (authState === "field-app") return <FieldApp onExit={() => setAuthState("login")} />;
  // shortcut: the mock owner portal has no per-hotel view yet, so the chosen hotel is not passed on; wire it when the portal reads real data.
  if (authState === "choose-hotel" && account) return <ChooseHotelScreen account={account} onContinue={() => setAuthState("org-portal")} onSignOut={handleLogout} />;
  if (authState === "guest-access") return <GuestAccess />;
  if (authState === "admin-console") return <>{lock}<AdminConsole onLogout={handleLogout} /></>;
  if (authState === "org-portal") return <>{lock}<OrgPortal onLogout={handleLogout} /></>;
  if (authState === "force-change-password") return <ForceChangePasswordScreen username={account?.username ?? ""} temporaryPassword={account?.password ?? ""} onComplete={password => { setAccount(current => current && { ...current, password }); setAuthState("hms"); }} />;

  if (gateOnly(staffName, loggedRole)) return <>{lock}<GateApp staffName={staffName} onLogout={handleLogout} /></>;
  return <>{lock}<HMSApp initialRole={loggedRole} staffName={staffName} onLogout={handleLogout} onOpenPortal={portal => setAuthState(portal)} /></>;
}

// ─── HMS App Shell ────────────────────────────────────────────────────────────
// ─── Session Expired Modal (HMS_Auth Part 7.1) ────────────────────────────────
function SessionExpiredModal({ offline, onStay, onSignOut }: { offline: boolean; onStay: () => void; onSignOut: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-50 backdrop-blur-sm" style={{ backgroundColor: SCRIM.dialog }} />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" style={{ border: `1px solid ${SURFACE.line}` }}>
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 mx-auto" style={{ backgroundColor: TONE.warning.bg }}>
          <Clock size={22} style={{ color: TONE.warning.ink }} />
        </div>
        <h3 className="text-base font-bold text-center mb-1" style={{ color: TEXT, fontFamily: "'Inter', system-ui, sans-serif" }}>
          {offline ? "Session Extended (Offline)" : "Session About to Expire"}
        </h3>
        <p className="text-sm text-center mb-5 leading-relaxed" style={{ color: INK.secondary }}>
          {offline
            ? "Your session token expired while offline. An 8-hour grace period extension has been issued automatically (HMS_Auth §7.1). Please re-authenticate when connectivity returns."
            : "Your 12-hour session will expire in 5 minutes. Stay signed in or you'll be redirected to the login screen."}
        </p>
        <div className="flex gap-3">
          <button onClick={onSignOut} className="flex-1 py-2.5 rounded-xl text-sm font-semibold border transition-colors hover:bg-[var(--bg-surface-subtle)]" style={{ color: INK.secondary, borderColor: SURFACE.line }}>
            Sign Out
          </button>
          <button onClick={onStay} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:shadow-md" style={{ backgroundColor: PRIMARY }}>
            {offline ? "Continue Offline" : "Stay Signed In"}
          </button>
        </div>
      </div>
    </>
  );
}

// ─── Permissions Changed Dialog (HMS_Auth Part 6.3) ───────────────────────────
function PermissionsChangedDialog({ onReLogin }: { onReLogin: () => void }) {
  return (
    <>
      <div className="fixed inset-0 z-50 backdrop-blur-sm" style={{ backgroundColor: SCRIM.dialog }} />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6" style={{ border: `1px solid ${SURFACE.line}` }}>
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 mx-auto" style={{ backgroundColor: STATUS.group.pill }}>
          <Shield size={22} style={{ color: PRIMARY }} />
        </div>
        <h3 className="text-base font-bold text-center mb-1" style={{ color: TEXT, fontFamily: "'Inter', system-ui, sans-serif" }}>
          Account Permissions Updated
        </h3>
        <p className="text-sm text-center mb-2 leading-relaxed" style={{ color: INK.secondary }}>
          Your role permissions were changed by a manager while you were logged in. Your current session has been invalidated (HMS_Auth §6.3).
        </p>
        <p className="text-xs text-center mb-5" style={{ color: INK.caption }}>Please sign in again to receive your updated permissions.</p>
        <button onClick={onReLogin} className="w-full py-2.5 rounded-xl text-sm font-semibold text-white" style={{ backgroundColor: PRIMARY }}>
          Sign In Again
        </button>
      </div>
    </>
  );
}

// ─── Department suite shell ───────────────────────────────────────────────────
type SuiteScreen = Screen | "suite-home" | Department["home"];
type SuitePortal = "field-app";

// Which department a person reports from, shown on their fault reports.
const DEPT_OF: Partial<Record<Role, string>> = { HK: "Housekeeping", FD: "Front Office", RSV: "Front Office", MX: "Maintenance", RT: "Restaurant", MGT: "Management", SEC: "Security", STH: "Store house" };

const LEVEL_STYLE: Record<Level, { edge: string; bg: string; ink: string }> = {
  Urgent: { edge: DANGER.solid, bg: TONE.danger.bg, ink: TONE.danger.ink },
  High:   { edge: STATUS.dirty.ink, bg: STATUS.dirty.pill, ink: STATUS.dirty.ink },
  Normal: { edge: TONE.info.ink, bg: TONE.info.bg, ink: TONE.info.ink },
  Low:    { edge: SURFACE.lineStrong, bg: TONE.neutral.bg, ink: INK.secondary },
};
const ago = (at: number) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
// A short two-tone sound for urgent notices; browsers allow it once the user has clicked in the page.
let audio: AudioContext | null = null;
const beep = () => { try { const c = (audio ??= new AudioContext()); [880, 660].forEach((f, i) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(c.destination); o.start(c.currentTime + i * 0.18); o.stop(c.currentTime + i * 0.18 + 0.15); }); } catch { /* no sound available */ } };

function HMSApp({ initialRole, staffName, onLogout, onOpenPortal }: {
  initialRole: Role;
  staffName: string;
  onLogout: () => void;
  onOpenPortal: (portal: SuitePortal) => void;
}) {
  const initialDepartments = departmentsForRole(initialRole);
  // On a phone the sidebar starts as icons only, so the screen keeps its width.
  const [collapsed, setCollapsed] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  // A window that shrinks to phone width folds the sidebar away, so the page keeps its width. Widening leaves it as the person set it.
  useEffect(() => {
    let wasNarrow = window.innerWidth < 768;
    const onResize = () => { const narrow = window.innerWidth < 768; setNarrow(narrow); if (narrow && !wasNarrow) setCollapsed(true); wasNarrow = narrow; };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  // The front desk talks to its tablet or signature pad for as long as someone is signed in.
  useEffect(startSigning, []);
  const [screen, setScreen] = useState<SuiteScreen>("suite-home");
  const [activeLabel, setActiveLabel] = useState("Suite Home");
  const [navParam, setNavParam] = useState("");
  const [role, setRole] = useState<Role>(initialRole);
  // One answer to "can this person open that screen?" for the menu, search, homes and links.
  const opens = (s: string) => roleReaches(role, s) && canOpen(staffName, role, s) && postOpens(staffName, role, s) && setupOpens(staffName, role, s) && (s !== "door-history" || canSeeDoorHistory(role));
  const [currentDepartmentId, setCurrentDepartmentId] = useState<DepartmentId>(initialDepartments[0]?.id ?? "front-office");
  const [pinned, setPinned] = useState<DepartmentId[]>(initialDepartments.slice(0, 2).map(department => department.id));
  const [commandOpen, setCommandOpen] = useState(false);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notifFilter, setNotifFilter] = useState("All");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [offline, setOffline] = useState(DEMO_STATE === "offline");
  // Where the activity log stood when the internet dropped, and how many changes are still copying to the cloud after it returns.
  const offlineMark = useRef(changeMark());
  const [syncing, setSyncing] = useState(0);
  const goOffline = () => { offlineMark.current = changeMark(); setOffline(true); add({ type: "warning", title: "Simulating offline mode" }); };
  const goOnline = () => {
    const queued = changesSince(offlineMark.current);
    setOffline(false); setSyncing(queued);
    add({ type: "success", title: queued ? `Back online, copying ${queued} ${queued === 1 ? "change" : "changes"} to the cloud` : "Back online" });
    if (queued) setTimeout(() => setSyncing(0), 2500);
  };
  // Loading and server-error states; driven by ?state= until the hotel server supplies real ones.
  const [loadState, setLoadState] = useState<"ready" | "loading" | "error">(DEMO_STATE === "loading" ? "loading" : DEMO_STATE === "error" ? "error" : "ready");
  const retry = () => { setLoadState("loading"); setTimeout(() => setLoadState("ready"), 600); };
  const [showSessionExpired, setShowSessionExpired] = useState(false);
  const [showPermsChanged, setShowPermsChanged] = useState(false);

  // Worked out again on every screen change, so a role access change in Settings reaches this person's menu at their next screen (PRD E8).
  const access = accessVersion();
  const allowedDepartments = useMemo(() => departmentsForRole(role), [role, screen, access]);
  // On Suite Home no department is open, so the sidebar lists departments.
  const currentDepartment = screen === "suite-home" ? undefined : allowedDepartments.find(department => department.id === currentDepartmentId) ?? allowedDepartments[0];
  const setupPage = DEPARTMENTS.some(d => d.inside?.includes(screen as Screen));
  const searchableScreens = useMemo(() => {
    const seen = new Set<string>();
    return allowedDepartments.flatMap(department => department.screens.flatMap(group => group.items.map(item => ({ ...item, department })))).filter(item => {
      if (seen.has(item.screen) || !opens(item.screen)) return false;
      seen.add(item.screen);
      return true;
    });
  }, [allowedDepartments, staffName, role]);

  useEffect(() => {
    const openCommand = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(previous => !previous);
      }
    };
    window.addEventListener("keydown", openCommand);
    return () => window.removeEventListener("keydown", openCommand);
  }, []);

  const add = useCallback((toast: Omit<Toast, "id">) => {
    const id = uid();
    setToasts(previous => [...previous, { ...toast, id }]);
    setTimeout(() => setToasts(previous => previous.filter(item => item.id !== id)), 4000);
  }, []);
  const dismiss = useCallback((id: string) => setToasts(previous => previous.filter(toast => toast.id !== id)), []);

  const nav = (nextScreen: SuiteScreen, label: string, param = "") => {
    // A screen can sit in several departments (Fault Reports): stay in the open one if it has it,
    // otherwise move to the first department this person may open that does.
    const department = currentDepartment && holdsScreen(currentDepartment, nextScreen) ? currentDepartment : allowedDepartments.find(d => holdsScreen(d, nextScreen));
    if (department) setCurrentDepartmentId(department.id);
    setScreen(nextScreen);
    setActiveLabel(label);
    setNavParam(param);
    setNotifOpen(false);
    setUserMenuOpen(false);
    setCommandOpen(false);
  };

  // A "Check in" button on any screen opens the slide-in check-in over that screen (design guide Screen 4).
  // The menu and search still open the full six-step Check-In screen. A person or role without Check-In access
  // goes on to the screen itself, which shows why it is closed.
  const [checkInFor, setCheckInFor] = useState<string | null>(null);
  const screenNav = (nextScreen: string, label: string, param = "") => {
    if (nextScreen === "check-in" && opens("check-in") && roleReaches(role, "check-in") && (!param || pendingArrival(param))) { setCheckInFor(param); return; }
    nav(nextScreen as SuiteScreen, label, param);
  };

  const openDepartment = (department: Department) => {
    setCurrentDepartmentId(department.id);
    nav(department.home, department.name);
  };

  const togglePin = (id: DepartmentId) => {
    setPinned(previous => previous.includes(id) ? previous.filter(item => item !== id) : previous.length < 6 ? [...previous, id] : previous);
  };

  const switchRole = (nextRole: Role) => {
    const nextDepartments = departmentsForRole(nextRole);
    setRole(nextRole);
    setCurrentDepartmentId(nextDepartments[0]?.id ?? "front-office");
    setScreen("suite-home");
    setActiveLabel("Suite Home");
    setPinned(previous => previous.filter(id => nextDepartments.some(department => department.id === id)));
  };

  const initials = staffName.split(" ").map(word => word[0]).join("").slice(0, 2).toUpperCase();
  // The bell: re-renders whenever any department calls notify(), newest and loudest first.
  useSyncExternalStore(subscribe, getVersion);
  useSyncExternalStore(subscribeMessages, messagesVersion);
  useEffect(() => setCurrentUser(staffName, role), [staffName, role]);
  useEffect(() => { applyPrefs(accountOf(staffName)?.username ?? ""); return () => applyPrefs(""); }, [staffName]);
  // Late jobs chase themselves: check every minute on the demo clock.
  // Planned jobs coming due are raised on the same check, as FacilityFlow's host sweep does.
  // Marked as left while signed in: the session ends at the next minute's check.
  useEffect(() => { const tick = () => { generateDue(); escalate(); checkStaffKeys(); checkGate(); checkPlaces(); recordGuardShifts(); checkGuardPapers(); liftDueDnd(); settleEntries(); if (accountOf(staffName)?.closed) onLogout(); }; tick(); const t = setInterval(tick, 60000); return () => clearInterval(t); }, []);
  const notices = noticesFor(staffName, role);
  // The bell counts the whole inbox: notices and chat messages (PRD E4).
  const unread = inboxUnread(staffName, role);
  const inbox = inboxFor(staffName, role);
  const urgentOpen = notices.filter(n => n.level === "Urgent" && !isRead(n, staffName));
  const filteredInbox = notifFilter === "Unread" ? inbox.filter(i => i.unread)
    : notifFilter === "Urgent and high" ? inbox.filter(i => i.kind === "notice" && (i.notice.level === "Urgent" || i.notice.level === "High"))
    : inbox;
  // A notice arriving while you work: High pops up, Urgent also sounds. Normal and Low wait on the bell.
  const lastSeen = useRef(Math.max(0, ...notices.map(n => n.id)));
  useEffect(() => {
    const fresh = notices.filter(n => n.id > lastSeen.current);
    if (!fresh.length) return;
    lastSeen.current = Math.max(...fresh.map(n => n.id));
    fresh.filter(n => n.level === "High").forEach(n => add({ type: "info", title: n.title, body: n.body }));
    if (fresh.some(n => n.level === "Urgent")) beep();
  });
  const openItem = (i: InboxItem) => { if (i.kind === "notice") return openNotice(i.notice); markItemRead(i, staffName); setNotifOpen(false); nav("inbox", "Inbox", `${i.thread.id}~${Date.now()}`); };
  const openNotice = (n: Notice) => { markRead(n.id, staffName); setNotifOpen(false); if (n.link) nav(n.link.screen as SuiteScreen, n.link.label, n.link.param ?? ""); };
  const roleLabels: Record<Role, string> = { MGT: "Manager", FLT: "Fleet Supervisor", FD: "Front Desk", HK: "Housekeeping", MX: "Maintenance", FIN: "Finance", RT: "Restaurant", RSV: "Reservations", IT: "IT Admin", DRV: "Driver", SEC: "Security", STH: "Store House", HR: "HR" };
  const mainAction = mainActionFor(role, opens);

  return (
    <div className="flex h-screen overflow-hidden" style={{ fontFamily: sans, backgroundColor: BG, WebkitFontSmoothing: "antialiased" }}>
      {/* Narrow screens: the menu is hidden until the button in the top bar opens it. The open sidebar floats over the page (with a scrim) and closes once a screen is picked. */}
      {narrow && !collapsed && <div className="fixed inset-0 z-30 bg-[var(--scrim)]" aria-hidden="true" onClick={() => setCollapsed(true)} />}
      <div className={!narrow ? "contents" : collapsed ? "hidden" : "fixed inset-y-0 left-0 z-40"}>
      <Sidebar collapsed={collapsed} onCollapse={setCollapsed} screen={screen} departments={allowedDepartments} current={currentDepartment} opens={opens}
        onHome={() => { nav("suite-home", "Suite Home"); if (narrow) setCollapsed(true); }} onOpenDepartment={openDepartment}
        onOpenScreen={(nextScreen, label) => { nav(nextScreen as SuiteScreen, label); if (narrow) setCollapsed(true); }}
        staffName={staffName} initials={initials} role={role} roleLabels={roleLabels} onSwitchRole={switchRole} onLogout={onLogout} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex-shrink-0 bg-white" style={{ borderBottom: `1px solid ${SURFACE.line}` }}>
          <div className="flex h-[68px] items-center gap-3 px-4 lg:px-6">
            {narrow && <button type="button" aria-label="Expand the sidebar" onClick={() => setCollapsed(false)} className="-ml-1.5 flex h-10 w-10 flex-none items-center justify-center rounded-full" style={{ color: INK.primary }}><Menu size={20} /></button>}
            <button onClick={() => setCommandOpen(true)} title="Search (Ctrl K or /)" className="flex h-10 w-full max-w-[380px] min-w-0 items-center gap-2.5 rounded-full border px-4 text-left text-[13px]" style={{ borderColor: SURFACE.line, backgroundColor: SURFACE.subtle, color: INK.caption }}><Search size={16} className="flex-none" /><span className="truncate">Search rooms, guests, screens</span><span className="ml-auto hidden rounded-md border bg-white px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap md:inline" style={{ borderColor: SURFACE.line, color: INK.caption }}>Ctrl K</span></button>
            <div className="ml-auto hidden items-center gap-2 lg:flex" aria-label="Today at the hotel">
              {liveCounts().map(c => <span key={c.label} className="whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-semibold" style={{ backgroundColor: c.bg, color: c.ink, borderColor: ON_DARK.glass, boxShadow: SHADOW.edge, fontVariantNumeric: "tabular-nums" }}>{c.value} {c.label}</span>)}
            </div>
            <div className="flex flex-shrink-0 items-center gap-2">
              <NetPill state={netState({ serverDown: loadState === "error", offline, syncing })} syncing={syncing} onToggle={() => offline ? goOnline() : goOffline()} />
              <button aria-label={unread ? `Inbox, ${unread} unread` : "Inbox"} onClick={() => { setNotifOpen(previous => !previous); setUserMenuOpen(false); }} className="relative flex h-10 w-10 items-center justify-center rounded-full border bg-white" style={{ borderColor: SURFACE.line }}><Bell size={17} style={{ color: TEXT }} />{unread > 0 && <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ backgroundColor: DANGER.solid, fontVariantNumeric: "tabular-nums" }}>{unread}</span>}</button>
              {mainAction && <button onClick={() => nav(mainAction.screen as SuiteScreen, mainAction.title)} title={mainAction.title} className="hidden h-10 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-4 text-[13px] font-semibold text-white sm:flex" style={{ backgroundImage: BRAND_COLOR.gradient, boxShadow: BRAND_COLOR.shadow, fontFamily: display }}><Plus size={14} />{mainAction.label}</button>}
              <div className="relative"><button onClick={() => { setUserMenuOpen(previous => !previous); setNotifOpen(false); }} aria-label="Your account" className="flex items-center gap-1.5 rounded-full p-0.5 pr-2 hover:bg-[var(--status-occupied)]"><div className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white" style={{ backgroundImage: BRAND_COLOR.gradient }}>{initials}</div><ChevronDown size={11} style={{ color: BRAND_INK }} /></button>{userMenuOpen && <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border bg-white shadow-xl" style={{ borderColor: BORDER }}><div className="border-b px-4 py-3" style={{ borderColor: BORDER }}><div className="text-xs font-semibold" style={{ color: TEXT }}>{staffName}</div><div className="mt-0.5 text-xs" style={{ color: MUTED }}>{roleLabels[role]}</div></div><button onClick={() => nav("my-preferences", "My Preferences")} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: TEXT }}><User size={13} />My profile</button><button onClick={() => setShowSessionExpired(true)} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: TEXT }}><Lock size={13} />Auth demo</button><button onClick={() => { setIncidentOpen(true); setUserMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: TEXT }}><BriefcaseMedical size={13} />Report an incident</button><button onClick={() => { setAskOpen(true); setUserMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: TEXT }}><Package size={13} />Ask the store house</button><button onClick={() => { nav("vehicle-requests", "Vehicle Requests"); setUserMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: TEXT }}><Car size={13} />Vehicle requests</button>{levelDepartments(role, staffName).length > 0 && <button onClick={() => { nav("department-levels", "Department Team"); setUserMenuOpen(false); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: TEXT }}><Users size={13} />Department team</button>}<button onClick={onLogout} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-xs" style={{ color: ERROR }}><LogOut size={13} />Sign out</button></div>}</div>
            </div>
          </div>
        </header>
        <UrgentBanner items={postOpens(staffName, role, "room-access") ? urgentFor(role) : []} onOpen={opens("room-access") ? () => nav("room-access" as SuiteScreen, "Locks & Doors") : undefined} />
        {loadState === "error" ? <ServerDownStrip /> : offline && <OfflineStrip queued={changesSince(offlineMark.current)} onReconnect={goOnline} />}


        <main data-suite-content className="flex-1 overflow-y-auto p-4 pb-8 md:p-6" style={{ scrollbarWidth: "none", backgroundColor: SURFACE.canvas }}>
          <div className="mx-auto max-w-screen-2xl">
            {seesPowerStrip(role, currentDepartment?.id) && <PowerStrip onOpen={() => nav("generator-diesel", "Power & Diesel")} />}
            <OpensContext.Provider value={opens}>
            <ScreenErrorBoundary key={screen} screen={activeLabel || screen} who={staffName} onHome={() => nav("suite-home", "Suite Home")}>
            {loadState === "loading" ? <ScreenLoading /> : loadState === "error" ? <ScreenError onRetry={retry} /> : screen === "suite-home" ? (
              <SuiteHome staffName={staffName} role={role} departments={allowedDepartments} offline={offline} pinned={pinned.filter(id => allowedDepartments.some(department => department.id === id))} onTogglePin={togglePin} onOpenDepartment={openDepartment} onOpenScreen={(nextScreen, label) => nav(nextScreen, label)} onOpenPortal={onOpenPortal} />
            ) : (screen as string).startsWith("dept-") && !["dept-front-office", "dept-access-security", "dept-housekeeping", "dept-maintenance", "dept-restaurant-pos", "dept-finance", "dept-inventory", "dept-hr", "dept-communications", "dept-fleet", "dept-reports", "dept-it-system"].includes(screen as string) && currentDepartment ? (
              <DepartmentHome department={currentDepartment} nav={(nextScreen, label) => nav(nextScreen, label)} />
            ) : (
              <NavContext.Provider value={screenNav}>{setupPage && (canChangeSetup(role)
                ? <button type="button" onClick={() => nav("setup", "Setup")} className="-ml-1 mb-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-1 text-[13px] font-semibold" style={{ color: TONE.info.ink }}><ChevronLeft size={16} aria-hidden="true" />Setup</button>
                : opens(screen) && <AskIT add={add} staffName={staffName} role={role} screen={screen as Screen} page={activeLabel} />)}<Router screen={screen as Screen} add={add} role={role} nav={screenNav} staffName={staffName} navParam={navParam} department={currentDepartment?.id} /></NavContext.Provider>
            )}
            </ScreenErrorBoundary>
            </OpensContext.Provider>
          </div>
        </main>
      </div>

      {checkInFor !== null && <CheckInDrawer key={checkInFor} arrivalId={checkInFor} staffName={staffName} onClose={() => setCheckInFor(null)}
        openFull={id => { setCheckInFor(null); nav("check-in", "Check-In", id); }} openGuests={() => { setCheckInFor(null); nav("in-house-guests", "In-House Guests"); }} />}
      {askOpen && <AskStoreHouseDialog add={add} staffName={staffName} role={role} onClose={() => setAskOpen(false)} />}
      {incidentOpen && <IncidentDialog onClose={() => setIncidentOpen(false)} onSave={i => { const r = reportIncident(i, staffName); if (typeof r === "string") add({ type: "error", title: r }); else { add({ type: "success", title: `Incident ${r.id} reported. The managers and Maintenance leads have it.` }); setIncidentOpen(false); } }} />}
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput placeholder="Search screens and guests, or scan a booking code" />
        <CommandList><CommandEmpty>Nothing matches.</CommandEmpty><CommandGroup heading="Departments">{allowedDepartments.map(department => { const Icon = department.icon; return <CommandItem key={department.id} value={`${department.name} department`} onSelect={() => openDepartment(department)}><Icon style={{ color: department.accent }} />{department.name}</CommandItem>; })}</CommandGroup>{opens("reservation-detail") && <CommandGroup heading="Bookings">{commandOpen && bookingsToFind().map(r => <CommandItem key={r.id} value={`${r.id} ${r.bill} ${r.guest} room ${r.room} ${r.status}`} onSelect={() => nav("reservation-detail" as SuiteScreen, r.guest, r.id)}><BedDouble /><span>{r.guest}</span><span className="ml-auto text-xs opacity-80">{r.id}{r.room ? ` · room ${r.room}` : ""} · {r.status}</span></CommandItem>)}</CommandGroup>}<CommandGroup heading="Screens">{searchableScreens.map(item => <CommandItem key={item.screen} value={`${item.label} ${item.department.name}`} onSelect={() => nav(item.screen, item.label)}><item.department.icon style={{ color: item.department.accent }} /><span>{item.label}</span><span className="ml-auto text-xs opacity-80">{item.department.name}</span></CommandItem>)}</CommandGroup></CommandList>
      </CommandDialog>

      {notifOpen && <><div className="fixed inset-0 z-30 bg-black/40" onClick={() => setNotifOpen(false)} /><div role="dialog" aria-label="Inbox" className="fixed right-0 top-0 z-40 flex h-full w-full max-w-[400px] flex-col bg-white shadow-2xl" style={{ borderLeft: `1px solid ${BORDER}` }}>
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: BORDER }}><h2 className="text-sm font-semibold" style={{ color: TEXT, fontFamily: display }}>Inbox</h2><div className="flex items-center gap-1">{unread > 0 && <button onClick={() => markAllInboxRead(staffName, role)} className="rounded-lg px-2 py-1 text-xs font-medium" style={{ color: BLUE_INK }}>Mark all read</button>}<button aria-label="Close" onClick={() => setNotifOpen(false)} className="flex h-8 w-8 items-center justify-center" style={{ color: SUBTLE }}><CircleX size={16} /></button></div></div>
        <div className="flex border-b" style={{ borderColor: BORDER }}>{["All", "Unread", "Urgent and high"].map(tab => <button key={tab} onClick={() => setNotifFilter(tab)} className="flex-1 py-2.5 text-xs font-medium" style={{ color: notifFilter === tab ? PRIMARY : MUTED, borderBottom: notifFilter === tab ? `2px solid ${PRIMARY}` : "2px solid transparent" }}>{tab}</button>)}</div>
        <div className="flex-1 overflow-y-auto">{filteredInbox.length === 0 && <EmptyState icon={Bell} message="Nothing here. Messages and alerts from other departments appear as they happen." />}{filteredInbox.map(i => i.kind === "notice" ? (() => { const n = i.notice, read = !i.unread; return (
          <button key={`n${n.id}`} onClick={() => openItem(i)} className="flex w-full gap-3 border-b px-5 py-4 text-left hover:bg-slate-50" style={{ borderBottomColor: BORDER, borderLeft: `3px solid ${LEVEL_STYLE[n.level].edge}`, opacity: read ? 0.7 : 1 }}>
            <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><span className="text-sm font-semibold" style={{ color: TEXT }}>{n.title}</span>{!read && <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ backgroundColor: LEVEL_STYLE[n.level].edge }} aria-label="Unread" />}</div>
              {n.body && <p className="mt-0.5 line-clamp-2 text-sm" style={{ color: MUTED }}>{n.body}</p>}
              <div className="mt-1.5 flex items-center gap-2 text-xs" style={{ color: SUBTLE }}><span className="rounded px-1.5 py-0.5 font-semibold" style={{ backgroundColor: LEVEL_STYLE[n.level].bg, color: LEVEL_STYLE[n.level].ink }}>{n.level}</span>{ago(n.at)}{n.by ? ` · ${n.by}` : ""}</div></div>
          </button>); })() : (
          <button key={`m${i.message.id}`} onClick={() => openItem(i)} className="flex w-full gap-3 border-b px-5 py-4 text-left hover:bg-slate-50" style={{ borderBottomColor: BORDER, borderLeft: `3px solid ${i.unread ? BRAND_COLOR.solid : "transparent"}`, opacity: i.unread ? 1 : 0.7 }}>
            <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><span className="text-sm font-semibold" style={{ color: TEXT }}>{i.title}</span>{i.unread && <span className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ backgroundColor: BRAND_COLOR.solid }} aria-label="Unread" />}</div>
              <p className="mt-0.5 line-clamp-2 text-sm" style={{ color: MUTED }}>{i.message.by}: {i.message.text}</p>
              <div className="mt-1.5 flex items-center gap-2 text-xs" style={{ color: SUBTLE }}><span className="rounded px-1.5 py-0.5 font-semibold" style={{ backgroundColor: TONE.info.bg, color: INK.primary }}>Message</span>{ago(i.at)}</div></div>
          </button>))}</div>
        {opens("inbox") && roleReaches(role, "inbox") && <div className="border-t p-3" style={{ borderColor: BORDER }}><button onClick={() => { setNotifOpen(false); nav("inbox", "Inbox"); }} className="h-10 w-full rounded-[10px] text-sm font-semibold text-white" style={{ backgroundColor: SURFACE.sidebar }}>Open inbox</button></div>}</div></>}
      {urgentOpen.length > 0 && <div role="alert" className="fixed left-1/2 top-3 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 space-y-2">{urgentOpen.slice(0, 2).map(n => (
        <div key={n.id} className="flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg" style={{ backgroundColor: TONE.danger.bg, borderColor: TONE.danger.line }}>
          <TriangleAlert size={18} style={{ color: ERROR }} className="flex-none" />
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold" style={{ color: TONE.danger.ink }}>{n.title}</p>{n.body && <p className="text-sm" style={{ color: TONE.danger.ink }}>{n.body}</p>}</div>
          {n.link && <button onClick={() => openNotice(n)} className="rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold" style={{ borderColor: TONE.danger.line, color: TONE.danger.ink }}>Open</button>}
          <button onClick={() => markRead(n.id, staffName)} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white" style={{ backgroundColor: ERROR }}>I'm on it</button>
        </div>))}</div>}

      <PaperHost />
      <ToastC toasts={toasts} dismiss={dismiss} />
      {showSessionExpired && <SessionExpiredModal offline={offline} onStay={() => { setShowSessionExpired(false); add({ type: "success", title: "Session extended", body: "Token refreshed — 12 hours remaining" }); }} onSignOut={() => { setShowSessionExpired(false); onLogout(); }} />}
      {showPermsChanged && <PermissionsChangedDialog onReLogin={() => { setShowPermsChanged(false); onLogout(); }} />}
    </div>
  );
}

/** The one "no access" card (guide v2.1, 8): an icon, the plain refusal, who the screen is for, and one way out. */
function NoAccess({ what, who }: { what: string; who: string }) {
  const nav = useContext(NavContext);
  return <div className="mx-auto mt-16 max-w-md rounded-2xl border bg-white p-8 text-center" style={{ borderColor: SURFACE.line, boxShadow: CARD_SHADOW }}>
    <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: STATUS.outOfOrder.pill, color: STATUS.outOfOrder.ink }}><Lock size={20} aria-hidden="true" /></span>
    <h2 className="m-0 text-[17px] font-bold" style={{ color: INK.primary }}>You can't open this screen</h2>
    <p className="m-0 mt-2 text-[13px]" style={{ color: INK.secondary }}>{what} is for {who}. Ask one of them if something here needs changing.</p>
    {nav && <button onClick={() => nav("suite-home", "Suite Home")} className="mt-5 h-10 rounded-[10px] px-4 text-[13px] font-semibold" style={MAIN_FILL}>Go to Home</button>}
  </div>;
}

