import { expect, test } from "vitest";
import { states } from "@/engine/data/states";
import { hero, order } from "@/product/hero";
test("every state is on the home page, and both marks have a name", () => { expect([...order].sort()).toEqual(Object.keys(states).sort()); expect(hero.boxes).toHaveLength(2); });
