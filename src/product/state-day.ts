// Which day a countdown starts from, so it never shows a day too many.
import type { StateId } from "../engine/types.ts";
import { today } from "../server/zone.ts";

/** Each state's zone. Arizona gets Denver's, because the Navajo Nation there is an hour ahead of Phoenix in summer. */
const ZONES: Record<StateId, string> = { AZ: "America/Denver", DE: "America/New_York", IA: "America/Chicago", MD: "America/New_York", MN: "America/Chicago", MT: "America/Denver", PA: "America/New_York", VA: "America/New_York", VT: "America/New_York" };
const dayIn = (zone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());

/** The later of today in the workspace and today where the home is. */
export function countFrom(ws: { id: string }, state: StateId): string {
  const here = today(ws), there = dayIn(ZONES[state]);
  return there > here ? there : here;
}
/** The same for every state, for a form where the state can still change. */
export const countFromAll = (ws: { id: string }) => Object.fromEntries(Object.keys(ZONES).map((s) => [s, countFrom(ws, s as StateId)])) as Record<StateId, string>;
