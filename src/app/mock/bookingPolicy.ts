// The hotel's booking terms, set in Front Office Setup: the deposit asked for at check-in, and what a cancellation or a
// no-show costs. Check-In, Walk-In and Cancellation all read them here, so a change applies everywhere at once.
import { keep } from "../saved";
export type BookingPolicy = {
  /** Nights paid up front before keys are issued. */ depositNights: number;
  /** Walk-ins pay the whole stay up front. */ walkInFull: boolean;
  /** Hours before check-in until which cancelling is free. */ freeHours: number;
  /** Cancellation fee after that, as a share of the first night's rate. */ feePct: number;
  /** Fee for leaving early, as a share of one night's rate. The unused nights come off the bill. */ earlyPct: number;
  /** No-show fee, as a share of the first night's rate. */ noShowPct: number;
};
const DEFAULTS: BookingPolicy = { depositNights: 1, walkInFull: true, freeHours: 48, feePct: 50, noShowPct: 100, earlyPct: 50 };
const POLICY: Partial<BookingPolicy> = {}; // only what the hotel changed
export const bookingPolicy = (): Readonly<BookingPolicy> => ({ ...DEFAULTS, ...POLICY });
export const setBookingPolicy = (patch: Partial<BookingPolicy>) => { Object.assign(POLICY, patch); };

keep("bookingPolicy", { POLICY });
