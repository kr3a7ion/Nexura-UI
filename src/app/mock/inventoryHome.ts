// The Store House home reads the stores, requests and orders themselves (PRD B5): one row per store, and what needs doing.
import { STORES, STORE_DEPT, available, items, lowStock, onHand, type StoreName } from "./stores";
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
