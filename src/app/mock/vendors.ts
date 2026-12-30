// Outside contractors Maintenance calls on (MX-07): who they are, their contract and its end date, the calls logged with
// them and the jobs handed to them. A job given to a vendor is an ordinary work order with the outside vendor as its
// technician, so it follows the same deadlines, verification and history as any other job.
import { keep } from "../saved";
import { BUSINESS_DATE, EMPTY_HOTEL } from "../constants";
import {
  VENDOR,
  addWorkOrder,
  now,
  updateWorkOrder,
  workOrder,
  type WOPriority,
} from "./maintenance";

export type Vendor = {
  id: string;
  company: string;
  cat: string;
  contact: string;
  phone: string;
  email: string;
  address: string;
  services: string;
  rateCard: string;
  sla: string;
  contractEnds: string;
  rating: number;
  jobsThisYear: number;
  avgResponse: string;
};
export type VendorCall = {
  id: string;
  vendor: string;
  at: Date;
  by: string;
  outcome: CallOutcome;
  note: string;
};
export type PastJob = {
  date: string;
  desc: string;
  amount: number;
  rating: number;
};
export const CALL_OUTCOMES = [
  "Resolved on the phone",
  "Visit booked",
  "Quote requested",
  "No answer",
] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

const LIST: Vendor[] = EMPTY_HOTEL
  ? []
  : [
      {
        id: "VND-001",
        company: "Airecon Nigeria Ltd",
        cat: "HVAC and refrigeration",
        contact: "Engr. Seun Adeyemi",
        phone: "+234 804 400 5000",
        email: "service@airecon.ng",
        address: "12 Industrial Road, Lagos",
        services: "AC installation, servicing, refrigerant supply",
        rateCard: "₦35,000 a visit, plus parts",
        sla: "4 h response, 24 h fix",
        contractEnds: "2026-12-31",
        rating: 4.5,
        jobsThisYear: 12,
        avgResponse: "3 h 20 m",
      },
      {
        id: "VND-002",
        company: "Mikano International",
        cat: "Generator and power",
        contact: "Mr. Femi Ola",
        phone: "+234 802 200 3000",
        email: "service@mikano.ng",
        address: "5 Aba Johnson Cres, Abuja",
        services:
          "Generator sales, servicing, fuel supply, yearly maintenance contract",
        rateCard: "₦180,000 a year",
        sla: "2 h response when critical, 8 h fix",
        contractEnds: "2027-06-30",
        rating: 4.8,
        jobsThisYear: 8,
        avgResponse: "1 h 45 m",
      },
      {
        id: "VND-003",
        company: "TechFix Services",
        cat: "General maintenance",
        contact: "Engr. Bayo Ike",
        phone: "+234 803 300 4000",
        email: "info@techfix.ng",
        address: "7 Murtala Way, Abuja",
        services: "Electrical, plumbing, civil works, welding, general repairs",
        rateCard: "₦15,000 an hour, labour",
        sla: "8 h response, 48 h fix",
        contractEnds: "2027-03-31",
        rating: 3.9,
        jobsThisYear: 34,
        avgResponse: "6 h 10 m",
      },
      {
        id: "VND-004",
        company: "Otis Nigeria",
        cat: "Lifts and escalators",
        contact: "Mrs. Amara Eze",
        phone: "+234 801 100 2000",
        email: "nigeria@otis.com",
        address: "10 Marina Street, Lagos",
        services:
          "Lift installation, yearly maintenance contract, emergency call-out",
        rateCard: "₦620,000 a year",
        sla: "1 h emergency response",
        contractEnds: "2027-09-30",
        rating: 4.7,
        jobsThisYear: 5,
        avgResponse: "55 m",
      },
      {
        id: "VND-005",
        company: "AquaTech Pool Services",
        cat: "Pool and water",
        contact: "Mr. Chidi Aneke",
        phone: "+234 805 500 6000",
        email: "aquatech@pool.ng",
        address: "3 Recreation Drive, Abuja",
        services: "Pool upkeep, chemical balance, pump repair",
        rateCard: "₦45,000 a month retainer",
        sla: "Same day",
        contractEnds: "2026-07-15",
        rating: 4.2,
        jobsThisYear: 18,
        avgResponse: "2 h 30 m",
      },
      {
        id: "VND-006",
        company: "Toyota Nigeria Limited",
        cat: "Vehicles",
        contact: "Mrs. Kemi James",
        phone: "+234 806 600 7000",
        email: "fleet@toyotanigeria.ng",
        address: "Toyota House, Victoria Island",
        services: "Fleet servicing, warranty repairs, spare parts",
        rateCard: "Service rates by model",
        sla: "Booked appointments",
        contractEnds: "2026-05-31",
        rating: 4.6,
        jobsThisYear: 7,
        avgResponse: "Booked",
      },
    ];
const PAST: Record<string, PastJob[]> = EMPTY_HOTEL
  ? {}
  : {
      "VND-001": [
        {
          date: "24 Jun 2026",
          desc: "AC service, room 207 compressor",
          amount: 85000,
          rating: 5,
        },
        {
          date: "10 May 2026",
          desc: "Refrigerant recharge, main AC",
          amount: 45000,
          rating: 4,
        },
      ],
      "VND-002": [
        {
          date: "15 May 2026",
          desc: "Generator oil and filter change",
          amount: 35000,
          rating: 5,
        },
      ],
      "VND-003": [
        {
          date: "22 Jun 2026",
          desc: "Lobby electrical fault",
          amount: 28000,
          rating: 4,
        },
      ],
    };
const CALLS: VendorCall[] = [];
const JOBS: Record<string, string[]> = {}; // vendor → work orders handed to them here
let callSeq = 0;

export const vendors = () => LIST;
export const vendor = (id: string) => LIST.find((v) => v.id === id);
export const pastJobs = (id: string) => PAST[id] ?? [];
export const callsWith = (id: string) => CALLS.filter((c) => c.vendor === id);
export const jobsWith = (id: string) =>
  (JOBS[id] ?? []).map(workOrder).filter(Boolean);

/** Days until the contract ends (negative once it has ended), counted from the business date. */
export const daysLeft = (v: Vendor) =>
  Math.round(
    (new Date(`${v.contractEnds}T00:00:00`).getTime() -
      new Date(BUSINESS_DATE).setHours(0, 0, 0, 0)) /
      86400000,
  );
/** Ended, renew within 60 days, or in force. */
export const RENEW_WITHIN = 60;
export const contractState = (
  v: Vendor,
): "Ended" | "Renew soon" | "In force" => {
  const d = daysLeft(v);
  return d < 0 ? "Ended" : d <= RENEW_WITHIN ? "Renew soon" : "In force";
};
export const contractEndLabel = (v: Vendor) =>
  new Date(`${v.contractEnds}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

/** Adds a contractor. Its rate card, service terms and rating fill in as Maintenance works with them. */
export const addVendor = (v: Pick<Vendor, "company" | "cat" | "contact" | "phone" | "email" | "services" | "contractEnds">): string | null => {
  const company = v.company.trim();
  if (!company) return "Enter the company's name.";
  if (LIST.some((x) => x.company.toLowerCase() === company.toLowerCase())) return `${company} is already on the list.`;
  if (!v.cat.trim()) return "Say what they do, for example Plumbing.";
  if (v.phone.replace(/\D/g, "").length < 7) return "Enter a phone number.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.contractEnds)) return "Choose the day the contract ends.";
  const last = Math.max(0, ...LIST.map((x) => Number(x.id.slice(4))));
  LIST.push({
    id: `VND-${String(last + 1).padStart(3, "0")}`, company, cat: v.cat.trim(), contact: v.contact.trim() || company, phone: v.phone.trim(), email: v.email.trim(),
    address: "Not given", services: v.services.trim() || v.cat.trim(), rateCard: "Not given", sla: "Not agreed", contractEnds: v.contractEnds, rating: 0, jobsThisYear: 0, avgResponse: "No jobs yet",
  });
  return null;
};

/** A call to the vendor, with what came of it. A note is needed unless nobody answered. */
export const logCall = (
  id: string,
  outcome: CallOutcome,
  note: string,
  by: string,
): VendorCall | string => {
  if (!vendor(id)) return "There is no such vendor.";
  if (!CALL_OUTCOMES.includes(outcome)) return "Choose what came of the call.";
  if (outcome !== "No answer" && note.trim().length < 3)
    return "Write what was agreed on the call.";
  const c: VendorCall = {
    id: `CALL-${String(++callSeq).padStart(4, "0")}`,
    vendor: id,
    at: now(),
    by,
    outcome,
    note: note.trim(),
  };
  CALLS.unshift(c);
  return c;
};

/** Hands a job to the vendor: a work order assigned to the outside vendor, raised in the name of the person doing it.
 *  A vendor whose contract has ended can't be given work until it is renewed. */
export const handToVendor = (
  id: string,
  job: { title: string; location: string; priority: WOPriority },
  by: string,
) => {
  const v = vendor(id);
  if (!v) return "There is no such vendor.";
  if (contractState(v) === "Ended")
    return `${v.company}'s contract ended on ${contractEndLabel(v)}. Renew it before giving them work.`;
  if (job.title.trim().length < 3) return "Say what the job is.";
  if (!job.location.trim()) return "Say where the job is.";
  const w = addWorkOrder({
    title: job.title.trim(),
    location: job.location.trim(),
    cat: "General",
    priority: job.priority,
    reportedBy: by,
    desc: `Handed to ${v.company} (${v.contact}, ${v.phone}).`,
  });
  updateWorkOrder(
    w.id,
    { status: "Assigned", tech: VENDOR },
    { event: "Assigned", by, note: `Given to ${v.company}.` },
  );
  (JOBS[id] ??= []).unshift(w.id);
  return w;
};

keep("vendors", { LIST, PAST, CALLS, JOBS, get callSeq() { return callSeq; }, set callSeq(v) { callSeq = v; } });
