import { states } from "../engine/data/states.ts";
import type { StateId } from "../engine/types.ts";
import found from "./hero.json" with { type: "json" };
/** What our own photo check found in the picture on the home page. A test runs it again and compares. */
export const hero = found;
export const order = (Object.keys(states) as StateId[]).sort((a, b) => states[a].days - states[b].days || states[a].name.localeCompare(states[b].name));
