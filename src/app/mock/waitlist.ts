// Guests waiting for a room of a type that is full. The Waitlist screen owns them; Suite Home counts them.
import { keep } from "../saved";
import { kept } from "../suite/useKept";

export type WLEntry = {
  id: string; guest: string; phone: string; email: string;
  type: string; dates: string; waitDays: number; priority: number;
  source: string; notes: string;
  contacted: boolean; contactedAt: string | null;
  availMatch: boolean;
};

export const WAITLIST = kept<WLEntry>([
  { id:"WL-018", guest:"Amara Nwosu",   phone:"+234 802 111 2233", email:"amara@nwosu.ng",   type:"Suite",    dates:"6–9 May", waitDays:2, priority:1, source:"Phone",    notes:"VIP — CEO of Nwosu Group. Prefers high floor.",              contacted:false, contactedAt:null,          availMatch:true  },
  { id:"WL-017", guest:"Kunle Badmus",  phone:"+234 803 445 6677", email:"kunle@badmus.com",  type:"Deluxe",   dates:"5–7 May", waitDays:3, priority:2, source:"Walk-in",  notes:"Travelling with spouse. Needs connecting rooms if possible.", contacted:true,  contactedAt:"Today 09:14", availMatch:false },
  { id:"WL-016", guest:"Sade Oladipo",  phone:"+234 809 900 1122", email:"sade@gmail.com",    type:"Standard", dates:"5 May",    waitDays:1, priority:3, source:"Online",   notes:"",                                                           contacted:false, contactedAt:null,          availMatch:false },
  { id:"WL-015", guest:"Emeka Obi",   phone:"+234 706 334 5566", email:"emeka@nwosu.ng",    type:"Deluxe",   dates:"14–16 May",   waitDays:5, priority:4, source:"Referral", notes:"Referred by GRP-001.",                                       contacted:true,  contactedAt:"Yesterday",   availMatch:false },
  { id:"WL-014", guest:"Funke Abosede", phone:"+234 812 667 8899", email:"funke@abosede.ng",  type:"Standard", dates:"13–15 May",   waitDays:6, priority:5, source:"Phone",    notes:"Requested ground-floor room.",                               contacted:false, contactedAt:null,          availMatch:false },
]);

keep("waitlist", { WAITLIST });
