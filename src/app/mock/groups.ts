// Group bookings: the group, its rooms, its rooming list and its own bill. The Group Bookings screen owns them.
// shortcut: a group's rooms are not yet taken off the Reservation Grid; that comes with the reservations rebuild.
import { keep } from "../saved";
import { kept } from "../suite/useKept";

export type RoomingGuest = { id: number; name: string; room: string; type: string; status: "Checked In" | "Assigned" | "Pending" };
export type FolioLine    = { id: number; description: string; amount: number; date: string; category: "room"|"fnb"|"extra"|"payment" };
export type Group = {
  id: string; name: string; type: string; organizer: string; phone: string; email: string;
  checkin: string; checkout: string; nights: number;
  rooms: Record<string, number>;
  ratePlan: string; cutoffDate: string; notes: string; cancelPolicy?: string;
  depositPct: number; depositPaid: number; estValue: number;
  status: string; contractSent: boolean; contractSigned: boolean;
  rooming: RoomingGuest[]; folio: FolioLine[];
};

export const GROUPS = kept<Group>([
  {
    id: "GRP-001", name: "Dangote Group Executive Retreat", type: "Corporate",
    organizer: "Mrs. Toyin Ahmed", phone: "+234 802 000 0001", email: "toyin@dangote.com",
    checkin: "2026-08-04", checkout: "2026-08-06", nights: 2,
    rooms: { Standard: 4, Deluxe: 6, Suite: 2 }, ratePlan: "Corporate Rate", cutoffDate: "2026-08-01", notes: "VIP group — priority handling for all requests.",
    depositPct: 30, depositPaid: 756000, estValue: 2520000,
    status: "Confirmed", contractSent: true, contractSigned: true,
    rooming: [
      { id: 1, name: "Alhaji A. Dangote",  room: "Suite 501",  type: "Suite",  status: "Checked In" },
      { id: 2, name: "Mrs. Toyin Ahmed",   room: "Suite 502",  type: "Suite",  status: "Assigned"   },
      { id: 3, name: "Emeka Obi",          room: "Deluxe 301", type: "Deluxe", status: "Assigned"   },
      { id: 4, name: "Kemi Afolabi",       room: "Deluxe 302", type: "Deluxe", status: "Assigned"   },
      { id: 5, name: "Bode Adewale",       room: "Deluxe 303", type: "Deluxe", status: "Pending"    },
    ],
    folio: [
      { id: 1, description: "Room charges — 12 rooms × 2 nights", amount: 2520000, date: "2026-08-06", category: "room"    },
      { id: 2, description: "Conference hall hire",                amount: 150000,  date: "2026-08-04", category: "extra"   },
      { id: 3, description: "Airport transfer × 4",               amount: 80000,   date: "2026-08-04", category: "extra"   },
      { id: 4, description: "Deposit received",                    amount: -756000, date: "2026-07-15", category: "payment" },
    ],
  },
  {
    id: "GRP-002", name: "Adeyemi Wedding Party", type: "Wedding",
    organizer: "Mr. Bolu Adeyemi", phone: "+234 803 555 2233", email: "bolu@adeyemi.ng",
    checkin: "2026-08-10", checkout: "2026-08-12", nights: 2,
    rooms: { Standard: 4, Deluxe: 3, Suite: 1 }, ratePlan: "Group Rate", cutoffDate: "2026-08-05", notes: "Bridal suite must be ready by 14:00 check-in.",
    depositPct: 50, depositPaid: 460000, estValue: 920000,
    status: "Confirmed", contractSent: false, contractSigned: false,
    rooming: [
      { id: 1, name: "Mr. Bolu Adeyemi",   room: "Suite 501",  type: "Suite",  status: "Assigned" },
      { id: 2, name: "Mrs. Ngozi Adeyemi", room: "Deluxe 301", type: "Deluxe", status: "Assigned" },
      { id: 3, name: "Tunde Bakare",       room: "Deluxe 302", type: "Deluxe", status: "Pending"  },
    ],
    folio: [
      { id: 1, description: "Room charges — 8 rooms × 2 nights", amount: 920000,  date: "2026-08-12", category: "room"    },
      { id: 2, description: "Wedding setup & décor",              amount: 75000,   date: "2026-08-10", category: "extra"   },
      { id: 3, description: "Welcome cocktail reception",         amount: 45000,   date: "2026-08-10", category: "fnb"     },
      { id: 4, description: "Deposit received",                   amount: -460000, date: "2026-07-20", category: "payment" },
    ],
  },
  {
    id: "GRP-003", name: "CBN Policy Summit Delegation", type: "Government",
    organizer: "Alhaji M. Sanusi", phone: "+234 809 100 4400", email: "msanusi@cbn.gov.ng",
    checkin: "2026-08-20", checkout: "2026-08-22", nights: 2,
    rooms: { Standard: 6, Deluxe: 4, Suite: 2 }, ratePlan: "Negotiated", cutoffDate: "2026-08-15", notes: "",
    depositPct: 25, depositPaid: 0, estValue: 1730000,
    status: "Tentative", contractSent: false, contractSigned: false,
    rooming: [],
    folio: [
      { id: 1, description: "Room charges — 12 rooms × 2 nights", amount: 1730000, date: "2026-08-22", category: "room" },
    ],
  },
]);

keep("groups", { GROUPS });
