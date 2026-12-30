import { useState } from "react";
import { sample } from "../constants";

/** A list one screen owns that must outlive the screen: the sample hotel's records, or nothing in a new hotel. */
export type Kept<T> = { value: T[] };
export const kept = <T,>(demo: T[]): Kept<T> => ({ value: sample(demo) });

/** Like useState, but leaving the screen and coming back finds the list as it was left. */
export function useKept<T>(store: Kept<T>) {
  const [value, setValue] = useState(store.value);
  const set = (next: T[] | ((prev: T[]) => T[])) => {
    store.value = typeof next === "function" ? next(store.value) : next;
    setValue(store.value);
  };
  return [value, set] as const;
}
