// The property's own setup: room types, prices and rooms. Every screen reads these;
// Room Types and Rate Management change them. Nothing about one property belongs in a screen.
// shortcut: held in memory until the hotel server exists; changes last until the page reloads.
import { keep } from "../saved";

export type RoomType = {
  code: string; name: string; base: number; maxOcc: number; beds: string; size: string;
  amenities: string[]; description: string; order: number;
};

export const ROOM_TYPES: RoomType[] = [
  { code: "STD", name: "Standard", base: 35000, maxOcc: 2, beds: "1 King or 2 Twin", size: "28 m²", order: 1,
    amenities: ["Air conditioning", "Free Wi-Fi", "Flat-screen TV", "Mini fridge", "Safe", "Kettle", "En-suite shower"],
    description: "Comfortable rooms for business and leisure travellers." },
  { code: "DLX", name: "Deluxe", base: 55000, maxOcc: 3, beds: "1 King + sofa bed", size: "38 m²", order: 2,
    amenities: ["Air conditioning", "Free Wi-Fi", "Smart TV", "Minibar", "In-room safe", "Work desk", "Bathtub and shower", "Balcony"],
    description: "Larger rooms with a balcony and premium furnishings." },
  { code: "EXC", name: "Executive", base: 70000, maxOcc: 2, beds: "1 King", size: "45 m²", order: 3,
    amenities: ["Air conditioning", "Free Wi-Fi", "Smart TV", "Minibar", "Lounge access", "Work desk", "Rain shower"],
    description: "Corner rooms with lounge access for business guests." },
  { code: "STE", name: "Suite", base: 85000, maxOcc: 4, beds: "1 King + separate lounge", size: "65 m²", order: 4,
    amenities: ["Air conditioning", "Free Wi-Fi", "65\" Smart TV", "Full minibar", "Butler service", "Kitchenette", "Jacuzzi", "Dining area"],
    description: "Top-floor suites with a separate lounge and butler service." },
];

export const roomTypeNames = () => [...ROOM_TYPES].sort((a, b) => a.order - b.order).map(t => t.name);
export const roomPrice = (type: string) => ROOM_TYPES.find(t => t.name === type)?.base ?? 0;
/** The cheapest-listed type: a rate plan's price is the price of this one, and the others keep their own ratio to it. */
const firstType = () => [...ROOM_TYPES].sort((a, b) => a.order - b.order)[0];

export type RatePlan = { id: string; name: string; rooms: string[]; base: number; active: boolean; dates: string };
export const RATE_PLANS: RatePlan[] = [
  { id: "RP-001", name: "Standard Rate", rooms: ["Standard", "Deluxe", "Executive", "Suite"], base: 35000, active: true, dates: "Year-round" },
  { id: "RP-002", name: "Corporate Rate", rooms: ["Standard", "Deluxe"], base: 28000, active: true, dates: "Year-round" },
  { id: "RP-003", name: "Weekend Special", rooms: ["Standard", "Deluxe", "Executive", "Suite"], base: 42000, active: true, dates: "Fri–Sun" },
  { id: "RP-004", name: "Group Rate (10+)", rooms: ["Standard", "Deluxe"], base: 25000, active: true, dates: "Year-round" },
  { id: "RP-005", name: "Christmas Promo", rooms: ["Suite"], base: 45294.12, active: false, dates: "Dec 20 – Jan 5" },
];
/** What a plan charges for a night in a room type, to the naira. Every screen that shows a plan's price asks here. */
export const planRate = (plan: Pick<RatePlan, "base">, type: string) => {
  const first = firstType();
  return first?.base ? Math.round(plan.base * roomPrice(type) / first.base) : plan.base;
};
/** The plans a room type can be sold on today. */
export const plansFor = (type: string) => RATE_PLANS.filter(p => p.active && p.rooms.includes(type));

/** Saves the room types. Rooms and rate plans follow: a renamed type is renamed in both, a new type joins the plans that
 *  covered every type, and a plan sold at the first type's own price keeps that price when it changes. */
export const replaceRoomTypes = (list: RoomType[]) => {
  const before = [...ROOM_TYPES], firstBase = firstType()?.base;
  const everyType = RATE_PLANS.filter(p => before.length && before.every(t => p.rooms.includes(t.name)));
  const atFirstPrice = RATE_PLANS.filter(p => p.base === firstBase);
  const renamed = new Map(list.flatMap(t => { const old = before.find(o => o.code === t.code); return old && old.name !== t.name ? [[old.name, t.name] as const] : []; }));
  ROOMS.forEach(r => { r.type = renamed.get(r.type) ?? r.type; });
  ROOM_TYPES.splice(0, ROOM_TYPES.length, ...list);
  RATE_PLANS.forEach(p => {
    p.rooms = everyType.includes(p) ? list.map(t => t.name) : p.rooms.map(n => renamed.get(n) ?? n).filter(n => list.some(t => t.name === n));
    if (atFirstPrice.includes(p)) p.base = firstType()?.base ?? p.base;
  });
};

export type Room = { id: string; type: string; floor: number };
/** The floor is the room number without its last two digits: 101 is on 1, 1001 on 10; anything else is on the ground floor. */
export const floorOf = (room: string) => Number(room.slice(0, -2)) || 0;

// Demo property: floors 1–3 with 18 rooms each, suites on floor 5 (floor 4 is the restaurant and gym).
// A room keeps no state of its own: mock/rooms.ts works it out from the guests, work orders and cleaning.
const KNOWN: Record<string, string> = {
  "101": "Deluxe", "104": "Deluxe", "118": "Standard", "202": "Deluxe", "203": "Suite", "302": "Deluxe", "303": "Deluxe",
};
const typeFor = (n: number) => (n <= 8 ? "Standard" : n <= 14 ? "Deluxe" : "Executive");
export const ROOMS: Room[] = [
  ...[1, 2, 3].flatMap(floor => Array.from({ length: 18 }, (_, i) => ({ id: `${floor}${String(i + 1).padStart(2, "0")}`, type: typeFor(i + 1), floor }))),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `50${i + 1}`, type: "Suite", floor: 5 })),
].map(r => KNOWN[r.id] ? { ...r, type: KNOWN[r.id] } : r);

console.assert(ROOMS.length === 60 && ROOMS.every(r => roomPrice(r.type) > 0), "every demo room has a priced type");

/** Adds a room to a type. Returns why not, or null. Its lock, cleaning card and place on the grid follow by themselves. */
export const addRoom = (number: string, type: string): string | null => {
  const id = number.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,6}$/.test(id)) return "Enter a room number: up to 6 letters or digits.";
  if (ROOMS.some(r => r.id === id)) return `Room ${id} is already on the list.`;
  if (!ROOM_TYPES.some(t => t.name === type)) return "Choose a room type.";
  ROOMS.push({ id, type, floor: floorOf(id) });
  ROOMS.sort((a, b) => a.floor - b.floor || a.id.localeCompare(b.id, undefined, { numeric: true }));
  return null;
};

keep("property", { ROOMS, ROOM_TYPES, RATE_PLANS });
