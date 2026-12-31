export type LoginDestination = "hms" | "admin-console" | "org-portal";
export type LoginKind = "staff" | "cloud";
export type LoginAccount = {
  username: string;
  password: string;
  name: string;
  role: string;
  roleName: string;
  destination: LoginDestination;
  branches: number;
  kind: LoginKind;
  /** Set on accounts made with a temporary password; cleared when the person chooses their own. */
  mustChange?: boolean;
  /** Set when HR marks the person as left; the account can no longer sign in. */
  closed?: boolean;
};

// Mock only. Every account lives on the hotel server, so sign-in works offline. "cloud" marks owner and platform accounts, which use their own sign-in address.
export const LOGIN_ACCOUNTS: LoginAccount[] = [
  { username: "chioma.nwosu", password: "demo123", name: "Chioma Nwosu", role: "FD", roleName: "Front Desk", destination: "hms", branches: 1, kind: "staff" },
  { username: "fatima.musa", password: "demo123", name: "Fatima Musa", role: "HK", roleName: "Housekeeping", destination: "hms", branches: 1, kind: "staff" },
  { username: "kunle.bello", password: "demo123", name: "Kunle Bello", role: "FLT", roleName: "Fleet", destination: "hms", branches: 1, kind: "staff" },
  { username: "uche.obi", password: "demo123", name: "Uche Obi", role: "DRV", roleName: "Driver", destination: "hms", branches: 1, kind: "staff" },
  { username: "emeka.obi", password: "demo123", name: "Emeka Obi", role: "MX", roleName: "Maintenance", destination: "hms", branches: 1, kind: "staff" },
  { username: "biodun.adeyemi", password: "demo123", name: "Biodun Adeyemi", role: "RT", roleName: "Restaurant", destination: "hms", branches: 1, kind: "staff" },
  { username: "amina.yusuf", password: "demo123", name: "Amina Yusuf", role: "RSV", roleName: "Reservations", destination: "hms", branches: 1, kind: "staff" },
  { username: "adaeze.okonkwo", password: "demo123", name: "Adaeze Okonkwo", role: "MGT", roleName: "Hotel Manager", destination: "hms", branches: 2, kind: "staff" },
  { username: "ngozi.eze", password: "demo123", name: "Ngozi Eze", role: "FIN", roleName: "Finance", destination: "hms", branches: 2, kind: "staff" },
  { username: "halima.bako", password: "demo123", name: "Halima Bako", role: "STH", roleName: "Store House", destination: "hms", branches: 1, kind: "staff" },
  { username: "ibrahim.danladi", password: "demo123", name: "Ibrahim Danladi", role: "SEC", roleName: "Security", destination: "hms", branches: 1, kind: "staff" },
  { username: "kemi.adebayo", password: "demo123", name: "Kemi Adebayo", role: "SEC", roleName: "Security", destination: "hms", branches: 1, kind: "staff" },
  { username: "sani.bello", password: "demo123", name: "Sani Bello", role: "SEC", roleName: "Security", destination: "hms", branches: 1, kind: "staff" },
  { username: "yusuf.ali", password: "demo123", name: "Yusuf Ali", role: "SEC", roleName: "Security", destination: "hms", branches: 1, kind: "staff" },
  { username: "tunde.afolabi", password: "demo123", name: "Tunde Afolabi", role: "IT", roleName: "IT Administrator", destination: "hms", branches: 3, kind: "staff" },
  { username: "blessing.nwankwo", password: "demo123", name: "Blessing Nwankwo", role: "HR", roleName: "HR Officer", destination: "hms", branches: 1, kind: "staff" },
  { username: "musa.ibrahim", password: "demo123", name: "Alhaji Musa Ibrahim", role: "ORG", roleName: "Owner", destination: "org-portal", branches: 4, kind: "cloud" },
  { username: "ops.admin", password: "demo123", name: "System Admin", role: "PLT", roleName: "Platform Admin", destination: "admin-console", branches: 5, kind: "cloud" },
];
