// Group bookings: the group, its rooms, its rooming list and its own bill. The Group Bookings screen owns them.
// A group's rooms are held on every night of its stay until it has departed, so no screen sells them to someone else.
import { keep } from "../saved";
import { kept } from "../suite/useKept";
import { roomPrice } from "./property";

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
    checkin: "2026-06-27", checkout: "2026-06-29", nights: 2,
    rooms: { Standard: 4, Deluxe: 6, Suite: 2 }, ratePlan: "Corporate Rate", cutoffDate: "2026-06-25", notes: "VIP group — priority handling for all requests.",
    depositPct: 30, depositPaid: 756000, estValue: 2520000,
    status: "Confirmed", contractSent: true, contractSigned: true,
    rooming: [
      { id: 1, name: "Alhaji A. Dangote",  room: "Suite 501",  type: "Suite",  status: "Assigned" },
      { id: 2, name: "Mrs. Toyin Ahmed",   room: "Suite 502",  type: "Suite",  status: "Assigned"   },
      { id: 3, name: "Emeka Obi",          room: "Deluxe 301", type: "Deluxe", status: "Assigned"   },
      { id: 4, name: "Kemi Afolabi",       room: "Deluxe 302", type: "Deluxe", status: "Assigned"   },
      { id: 5, name: "Bode Adewale",       room: "Deluxe 303", type: "Deluxe", status: "Pending"    },
    ],
    folio: [
      { id: 1, description: "Room charges — 12 rooms × 2 nights", amount: 2520000, date: "2026-06-29", category: "room"    },
      { id: 2, description: "Conference hall hire",                amount: 150000,  date: "2026-06-27", category: "extra"   },
      { id: 3, description: "Airport transfer × 4",               amount: 80000,   date: "2026-06-27", category: "extra"   },
      { id: 4, description: "Deposit received",                    amount: -756000, date: "2026-06-10", category: "payment" },
    ],
  },
  {
    id: "GRP-002", name: "Adeyemi Wedding Party", type: "Wedding",
    organizer: "Mr. Bolu Adeyemi", phone: "+234 803 555 2233", email: "bolu@adeyemi.ng",
    checkin: "2026-07-03", checkout: "2026-07-05", nights: 2,
    rooms: { Standard: 4, Deluxe: 3, Suite: 1 }, ratePlan: "Group Rate", cutoffDate: "2026-06-29", notes: "Bridal suite must be ready by 14:00 check-in.",
    depositPct: 50, depositPaid: 460000, estValue: 920000,
    status: "Confirmed", contractSent: false, contractSigned: false,
    rooming: [
      { id: 1, name: "Mr. Bolu Adeyemi",   room: "Suite 501",  type: "Suite",  status: "Assigned" },
      { id: 2, name: "Mrs. Ngozi Adeyemi", room: "Deluxe 301", type: "Deluxe", status: "Assigned" },
      { id: 3, name: "Tunde Bakare",       room: "Deluxe 302", type: "Deluxe", status: "Pending"  },
    ],
    folio: [
      { id: 1, description: "Room charges — 8 rooms × 2 nights", amount: 920000,  date: "2026-07-05", category: "room"    },
      { id: 2, description: "Wedding setup & décor",              amount: 75000,   date: "2026-07-03", category: "extra"   },
      { id: 3, description: "Welcome cocktail reception",         amount: 45000,   date: "2026-07-03", category: "fnb"     },
      { id: 4, description: "Deposit received",                   amount: -460000, date: "2026-06-15", category: "payment" },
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

/** The next free group number. */
export const nextGroupId = () => `GRP-${String(Math.max(0, ...GROUPS.value.map(g => Number(g.id.slice(4)) || 0)) + 1).padStart(3, "0")}`;

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The groups holding rooms of a type on a night, and how many each. `except` leaves one group out while its own rooms change. */
export const heldOn = (type: string, night: Date, except?: string) => GROUPS.value
  .filter(g => g.id !== except && g.status !== "Departed" && g.checkin <= key(night) && g.checkout > key(night) && (g.rooms[type] ?? 0) > 0)
  .map(g => ({ name: g.name, rooms: g.rooms[type] }));

/** Holds rooms from the Availability Board. It is a tentative group, so Group Bookings finishes it: organizer, contract and guests. */
export const holdRooms = (h: { name: string; type: string; rooms: number; checkin: string; checkout: string; nights: number }) => {
  const value = h.rooms * roomPrice(h.type) * h.nights;
  GROUPS.value = [...GROUPS.value, {
    id: nextGroupId(), name: h.name, type: "Other", organizer: "", phone: "", email: "", checkin: h.checkin, checkout: h.checkout, nights: h.nights,
    rooms: { [h.type]: h.rooms }, ratePlan: "Group Rate", cutoffDate: h.checkin, notes: "", depositPct: 30, depositPaid: 0, estValue: value,
    status: "Tentative", contractSent: false, contractSigned: false, rooming: [],
    folio: [{ id: 1, description: `Room charges, ${h.rooms} rooms × ${h.nights} nights`, amount: value, date: h.checkout, category: "room" }],
  }];
};

keep("groups", { GROUPS });
