// The Store House home reads the stores, requests and orders themselves (PRD B5): one row per store, and what needs doing.
import { STORES, STORE_DEPT, available, item, items, lowStock, onHand, type StoreName } from "./stores";
import { requisitions } from "./requisitions";
import { purchaseOrders } from "./purchasing";

export type StoreSummary = { store: StoreName; dept: string; items: number; low: number; waitingRequests: number; value: number };

export const storeSummary = (): StoreSummary[] => {
  const low = lowStock(), waiting = requisitions({ status: "Waiting" });
  return STORES.map(store => {
    const held = items().filter(i => onHand(store, i.sku) > 0 || i.min[store] != null);
    return {
      store, dept: STORE_DEPT[store], items: held.length,
      low: low.filter(l => l.store === store).length,
      waitingRequests: store === "Store house" ? waiting.length : waiting.filter(r => r.store === store).length,
      value: held.reduce((n, i) => n + available(store, i.sku) * i.avgCost, 0),
    };
  });
};

export const storeHouseToDo = () => ({
  waitingRequests: requisitions({ status: "Waiting" }).length,
  toReorder: lowStock().filter(l => l.store === "Store house").length,
  ordersToReceive: purchaseOrders().filter(p => p.status === "Ordered").length,
  ordersWaitingApproval: purchaseOrders().filter(p => p.status === "Waiting for approval").length,
});

// ── The new home (design guide look): three figures, a card per store, then what waits and what to reorder.
/** Stock value across every store, items at or under their reorder level, and what waits on the store house. */
export const storeFigures = () => {
  const rows = storeSummary(), t = storeHouseToDo();
  return {
    value: rows.reduce((n, r) => n + r.value, 0), stores: rows.length,
    lowHere: t.toReorder, lowElsewhere: rows.filter(r => r.store !== "Store house").reduce((n, r) => n + r.low, 0),
    waiting: t.waitingRequests, toReceive: t.ordersToReceive, toApprove: t.ordersWaitingApproval,
  };
};

/** The store house's own items at or under their reorder level, emptiest first: what is left against the level. */
export const reorderList = () => lowStock().filter(l => l.store === "Store house")
  .map(l => ({ sku: l.item.sku, name: l.item.name, unit: l.item.unit, left: l.left, min: l.item.min["Store house"] ?? 0 }))
  .sort((a, b) => a.left / Math.max(a.min, 1) - b.left / Math.max(b.min, 1));

/** Requests waiting on the store house, each line with whether the store house holds enough to issue it now. */
export const waitingRequests = () => requisitions({ status: "Waiting" }).map(r => ({
  ...r, lineText: r.lines.map(l => `${l.qty} × ${item(l.sku)?.name ?? l.sku}`),
  short: r.lines.filter(l => available("Store house", l.sku) < l.qty).map(l => item(l.sku)?.name ?? l.sku),
}));
