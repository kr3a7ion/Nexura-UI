// The Restaurant & POS home reads the bills, tickets and approvals themselves (PRD B5).
import { closedOrders, kitchenTickets, openOrders, waitingApproval } from "./restaurant";

export type Takings = Record<"Cash" | "Card" | "Transfer" | "Room", number>;

export const restaurantToday = () => {
  const takings: Takings = { Cash: 0, Card: 0, Transfer: 0, Room: 0 };
  // shortcut: every closed bill counts as today's until the night audit closes the day (Finance).
  for (const o of closedOrders()) takings[o.status === "Charged to room" ? "Room" : o.method!] += o.amount ?? 0;
  const open = openOrders();
  return {
    openBills: open.length,
    covers: open.reduce((n, o) => n + (o.table ? o.covers : 0), 0),
    takings,
    waitingApprovals: open.filter(waitingApproval).length,
    ticketsWaiting: kitchenTickets().filter(t => t.line.state === "Sent").length,
    readyToServe: kitchenTickets().filter(t => t.line.state === "Ready").length,
  };
};
