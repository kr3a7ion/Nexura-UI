// Store House home (PRD B5): opens on its working picture, every store with what it holds and what is wrong,
// and one line of what needs doing. Everything is read from the stores, requests and orders.
import { useOpens } from "../opens";
import type { Screen } from "../../constants";
import { ERROR, MUTED, TEXT, TEAL_INK, WARNING_INK } from "../../constants";
import { BtnO, BtnP, PageHeader } from "../../UIKit";
import { SplitView } from "../../ui";
import { storeHouseToDo, storeSummary } from "../../mock/inventoryHome";

type Nav = (screen: Screen, label: string, param?: string) => void;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function InventoryHome({ nav }: { nav: Nav }) {
  const opens = useOpens();
  const todo = storeHouseToDo(), rows = storeSummary();
  const tasks: { text: string; screen: Screen; label: string; color: string }[] = [
    ...(todo.waitingRequests ? [{ text: `${plural(todo.waitingRequests, "request", "requests")} waiting`, screen: "store-requests" as Screen, label: "Requests", color: WARNING_INK }] : []),
    ...(todo.toReorder ? [{ text: `${plural(todo.toReorder, "item", "items")} to reorder in the store house`, screen: "products" as Screen, label: "Products", color: ERROR }] : []),
    ...(todo.ordersToReceive ? [{ text: `${plural(todo.ordersToReceive, "order", "orders")} to receive`, screen: "purchase-orders" as Screen, label: "Purchase Orders", color: TEXT }] : []),
    ...(todo.ordersWaitingApproval ? [{ text: `${plural(todo.ordersWaitingApproval, "order", "orders")} waiting for approval`, screen: "purchase-orders" as Screen, label: "Purchase Orders", color: MUTED }] : []),
  ].filter(t => opens(t.screen));

  return <div>
    <PageHeader title="Store House" sub="Every store in the hotel, what it holds and what needs attention. Click a store to open it."
      actions={<div className="flex gap-2">
        {opens("store-requests") && <BtnO label="Requests" onClick={() => nav("store-requests", "Requests")} />}
        {opens("purchase-orders") && <BtnP label="Purchase orders" onClick={() => nav("purchase-orders", "Purchase Orders")} />}
      </div>} />
    <p className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm" style={{ color: MUTED }}>
      {tasks.length ? tasks.map(t => <button key={t.text} onClick={() => nav(t.screen, t.label)} className="font-medium underline-offset-4 hover:underline" style={{ color: t.color }}>{t.text}</button>)
        : <span style={{ color: TEAL_INK }}>Nothing waiting. Every request is answered and no store is below its reorder level.</span>}
    </p>
    <SplitView rows={rows} rowKey={r => r.store} rowLabel={r => `Open ${r.store}`} onSelect={key => key && opens("inv-stores") && nav("inv-stores", "Stores", key)} empty="No stores are set up."
      columns={[
        { label: "Store", cell: r => <b>{r.store}</b> },
        { label: "Department", cell: r => r.dept },
        { label: "Items", cell: r => r.items },
        { label: "Low", cell: r => <span style={{ color: r.low ? ERROR : MUTED }}>{r.low || "None"}</span> },
        { label: "Waiting requests", cell: r => <span style={{ color: r.waitingRequests ? WARNING_INK : MUTED }}>{r.waitingRequests || "None"}</span> },
        { label: "Stock value", cell: r => naira(r.value) },
      ]} />
  </div>;
}
