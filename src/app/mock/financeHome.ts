// The Finance home reads the day itself (PRD B5): what blocks tonight's audit, the day's totals, who owes money,
// who overpaid, and the refunds and write-offs waiting on a manager.
import { STAYS, balanceOf, chargesTotal, leavesToday, nightlyRate } from "./frontOffice";
import { accountBalance, accounts, auditBlockers, dayTotals } from "./finance";
import { ROOM_TYPES, ROOMS } from "./property";
import { roomsTonight, staysTonight } from "./rooms";
import { approvalsOf } from "./approvals";

export const financeToday = () => {
  const withBalance = STAYS.map(s => ({ stayId: s.id, room: s.room, guest: s.guest, due: balanceOf(s) }));
  return {
    blockers: auditBlockers(),
    totals: dayTotals(),
    owing: withBalance.filter(x => x.due > 0).sort((a, b) => b.due - a.due),
    overpaid: withBalance.filter(x => x.due < 0),
    waiting: approvalsOf(["Refund", "Write-off"]).filter(a => a.status === "Waiting").length,
  };
};

// ── The ledger (design guide Screen 5): three figures, then one table per tab. All read from the data above.

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/** The day's revenue with VAT and what was taken; what is still owed and by how many; ADR and RevPAR tonight. */
export const ledgerFigures = () => {
  const t = dayTotals(), r = roomsTonight();
  const owingGuests = STAYS.filter(s => balanceOf(s) > 0).length, owingAccounts = accounts().filter(a => accountBalance(a.id) > 0).length;
  return {
    revenue: sum(t.revenue) + t.vat, taken: sum(t.payments),
    due: t.balancesDue, owingGuests, owingAccounts,
    adr: r.sold ? Math.round(r.revenue / r.sold) : 0, revpar: r.toSell ? Math.round(r.revenue / r.toSell) : 0, sold: r.sold, toSell: r.toSell,
  };
};

export type FolioState = "Settled" | "Owes" | "In credit";
/** Every open folio: what was charged, what was paid, and what is left. Leaving today first, then the biggest balance. */
export const folioRows = () => STAYS.map(s => {
  const due = balanceOf(s);
  return { stayId: s.id, folio: s.folio, guest: s.guest, room: s.room, leaving: leavesToday(s), charged: chargesTotal(s.id), paid: s.paid, due,
    state: (due > 0 ? "Owes" : due < 0 ? "In credit" : "Settled") as FolioState };
}).sort((a, b) => Number(b.leaving) - Number(a.leaving) || b.due - a.due);

/** Companies the hotel bills later: what each owes against its credit limit. "Near limit" from 80%. */
export const accountRows = () => accounts().map(a => {
  const balance = accountBalance(a.id), used = a.creditLimit ? balance / a.creditLimit : 0;
  return { ...a, balance, used, state: used >= 1 ? "Over limit" : used >= 0.8 ? "Near limit" : balance > 0 ? "Owes" : "Clear" };
});

/** Each room type's price tonight against what its sold rooms actually pay. */
export const rateRows = () => {
  const stays = staysTonight();
  return [...ROOM_TYPES].sort((a, b) => a.order - b.order).map(t => {
    // By the room's type today, not the type booked: a move or a renamed type keeps the count right.
    const ids = new Set(ROOMS.filter(r => r.type === t.name).map(r => r.id)), rooms = ids.size, sold = stays.filter(s => ids.has(s.room));
    return { code: t.code, name: t.name, base: t.base, rooms, sold: sold.length, average: sold.length ? Math.round(sold.reduce((n, s) => n + nightlyRate(s), 0) / sold.length) : 0 };
  });
};
