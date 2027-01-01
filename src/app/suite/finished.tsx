// The last page of a check-in and of a check-out: the stay pass, what the desk still has to hand over, and the money.
// Check-In, Walk-In and Check-Out all end here. Everything is read from the records, so a refresh shows the same page.
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Brush, Check, CircleCheck, CreditCard, Eye, EyeOff, FileText, KeyRound, LogOut, Mail, PackageCheck, Printer, ReceiptText, Ticket, type LucideIcon } from "lucide-react";
import { PROPERTY_PROFILE, display } from "../constants";
import { INK, STATUS, SURFACE, type Status } from "../tokens";
import { ARRIVALS, CHARGES, STAYS, balanceOf, checkoutGuests, discountParts, endedStays, owedInAll } from "../mock/frontOffice";
import { activeKeysFor, checkOutRecord, keysFor } from "../mock/access";
import { guestLinkUrl, linkOf } from "../mock/guestLinks";
import { planOf } from "../mock/guestServices";
import { accounts } from "../mock/finance";
import { FOUND_ITEMS, hkRooms } from "../mock/housekeeping";
import { invoices, receiptsFor } from "../mock/invoices";
import { byMethod, checkInRecord, clock, guestsWord, lastReceipt, legOf, signedWhere, type PaperKind } from "../mock/papers";
import { vatLabel } from "../mock/tax";
import { QrCode } from "./codes";
import { Initials, NUM, StatusPill } from "./glass";
import { MainButton, PageHead, Panel, PlainButton } from "./kit";
import { useNav, useOpens } from "./opens";
import { emailPaper, openPaper, openPapers, usePapersDone } from "./Paper";
import { StayPass, dayShort } from "./stayPass";
import { BillToDrawer } from "./BillToDrawer";
import { BillApprovals } from "./BillApprovals";

const naira = (n: number) => `${n < 0 ? "−" : ""}₦${Math.abs(n).toLocaleString("en-NG")}`;
/** The finish button sits at the bottom of a long page: start this page, and the next guest, at the top. */
const useFromTop = () => useEffect(() => {
  const top = () => document.querySelector("[data-suite-content]")?.scrollTo(0, 0);
  top(); return top;
}, []);
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const Heading = ({ children }: { children: ReactNode }) => <span className="inline-flex items-center gap-2.5"><CircleCheck size={24} className="flex-none" style={{ color: STATUS.ready.ink }} />{children}</span>;
const Done = ({ children }: { children: string }) => <span className="inline-flex h-[22px] flex-none items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold" style={{ backgroundColor: STATUS.ready.pill, color: STATUS.ready.ink }}><Check size={13} />{children}</span>;
const Line = ({ k, v, strong }: { k: string; v: string; strong?: boolean }) =>
  <div className={`flex justify-between gap-3 py-1.5 text-[13px] ${strong ? "mt-1 border-t pt-2.5 font-semibold" : ""}`} style={{ borderColor: SURFACE.line, color: INK.primary }}><dt style={{ color: strong ? INK.primary : INK.secondary }}>{k}</dt><dd className="m-0 text-right font-semibold" style={NUM}>{v}</dd></div>;
const LinkButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) =>
  <button type="button" onClick={onClick} className="inline-flex h-8 items-center gap-1 text-[13px] font-semibold hover:underline" style={{ color: STATUS.checkedIn.ink }}>{children}</button>;

function Task({ icon: Icon, tone, title, note, children }: { icon: LucideIcon; tone: Status; title: string; note: string; children?: ReactNode }) {
  return <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t py-3 first:border-t-0" style={{ borderColor: SURFACE.line }}>
    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[10px]" style={{ backgroundColor: STATUS[tone].pill, color: STATUS[tone].ink }}><Icon size={18} /></span>
    <div className="min-w-[180px] flex-1"><p className="m-0 text-[13px] font-semibold" style={{ color: INK.primary }}>{title}</p><p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>{note}</p></div>
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </li>;
}
/** Print and email for one paper. The tick means it was sent to the printer or the mail app from this page. */
function PaperButtons({ kind, id }: { kind: PaperKind; id: string }) {
  const done = usePapersDone()(kind, id);
  return <>{(done.printed || done.emailed) && <Done>{done.printed ? "Print opened" : "Email opened"}</Done>}
    <PlainButton onClick={() => openPaper(kind, id)}><Printer size={15} />Print</PlainButton>
    <PlainButton onClick={() => emailPaper(kind, id)}><Mail size={15} />Email</PlainButton></>;
}
const NextUp = ({ label, name, note, pill, children }: { label: string; name: string; note: string; pill?: ReactNode; children: ReactNode }) =>
  <Panel label={label} className="mt-5"><div className="flex flex-wrap items-center gap-x-4 gap-y-2.5"><span className="text-[12px] font-semibold" style={{ color: INK.caption }}>{label}</span><Initials text={name.split(/\s+/).map(w => w[0]).slice(0, 2).join("")} size={36} />
    <p className="m-0 min-w-[160px] flex-1 text-[13px]" style={{ color: INK.secondary }}><b className="font-semibold" style={{ color: INK.primary }}>{name}</b> · {note}</p>{pill}{children}</div></Panel>;

export function FinishedCheckIn({ stayId, onNext, nextLabel = "Next guest" }: { stayId: string; /** Given a booking when the desk picked who is next. */ onNext: (bookingId?: string) => void; nextLabel?: string }) {
  useFromTop();
  const nav = useNav(), opens = useOpens(), done = usePapersDone();
  const [codeShown, setCodeShown] = useState(false), [codeSeen, setCodeSeen] = useState(false), [cardsGiven, setCardsGiven] = useState(false);
  const stay = STAYS.find(s => s.id === stayId), leg = legOf(stayId); if (!stay || !leg) return null;
  const came = checkInRecord(stayId), keys = activeKeysFor(stayId), cards = keys.filter(k => k.kind === "Card"), code = keys.find(k => k.kind === "Passcode")?.code;
  const link = linkOf(stayId), receipt = lastReceipt(stayId), money = receipt ? receiptsFor(stayId).at(-1) : undefined, total = owedInAll(stayId), left = balanceOf(stay);
  const sides = CHARGES[stayId]?.filter(c => !c.reversed && !c.movedTo) ?? [], off = discountParts(stayId), room = sides.filter(c => c.cat === "Room").reduce((n, c) => n + c.amount, 0);
  const extras = sides.filter(c => c.cat !== "Room" && c.cat !== "Discount").reduce((n, c) => n + c.amount, 0), vat = total - room - extras + off.net;
  const printed = (kind: PaperKind, id: string) => { const d = done(kind, id); return d.printed || d.emailed; };
  const toDo = [...(cards.length ? [cardsGiven] : []), ...(code ? [codeSeen] : []), printed("registration", stayId), ...(receipt ? [printed("receipt", receipt)] : [])].filter(x => !x).length;
  const showCode = (on: boolean) => { setCodeShown(on); if (on) setCodeSeen(true); };
  const stops = `${dayShort(leg.to.day)}, ${stay.checkoutTime}`, next = ARRIVALS.find(a => a.id !== stayId), share = total > 0 ? Math.min(100, Math.round(stay.paid / total * 100)) : 100;
  return <div>
    <PageHead title={<Heading>{stay.guest} is checked in</Heading>} sub={`${stayId}${came ? ` · checked in ${clock(came.at)} by ${came.by}` : ""}`} actions={<>
      <PlainButton onClick={() => onNext()}>{nextLabel}<ArrowRight size={15} /></PlainButton>
      <MainButton onClick={() => openPapers([{ kind: "registration", id: stayId }, ...(receipt ? [{ kind: "receipt" as const, id: receipt }] : [])])}><Printer size={15} />{receipt ? "Print both papers" : "Print registration card"}</MainButton></>} />
    <BillApprovals stayId={stayId} />
    <StayPass hotel={PROPERTY_PROFILE.name} strip={`Stay pass · ${stayId}`} leg={leg}
      facts={[["Guest", stay.guest], ["Guests", guestsWord(stay.details ?? {}) || "Not recorded"], ["Meals", planOf(stayId).plan], ["Request", stay.details?.requests || "None"]]}
      stub={<>
        {code && <><div className="flex items-center justify-between"><span className="text-[12px]" style={{ color: INK.caption }}>Door code</span>
          <LinkButton onClick={() => showCode(!codeShown)}>{codeShown ? <><EyeOff size={14} />Hide</> : <><Eye size={14} />Show</>}</LinkButton></div>
          <p className="m-0 text-[30px] font-bold leading-[38px]" style={{ fontFamily: display, letterSpacing: "0.1em", ...NUM }} aria-label={codeShown ? `Door code ${code}` : "Door code hidden"}>{codeShown ? code.replace(/(\d{3})(?=\d)/g, "$1 ") : code.replace(/\d/g, "•")}</p></>}
        <p className="m-0 mt-1 flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: STATUS.ready.ink }}><CreditCard size={15} />{cards.length ? `${plural(cards.length, "key card")} working` : "Door code only, no key card"}</p>
        <p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>{keys.length > 1 ? "They stop" : "It stops"} {stops}</p>
        {link && <div className="mt-3.5 flex items-center gap-3 border-t pt-3.5" style={{ borderColor: SURFACE.line }}><span className="rounded-lg border bg-white p-1" style={{ borderColor: SURFACE.line }}><QrCode text={guestLinkUrl(link.token)} size={84} label="Opens the guest's own page" /></span>
          <div><p className="m-0 text-[13px] font-semibold">Guest's own page</p><p className="m-0 mt-0.5 text-[12px]" style={{ color: INK.caption }}>They scan it to see the bill and ask for things.</p></div></div>}
      </>} />
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Panel title="Hand over at the desk" actions={toDo ? <StatusPill status="dirty" label={`${toDo} left`} /> : <StatusPill status="ready" label="All done" />}>
        <ul className="m-0 list-none p-0">
          {cards.length > 0 && <Task icon={CreditCard} tone="ready" title={`Key card${cards.length > 1 ? "s" : ""} for room ${stay.room}`} note={`${cards.map(c => `Card ${c.serial}`).join(", ")}, encoded ${clock(cards[0].issuedAt)}`}>{cardsGiven ? <Done>Given</Done> : <PlainButton onClick={() => setCardsGiven(true)}><Check size={15} />Mark as given</PlainButton>}</Task>}
          {code && <Task icon={KeyRound} tone="ready" title="Show the guest their door code" note="Turn the screen to the guest. It is never printed.">{codeSeen ? <Done>Shown</Done> : <PlainButton onClick={() => showCode(true)}><Eye size={15} />Show the code</PlainButton>}</Task>}
          <Task icon={FileText} tone="checkedIn" title="Registration card" note={stay.details?.signature?.drawing ? `Signed ${signedWhere(stay.details.signature.method)} at ${clock(stay.details.signature.at)}. Print one copy for the file.` : "Print it, let the guest sign it and keep it for the file."}><PaperButtons kind="registration" id={stayId} /></Task>
          {receipt && money && <Task icon={ReceiptText} tone="checkedIn" title={`Receipt ${receipt}, ${naira(money.amount)}`} note={`Paid by ${byMethod(money.method)}.`}><PaperButtons kind="receipt" id={receipt} /></Task>}
          <Task icon={Ticket} tone="group" title="Stay pass for the guest's pocket" note="If they want one: the dates and the code for their own page, without the room number."><PaperButtons kind="pass" id={stayId} /></Task>
        </ul>
      </Panel>
      <Panel title="Bill" actions={nav && opens("folio") && <LinkButton onClick={() => nav("folio", "Folio Management", stayId)}>Open the bill</LinkButton>}>
        <div className="flex items-end justify-between gap-3"><div><p className="m-0 text-[12px]" style={{ color: INK.caption }}>{left > 0 ? "Left to pay at check-out" : "Nothing left to pay"}</p><p className="m-0 text-[28px] font-extrabold leading-9" style={{ fontFamily: display, color: INK.primary, ...NUM }}>{naira(Math.max(0, left))}</p></div>
          <StatusPill status={stay.paid > 0 ? "ready" : "dirty"} label={left <= 0 ? "Paid in full" : stay.paid > 0 ? `${share}% paid` : "Nothing paid yet"} /></div>
        <div className="mb-2.5 mt-3 h-2 overflow-hidden rounded-full" style={{ backgroundColor: SURFACE.line }} aria-hidden="true"><i className="block h-full" style={{ width: `${share}%`, backgroundImage: STATUS.ready.bar }} /></div>
        <dl className="m-0"><Line k={`Room, ${plural(stay.nights, "night")}`} v={naira(room)} />{extras > 0 && <Line k="Extras" v={naira(extras)} />}{off.net > 0 && <Line k="Discount" v={naira(-off.net)} />}<Line k={vatLabel()} v={naira(vat)} /><Line k="Total" v={naira(total)} strong /><Line k="Paid so far" v={naira(-stay.paid)} /></dl>
      </Panel>
    </div>
    {next && <NextUp label="Next to arrive" name={next.guest} note={`${next.type}, ${plural(next.nights, "night")}${next.eta ? `, due ${next.eta}` : ""}`} pill={!next.room && <StatusPill status="dirty" label="No room yet" />}><PlainButton onClick={() => onNext(next.id)}>Check in</PlainButton></NextUp>}
  </div>;
}

/** What a stay came to, by department, in the order a guest thinks of it. */
const KINDS: [string, string[]][] = [["Room", ["Room"]], ["Restaurant and room service", ["Restaurant"]], ["Bar and minibar", ["Bar"]], ["Laundry", ["Laundry"]]];

export function FinishedCheckOut({ stayId, visits, onNext, onBillTo }: { stayId: string; visits: number; onNext: (stayId?: string) => void; onBillTo: (to: string) => void }) {
  useFromTop();
  const nav = useNav(), opens = useOpens(), [billTo, setBillTo] = useState(false);
  const stay = endedStays().find(s => s.id === stayId), leg = legOf(stayId), invoice = invoices().find(i => i.booking === stayId); if (!stay || !leg) return null;
  const gone = checkOutRecord(stayId), receipts = receiptsFor(stayId), last = receipts.at(-1), room = hkRooms().find(r => r.id === stay.room);
  const cards = keysFor(stayId).filter(k => k.kind === "Card"), items = FOUND_ITEMS.filter(i => i.guestRes === stayId && (i.status === "Held" || i.status === "Claimed"));
  // Lines a company pays have left the guest's bill for the company's account, but they are still what this stay came to.
  const company = accounts().find(a => (CHARGES[stayId] ?? []).some(c => c.movedTo === a.id && !c.reversed));
  const lines = (CHARGES[stayId] ?? []).filter(c => !c.reversed && (!c.movedTo || c.movedTo === company?.id) && c.cat !== "Discount"), off = discountParts(stayId), known = KINDS.flatMap(([, cats]) => cats);
  const sum = (f: (cat: string) => boolean) => lines.filter(c => f(c.cat)).reduce((n, c) => n + c.amount, 0);
  const total = owedInAll(stayId) + lines.filter(c => c.movedTo).reduce((n, c) => n + c.amount + c.tax, 0), vat = total - sum(() => true) + off.net, received = receipts.reduce((n, r) => n + r.amount, 0), left = company ? Math.max(0, total - received) : invoice?.balance ?? 0;
  const toLeave = checkoutGuests().filter(g => g.dueToday), next = toLeave[0], nextDue = next && STAYS.find(s => s.id === next.id), arriving = ARRIVALS.find(a => a.room === stay.room);
  return <div>
    <PageHead title={<Heading>{stay.guest} has checked out</Heading>} sub={`${stayId}${gone ? ` · checked out ${clock(gone.at)} by ${gone.by}` : ""}`} actions={<>
      <PlainButton onClick={() => onNext(next?.id)}>{next ? "Next guest leaving" : "Back to guests in house"}<ArrowRight size={15} /></PlainButton>
      <MainButton onClick={() => openPapers([...(last ? [{ kind: "receipt" as const, id: last.id }] : []), { kind: "bill", id: stayId }])}><Printer size={15} />{last ? "Print receipt and invoice" : "Print the invoice"}</MainButton></>} />
    <BillApprovals stayId={stayId} />
    <StayPass hotel={PROPERTY_PROFILE.name} strip={`Stay closed · ${stayId}`} leg={leg} facts={[["Guest", stay.guest], ["Stays with us", String(visits)], ["Invoice", invoice?.id ?? "None"], ["Keys", "All stopped"]]}
      stub={<><div className="flex items-center justify-between gap-2"><span className="text-[12px]" style={{ color: INK.caption }}>{left <= 0 ? "Paid in full" : company ? `${company.name} pays` : "Left on the bill"}</span><StatusPill status={left > 0 ? "dirty" : "ready"} label={left > 0 && company ? "On account" : `${naira(Math.max(0, left))} left`} /></div>
        <p className="m-0 text-[32px] font-extrabold leading-10" style={{ fontFamily: display, ...NUM }}>{naira(left > 0 ? left : total)}</p>
        <dl className="m-0 mt-2 border-t pt-2" style={{ borderColor: SURFACE.line }}>{receipts.map(r => <Line key={r.id} k={`${r.at}, ${byMethod(r.method)}`} v={naira(r.amount)} />)}{last?.ref && <Line k="Reference" v={last.ref} />}</dl></>} />
    <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Panel title="What happened next">
        <ul className="m-0 list-none p-0">
          <Task icon={Brush} tone="dirty" title={`Room ${stay.room} is with Housekeeping`} note={`${room?.hkSt === "Dirty" ? "Marked dirty, waiting to be cleaned" : `Now ${room?.hkSt.toLowerCase() ?? "on their board"}`}. ${arriving ? `${arriving.guest} arrives today${arriving.eta ? `, ${arriving.eta}` : ""}.` : "No guest is due in it today."}`}>{nav && opens("hk-board") && <PlainButton onClick={() => nav("hk-board", "Housekeeping Board")}>Open the board</PlainButton>}</Task>
          <Task icon={KeyRound} tone="ready" title="Keys stopped" note={`${cards.length ? `${cards.map(c => `Card ${c.serial}`).join(", ")} ${cards.length > 1 ? "are" : "is"} back. ` : ""}The door code no longer opens the room.`}><Done>Done</Done></Task>
          {items.map(i => <Task key={i.id} icon={PackageCheck} tone={i.status === "Held" ? "dirty" : "ready"} title={i.status === "Held" ? `Still held for the guest: ${i.desc}` : `${i.desc} handed over`} note={i.status === "Held" ? `Kept in ${i.storage}, ${i.id}. Give it back or arrange to send it.` : `From ${i.storage}.`}>{i.status === "Held" ? nav && opens("lost-found") && <PlainButton onClick={() => nav("lost-found", "Lost & Found")}>Open Lost & Found</PlainButton> : <Done>Done</Done>}</Task>)}
          {receipts.map(r => <Task key={r.id} icon={ReceiptText} tone="checkedIn" title={`Receipt ${r.id}, ${naira(r.amount)}`} note={`${r.at}, paid by ${byMethod(r.method)}.`}><PaperButtons kind="receipt" id={r.id} /></Task>)}
          <Task icon={FileText} tone="checkedIn" title={`Invoice ${invoice?.id ?? ""}`} note={`Made out to ${stay.details?.company || stay.guest}.`}><PaperButtons kind="bill" id={stayId} /><PlainButton onClick={() => setBillTo(true)}>Bill to a company</PlainButton></Task>
        </ul>
      </Panel>
      <Panel title="What the stay came to" actions={<LinkButton onClick={() => openPaper("bill", stayId)}>Open the invoice</LinkButton>}>
        <dl className="m-0">{[...KINDS.map(([k, cats]) => [k, sum(c => cats.includes(c))] as const), ["Other", sum(c => !known.includes(c))] as const].filter(([, n]) => n !== 0).map(([k, n]) => <Line key={k} k={k} v={naira(n)} />)}
          {off.net > 0 && <Line k="Discount" v={naira(-off.net)} />}<Line k={vatLabel()} v={naira(vat)} /><Line k="Total" v={naira(total)} strong /></dl>
      </Panel>
    </div>
    {next && nextDue && <NextUp label={`${toLeave.length} still to leave today`} name={next.guest} note={`room ${next.room}, by ${nextDue.checkoutTime}`} pill={balanceOf(nextDue) > 0 ? <StatusPill status="dirty" label={`${naira(balanceOf(nextDue))} to pay`} /> : <StatusPill status="ready" label="Nothing to pay" />}><PlainButton onClick={() => onNext(next.id)}><LogOut size={15} />Check out</PlainButton></NextUp>}
    {billTo && <BillToDrawer booking={stayId} guest={stay.guest} details={stay.details} onClose={() => setBillTo(false)} onSaved={onBillTo} />}
  </div>;
}
