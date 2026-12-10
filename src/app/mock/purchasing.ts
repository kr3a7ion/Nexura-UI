// Purchasing on the shared item list (PRD D5): the store house's suppliers, and (D3 of the plan) its purchase orders.
import { SUPPLIERS_DATA } from "../constants";

export type Supplier = { id: string; name: string; contact: string; phone: string; cat: string; terms: string };
const SUPPLIERS: Supplier[] = SUPPLIERS_DATA.map(s => ({ id: s.id, name: s.company, contact: s.contact, phone: s.phone, cat: s.cat, terms: s.terms }));
export const suppliers = () => SUPPLIERS;
