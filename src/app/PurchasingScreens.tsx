// Products, Suppliers and Purchase Orders on the one item list (PRD D5), in the List layout (PRD F): search and
// filter chips, a table, and a side drawer for the record. Only store house staff add suppliers or raise orders.
import { approvalFor } from "./mock/approvals";
import { ApprovalPill, useApprovalsLive } from "./suite/ApprovalPill";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Toast } from "./constants";
import { INK, STATUS, SURFACE } from "./tokens";
import { Dialog, Field, controlClass, controlStyle, useShortcuts } from "./ui";
import { NUM, StatusPill } from "./suite/glass";
import { Figure, MainButton, PageHead, PlainButton } from "./suite/kit";
import {
  DataTable,
  DetailCard,
  Drawer,
  Facts,
  FilterBar,
} from "./suite/layouts";
import { fmtWhen } from "./mock/maintenance";
import { money } from "./mock/setup";
import {
  STORES,
  items,
  item,
  ledger,
  onHand,
  storeHouseStaff,
  type Item,
} from "./mock/stores";
import {
  addSupplier,
  purchaseOrders,
  raisePO,
  receivePO,
  suppliers,
  type POLine,
  type POStatus,
  type PurchaseOrder,
  type Supplier,
} from "./mock/purchasing";
import { termsDays } from "./mock/payables";

type Add = (t: Omit<Toast, "id">) => void;
type Tone = keyof typeof STATUS;
const naira = (n: number) => `₦${n.toLocaleString()}`;
const has = (text: string, q: string) =>
  !q.trim() || text.toLowerCase().includes(q.trim().toLowerCase());
const input = (
  id: string,
  label: string,
  value: string,
  set: (v: string) => void,
  extra: { hint?: string; numeric?: boolean } = {},
) => (
  <Field label={label} htmlFor={id} hint={extra.hint}>
    <input
      id={id}
      inputMode={extra.numeric ? "numeric" : undefined}
      value={value}
      onChange={(e) =>
        set(
          extra.numeric
            ? e.target.value.replace(/[^\d.]/g, "")
            : e.target.value,
        )
      }
      className={controlClass}
      style={controlStyle()}
    />
  </Field>
);
const Name = ({
  main,
  sub,
}: {
  main: React.ReactNode;
  sub?: React.ReactNode;
}) => (
  <span className="min-w-0">
    <b style={{ color: INK.primary }}>{main}</b>
    {sub && (
      <span className="block text-[12px]" style={{ color: INK.caption }}>
        {sub}
      </span>
    )}
  </span>
);

// ── Products
const total = (i: Item) => STORES.reduce((n, s) => n + onHand(s, i.sku), 0);
/** Stores where the item is at or under its reorder point. */
const lowIn = (i: Item) =>
  STORES.filter((s) => i.min[s] != null && onHand(s, i.sku) <= i.min[s]!);

export function Products() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [openSku, setOpenSku] = useState<string>();
  const all = items();
  const cats = ["All", "Low", ...[...new Set(all.map((i) => i.cat))].sort()];
  const inCat = (i: Item, c: string) =>
    c === "All" || (c === "Low" ? lowIn(i).length > 0 : i.cat === c);
  const rows = all.filter((i) => inCat(i, cat) && has(`${i.name} ${i.sku}`, q));
  const open = all.find((i) => i.sku === openSku);
  const lowCount = all.filter((i) => lowIn(i).length).length;
  return (
    <div>
      <PageHead
        title="Products"
        sub="Every item the hotel stocks, in every store. Items are added in each store's item setup; purchase orders and requests use this same list."
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Items"
          value={String(all.length)}
          note={`${cats.length - 2} categories`}
          tone="checkedIn"
        />
        <Figure
          label="At or under reorder"
          value={String(lowCount)}
          note={lowCount ? "Order soon" : "All stocked"}
          tone={lowCount ? "dirty" : "ready"}
          onClick={lowCount ? () => setCat("Low") : undefined}
        />
        <Figure
          label="Stock value"
          value={naira(all.reduce((n, i) => n + total(i) * i.avgCost, 0))}
          note="At average cost"
          tone="group"
        />
      </div>
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search items or codes"
        chips={cats.map((c) => ({
          id: c,
          label: c === "Low" ? "Low stock" : c,
          count: all.filter((i) => inCat(i, c)).length,
        }))}
        chip={cat}
        onChip={setCat}
      />
      <DataTable
        rows={rows}
        rowKey={(i) => i.sku}
        rowLabel={(i) => i.name}
        onRow={(i) => setOpenSku(i.sku)}
        empty={{
          title: "No items match",
          body: "Try another search or category.",
        }}
        columns={[
          { label: "Item", cell: (i) => <Name main={i.name} sub={i.sku} /> },
          { label: "Category", cell: (i) => i.cat, phoneHide: true },
          {
            label: "Store house",
            cell: (i) => (
              <span style={NUM}>
                {onHand("Store house", i.sku)} {i.unit}
              </span>
            ),
            align: "right",
          },
          {
            label: "All stores",
            cell: (i) => (
              <span style={NUM}>
                {total(i)} {i.unit}
              </span>
            ),
            align: "right",
            phoneHide: true,
          },
          {
            label: "Average cost",
            cell: (i) => <span style={NUM}>{naira(i.avgCost)}</span>,
            align: "right",
            phoneHide: true,
          },
          {
            label: "Stock",
            cell: (i) => {
              const low = lowIn(i);
              return low.length ? (
                <StatusPill
                  status="dirty"
                  label={`Low in ${low.length === 1 ? low[0] : `${low.length} stores`}`}
                />
              ) : (
                <StatusPill status="ready" label="Stocked" />
              );
            },
          },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={`${open.sku} · ${open.cat}`}
          title={open.name}
          onClose={() => setOpenSku(undefined)}
        >
          <div className="space-y-4">
            <DetailCard title="Where it is">
              <Facts
                rows={STORES.filter(
                  (s) => onHand(s, open.sku) || open.min[s] != null,
                ).map((s) => {
                  const n = onHand(s, open.sku),
                    min = open.min[s];
                  return [
                    s,
                    <span
                      style={{
                        ...NUM,
                        color:
                          min != null && n <= min
                            ? STATUS.vip.ink
                            : INK.primary,
                      }}
                    >
                      {n} {open.unit}
                      {min != null ? `, reorder at ${min}` : ""}
                    </span>,
                  ];
                })}
              />
              {open.shelf && (
                <p
                  className="m-0 mt-2 text-[12px]"
                  style={{ color: INK.caption }}
                >
                  Shelf {open.shelf}
                </p>
              )}
            </DetailCard>
            <DetailCard title="Last movements">
              {ledger()
                .filter((m) => m.sku === open.sku)
                .slice(0, 10)
                .map((m) => (
                  <div
                    key={m.id}
                    className="border-t py-2 text-[13px] first:border-t-0"
                    style={{
                      borderColor: SURFACE.line,
                      color: INK.primary,
                    }}
                  >
                    {fmtWhen(m.at)}: {m.store}, {m.kind.toLowerCase()}{" "}
                    <span style={NUM}>{Math.abs(m.qty)}</span>
                    {m.supplier ? ` from ${m.supplier}` : ""}
                    <span
                      className="block text-[12px]"
                      style={{ color: INK.caption }}
                    >
                      {m.by}
                      {m.reason ? `. ${m.reason}` : ""}
                    </span>
                  </div>
                ))}
              {!ledger().some((m) => m.sku === open.sku) && (
                <p className="m-0 text-[13px]" style={{ color: INK.caption }}>
                  No movements yet.
                </p>
              )}
            </DetailCard>
          </div>
        </Drawer>
      )}
    </div>
  );
}

// ── Suppliers
export function Suppliers({
  add,
  staffName,
  role,
}: {
  add: Add;
  staffName: string;
  role: string;
}) {
  const [, redraw] = useState(0);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const blank = { name: "", contact: "", phone: "", cat: "", terms: "" };
  const [f, setF] = useState(blank);
  const can = storeHouseStaff(staffName, role);
  useShortcuts({ n: () => can && setAdding(true) });
  const rows = suppliers().filter((s) =>
    has(`${s.name} ${s.contact} ${s.cat}`, q),
  );
  const open = suppliers().find((s) => s.id === openId);
  const orders = (s: Supplier) =>
    purchaseOrders().filter((p) => p.supplier === s.name);
  const save = () => {
    const r = addSupplier(staffName, role, f);
    if (typeof r === "string") {
      add({ type: "error", title: r });
      return;
    }
    add({ type: "success", title: `${r.name} added` });
    setAdding(false);
    setF(blank);
    redraw((n) => n + 1);
  };
  return (
    <div>
      <PageHead
        title="Suppliers"
        sub="Who the store house buys from. Purchase orders and deliveries name a supplier from this list; the payment terms set when Finance pays the bill."
        actions={
          can ? (
            <MainButton onClick={() => setAdding(true)}>
              <Plus size={16} />
              Add supplier
            </MainButton>
          ) : undefined
        }
      />
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search suppliers, contacts or what they supply"
      />
      <DataTable
        rows={rows}
        rowKey={(s) => s.id}
        rowLabel={(s) => s.name}
        onRow={(s) => setOpenId(s.id)}
        empty={{
          title: "No suppliers match",
          body: can
            ? "Try another search, or add a supplier."
            : "Try another search.",
        }}
        columns={[
          {
            label: "Supplier",
            cell: (s) => <Name main={s.name} sub={s.cat} />,
          },
          {
            label: "Contact",
            cell: (s) => s.contact || "Not set",
            phoneHide: true,
          },
          {
            label: "Phone",
            cell: (s) => <span style={NUM}>{s.phone || "Not set"}</span>,
            phoneHide: true,
          },
          {
            label: "Terms",
            cell: (s) =>
              s.terms ? (
                <StatusPill status="group" label={s.terms} />
              ) : (
                "Not set"
              ),
          },
          {
            label: "Orders",
            cell: (s) => <span style={NUM}>{orders(s).length}</span>,
            align: "right",
          },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={open.cat}
          title={open.name}
          onClose={() => setOpenId(undefined)}
        >
          <div className="space-y-4">
            <DetailCard title="Contact">
              <Facts
                rows={[
                  ["Person", open.contact || "Not set"],
                  ["Phone", open.phone || "Not set"],
                  [
                    "Terms",
                    open.terms
                      ? `${open.terms}, so bills are due ${termsDays(open.terms)} days after delivery`
                      : "Not set, so bills are due on delivery",
                  ],
                ]}
              />
            </DetailCard>
            <DetailCard title="Orders">
              {orders(open).length ? (
                <Facts
                  rows={orders(open).map((p) => [
                    `${p.id}, ${fmtWhen(p.at)}`,
                    <span style={NUM}>
                      {naira(p.total)}, {p.status.toLowerCase()}
                    </span>,
                  ])}
                />
              ) : (
                <p className="m-0 text-[13px]" style={{ color: INK.caption }}>
                  No orders yet.
                </p>
              )}
            </DetailCard>
          </div>
        </Drawer>
      )}
      {adding && (
        <Dialog
          title="Add supplier"
          onClose={() => setAdding(false)}
          footer={
            <>
              <PlainButton onClick={() => setAdding(false)}>Cancel</PlainButton>
              <MainButton onClick={save}>Add supplier</MainButton>
            </>
          }
        >
          <div className="space-y-4">
            {input("sp-name", "Company name", f.name, (v) =>
              setF({ ...f, name: v }),
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {input("sp-contact", "Contact person", f.contact, (v) =>
                setF({ ...f, contact: v }),
              )}
              {input("sp-phone", "Phone", f.phone, (v) =>
                setF({ ...f, phone: v }),
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {input("sp-cat", "What they supply", f.cat, (v) =>
                setF({ ...f, cat: v }),
              )}
              {input(
                "sp-terms",
                "Payment terms",
                f.terms,
                (v) => setF({ ...f, terms: v }),
                { hint: "For example Net 30" },
              )}
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ── Purchase orders
type POChip = "All" | POStatus;
const PO_CHIPS: POChip[] = [
  "All",
  "Waiting for approval",
  "Ordered",
  "Received",
  "Declined",
];
const PO_TONE: Record<POStatus, Tone> = {
  "Waiting for approval": "inspect",
  Ordered: "checkedIn",
  Received: "ready",
  Declined: "vip",
};

function POStatusCell({ p }: { p: PurchaseOrder }) {
  const a = approvalFor("Purchase", p.id);
  return a && a.status !== "Approved" && p.status !== "Received" ? (
    <ApprovalPill approval={a} compact />
  ) : (
    <StatusPill status={PO_TONE[p.status]} label={p.status} />
  );
}

export function PurchaseOrdersScreen({
  add,
  staffName,
  role,
}: {
  add: Add;
  staffName: string;
  role: string;
}) {
  useApprovalsLive();
  const [, redraw] = useState(0);
  const [chip, setChip] = useState<POChip>("All");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string>();
  const [raising, setRaising] = useState(false);
  const can = storeHouseStaff(staffName, role);
  const raise = () => items().length ? setRaising(true) : add({ type: "error", title: "Add the items you buy in Stores first" });
  useShortcuts({ n: () => can && raise() });
  const all = purchaseOrders();
  const rows = all.filter(
    (p) =>
      (chip === "All" || p.status === chip) && has(`${p.id} ${p.supplier}`, q),
  );
  const open = all.find((p) => p.id === openId);
  const receiveIt = (p: PurchaseOrder) => {
    const r = receivePO(p.id, staffName, role);
    add(
      r
        ? { type: "error", title: r }
        : {
            type: "success",
            title: `${p.id} received into the store house`,
            body: "Finance now sees the supplier's bill in Accounts payable.",
          },
    );
    redraw((n) => n + 1);
  };
  const ordered = all.filter((p) => p.status === "Ordered");
  return (
    <div>
      <PageHead
        title="Purchase orders"
        sub={`What the store house buys. Orders over ${naira(money().supervisorLimit)} wait for a manager's approval. Receiving an order puts every line into the store house.`}
        actions={
          can ? (
            <MainButton onClick={raise}>
              <Plus size={16} />
              New purchase order
            </MainButton>
          ) : undefined
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure
          label="Waiting for approval"
          value={String(
            all.filter((p) => p.status === "Waiting for approval").length,
          )}
          note="With a manager"
          tone="inspect"
          onClick={() => setChip("Waiting for approval")}
        />
        <Figure
          label="On order"
          value={String(ordered.length)}
          note={naira(ordered.reduce((n, p) => n + p.total, 0))}
          tone="checkedIn"
          onClick={() => setChip("Ordered")}
        />
        <Figure
          label="Received"
          value={String(all.filter((p) => p.status === "Received").length)}
          note="Into the store house"
          tone="ready"
          onClick={() => setChip("Received")}
        />
      </div>
      <FilterBar
        query={q}
        onQuery={setQ}
        placeholder="Search order number or supplier"
        chips={PO_CHIPS.map((c) => ({
          id: c,
          label: c,
          count:
            c === "All" ? all.length : all.filter((p) => p.status === c).length,
        }))}
        chip={chip}
        onChip={setChip}
      />
      <DataTable
        rows={rows}
        rowKey={(p) => p.id}
        rowLabel={(p) => `${p.id}, ${p.supplier}, ${p.status}`}
        onRow={(p) => setOpenId(p.id)}
        empty={{
          title:
            chip === "All" && !q ? "No purchase orders yet" : "No orders match",
          body:
            chip === "All" && !q && can
              ? "Use New purchase order to buy stock."
              : "Try another search or status.",
        }}
        columns={[
          {
            label: "Order",
            cell: (p) => <Name main={p.id} sub={fmtWhen(p.at)} />,
          },
          { label: "Supplier", cell: (p) => p.supplier },
          {
            label: "Items",
            cell: (p) => <span style={NUM}>{p.lines.length}</span>,
            align: "right",
            phoneHide: true,
          },
          {
            label: "Total",
            cell: (p) => <span style={NUM}>{naira(p.total)}</span>,
            align: "right",
          },
          { label: "Status", cell: (p) => <POStatusCell p={p} /> },
        ]}
      />
      {open && (
        <Drawer
          eyebrow={`${open.supplier} · raised by ${open.raisedBy}`}
          title={open.id}
          onClose={() => setOpenId(undefined)}
          footer={
            can && open.status === "Ordered" ? (
              <MainButton full onClick={() => receiveIt(open)}>
                Receive into the store house
              </MainButton>
            ) : undefined
          }
        >
          <div className="space-y-4">
            <DetailCard title="Lines">
              <Facts
                rows={[
                  ...open.lines.map(
                    (l) =>
                      [
                        `${l.qty} × ${item(l.sku)?.name ?? l.sku}`,
                        <span style={NUM}>{naira(l.qty * l.unitCost)}</span>,
                      ] as [string, React.ReactNode],
                  ),
                  ["Total", <b style={NUM}>{naira(open.total)}</b>],
                ]}
              />
            </DetailCard>
            <DetailCard title="Status">
              {approvalFor("Purchase", open.id) &&
              open.status !== "Received" ? (
                <ApprovalPill approval={approvalFor("Purchase", open.id)!} />
              ) : (
                <Facts
                  rows={[
                    [
                      "Status",
                      <StatusPill
                        status={PO_TONE[open.status]}
                        label={open.status}
                      />,
                    ],
                    ["Raised", fmtWhen(open.at)],
                    ...(open.receivedBy
                      ? [
                          [
                            "Received",
                            `${open.receivedBy}${open.receivedAt ? `, ${fmtWhen(open.receivedAt)}` : ""}`,
                          ] as [string, React.ReactNode],
                        ]
                      : []),
                  ]}
                />
              )}
            </DetailCard>
          </div>
        </Drawer>
      )}
      {raising && (
        <RaisePODialog
          add={add}
          staffName={staffName}
          role={role}
          onClose={() => {
            setRaising(false);
            redraw((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

function RaisePODialog({
  add,
  staffName,
  role,
  onClose,
}: {
  add: Add;
  staffName: string;
  role: string;
  onClose: () => void;
}) {
  const [supplier, setSupplier] = useState(suppliers()[0]?.name ?? "");
  const first = () => ({
    sku: items()[0].sku,
    qty: "",
    unitCost: String(items()[0].avgCost || ""),
  });
  const [lines, setLines] = useState<
    { sku: string; qty: string; unitCost: string }[]
  >([first()]);
  const parsed: POLine[] = lines.map((l) => ({
    sku: l.sku,
    qty: Number(l.qty || NaN),
    unitCost: Number(l.unitCost || NaN),
  }));
  const sum = parsed.reduce((n, l) => n + (l.qty * l.unitCost || 0), 0),
    limit = money().supervisorLimit;
  const set = (i: number, patch: Partial<(typeof lines)[number]>) =>
    setLines(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const save = () => {
    const r = raisePO(staffName, role, supplier, parsed);
    if (typeof r === "string") {
      add({ type: "error", title: r });
      return;
    }
    add({
      type: "success",
      title:
        r.status === "Ordered"
          ? `${r.id} ordered from ${r.supplier}`
          : `${r.id} is waiting for a manager's approval`,
    });
    onClose();
  };
  return (
    <Dialog
      title="New purchase order"
      onClose={onClose}
      wide
      footer={
        <>
          <PlainButton onClick={onClose}>Cancel</PlainButton>
          <MainButton onClick={save}>Raise order</MainButton>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Supplier" htmlFor="po-supplier">
          <select
            id="po-supplier"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            className={controlClass}
            style={controlStyle()}
          >
            {suppliers().map((s) => (
              <option key={s.id}>{s.name}</option>
            ))}
          </select>
        </Field>
        {lines.map((l, i) => (
          <div
            key={i}
            className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1fr_100px_130px_auto]"
          >
            <div className="col-span-2 sm:col-span-1">
              <Field label="Item" htmlFor={`po-item-${i}`}>
                <select
                  id={`po-item-${i}`}
                  value={l.sku}
                  onChange={(e) =>
                    set(i, {
                      sku: e.target.value,
                      unitCost: String(item(e.target.value)?.avgCost || ""),
                    })
                  }
                  className={controlClass}
                  style={controlStyle()}
                >
                  {items().map((it) => (
                    <option key={it.sku} value={it.sku}>
                      {it.cat}: {it.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {input(
              `po-qty-${i}`,
              "How many",
              l.qty,
              (v) => set(i, { qty: v }),
              { numeric: true },
            )}
            {input(
              `po-cost-${i}`,
              "Each (₦)",
              l.unitCost,
              (v) => set(i, { unitCost: v }),
              { numeric: true },
            )}
            <PlainButton
              aria-label={`Remove line ${i + 1}`}
              disabled={lines.length === 1}
              onClick={() => setLines(lines.filter((_, k) => k !== i))}
            >
              <Trash2 size={15} />
            </PlainButton>
          </div>
        ))}
        <PlainButton onClick={() => setLines([...lines, first()])}>
          <Plus size={15} />
          Add an item
        </PlainButton>
        <p
          className="m-0 text-[13px]"
          style={{ color: sum > limit ? STATUS.dirty.ink : INK.caption }}
        >
          Total <b style={NUM}>{naira(sum)}</b>.
          {sum > limit
            ? ` Over ${naira(limit)}, so it waits for a manager's approval.`
            : ""}
        </p>
      </div>
    </Dialog>
  );
}
