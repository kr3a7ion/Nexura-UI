import { readFileSync, readdirSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { hangPicture, keep, takePicture } from "./saved";

const DIR = new URL("./mock/", import.meta.url);
const files = readdirSync(DIR).filter(f => f.endsWith(".ts") && !f.endsWith(".test.ts"));
// Through JSON, as the browser stores it.
const save = () => JSON.parse(JSON.stringify(takePicture(false, 1).picture)) as ReturnType<typeof takePicture>["picture"];

beforeAll(async () => { for (const f of files) await import(`./mock/${f.slice(0, -3)}.ts`); }, 60_000);

describe("the saved hotel", () => {
  it("keeps every record, and nothing that can't be written down", () => {
    expect(takePicture(false).lost).toEqual([]);
    const before = save(); hangPicture(before);
    expect(save()).toEqual(before);
  });

  it("puts back dates, maps, sets, gaps and shared records", () => {
    const shared = { n: 1 }, list: unknown[] = [shared, new Date(5), new Map([["a", shared]]), new Set([2]), undefined, NaN], one: Record<string, unknown> = { shared };
    let count = 7; keep("t", { list, one, get count() { return count; }, set count(v) { count = v; } });
    const p = save(); list.length = 0; one.extra = 1; count = 0; hangPicture(p); keep("t", {});
    expect(list).toEqual([{ n: 1 }, new Date(5), new Map([["a", { n: 1 }]]), new Set([2]), undefined, NaN]);
    expect((list[2] as Map<string, unknown>).get("a")).toBe(list[0]);
    expect(one).toEqual({ shared: { n: 1 } }); expect(one.shared).toBe(list[0]); expect(count).toBe(7);
  });

  it("brings back a stay, its bill, and a request someone can still approve", async () => {
    const { STAYS, postCharge, balanceOf } = await import("./mock/frontOffice"), { voidOrAsk } = await import("./mock/hotel");
    const { approvalFor, decide } = await import("./mock/approvals"), { CHARGES } = await import("./mock/frontOffice");
    const s = STAYS[0]; postCharge(s.id, "Extras", "Party room", 90_000, 1, "Chioma Nwosu");
    const line = CHARGES[s.id].length - 1, owed = balanceOf(s);
    expect(voidOrAsk(s.id, line, "Chioma Nwosu", "Wrong room")).toBe("Asked");
    const p = save();
    STAYS.length = 0; delete CHARGES[s.id]; hangPicture(p);
    expect(balanceOf(STAYS[0])).toBe(owed);
    const a = approvalFor("Void", `${s.id}/${line}`)!;
    expect(decide(a.id, true, "Adaeze Okonkwo", "MGT")).toBeNull();
    expect(CHARGES[s.id][line].reversed).toBeTruthy();
    expect(balanceOf(STAYS[0])).toBeLessThan(owed);
  });

  it("keeps an item waiting on a bill tied to its request", async () => {
    const r = await import("./mock/restaurant"), { decide } = await import("./mock/approvals");
    r.seedDemoBills();
    const o = r.openOrders().find(x => x.lines.some(l => l.state !== "New" && l.state !== "Voided"))!, n = o.lines.find(l => l.state !== "New" && l.state !== "Voided")!.n;
    expect(r.compLine(o.id, n, "Biodun Adeyemi", "Cold food")).toBe("Asked");
    hangPicture(save());
    const line = () => r.order(o.id)!.lines.find(l => l.n === n)!;
    expect(decide(line().pending!.id, true, "Adaeze Okonkwo", "MGT")).toBeNull();
    expect(line().pending!.status).toBe("Approved"); expect(line().state).toBe("Comped");
  });

  // A new record file that forgets keep() would lose its records at the next refresh.
  it("knows every record file", () => {
    const NOT_RECORDS = ["restaurant.billHolds", "stores.billHolds", "notify.me", "notify.off", "notify.version", "messages.version", "roleAccess.version", "guardCompany.monthsOpen"];
    const missing = files.flatMap(f => {
      const s = readFileSync(new URL(f, DIR), "utf8"), kept = /^keep\(.*$/m.exec(s)?.[0] ?? "", name = f.slice(0, -3);
      const held = [...s.matchAll(/^(?:export )?let (\w+)|^(?:export )?const (\w+)[^=\n]*= (?:sample|kept)\b/gm)].map(m => m[1] ?? m[2]);
      return held.filter(v => !new RegExp(`\\b${v}\\b`).test(kept)).map(v => `${name}.${v}`).filter(v => !NOT_RECORDS.includes(v));
    });
    expect(missing).toEqual([]);
  });
});
