import { versionsOf } from "@/product/moveouts";
import { scoped } from "@/server/scoped";
import { pdf, type Person, upload } from "./helpers";
import { addCharge, addMoveout, addSpot, charge, moveout, sent } from "./made";

const versions = (ws: string, m: string) => versionsOf({ data: scoped(ws) }, m);
const one = new WeakMap<Person, Promise<string>>();
/** One move-out for each person, so the cases stay inside the trial. */
const mine = (p: Person) => { if (!one.has(p)) one.set(p, addMoveout(p, { home: "SECRET-A" })); return one.get(p)!; };

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/moveouts/[id]": { make: async (p) => `/api/moveouts/${await mine(p)}`, change: moveout({ home: "stolen" }) },
  "/api/moveouts/[id]/spots": { make: async (p) => `/api/moveouts/${await mine(p)}/spots`, change: { room: "x", name: "x" } },
  "/api/moveouts/[id]/charges": { make: async (p) => `/api/moveouts/${await mine(p)}/charges`, change: charge() },
  "/api/moveouts/[id]/send": { make: async (p) => `/api/moveouts/${await mine(p)}/send`, change: { on: "2026-12-05", how: "first", sure: true } },
  "/api/moveouts/[id]/statement": { make: async (p) => `/api/moveouts/${await mine(p)}/statement` },
  "/api/versions/[id]": { make: async (p) => { const { m } = await sent(p, { home: "SECRET-A" }); await p.ok("DELETE", `/api/moveouts/${m}/send`); return `/api/versions/${versions(p.ws, m)[0].id}`; } },
  "/api/spots/[id]": { make: async (p) => `/api/spots/${await addSpot(p, await mine(p), false)}`, change: { name: "stolen" } },
  "/api/spots/[id]/photo": { make: async (p) => `/api/spots/${await addSpot(p, await mine(p), false)}/photo` },
  "/api/charges/[id]": { make: async (p) => `/api/charges/${await addCharge(p, await mine(p), { kind: "other" }, false)}`, change: charge({ what: "stolen" }) },
  "/api/charges/[id]/receipt": { make: async (p) => `/api/charges/${await addCharge(p, await mine(p), { kind: "other" }, false)}/receipt` },
  "/api/photos/[id]": { make: async (p) => { const m = await mine(p); await addSpot(p, m); return `/api/photos/${(await p.ok("GET", `/api/moveouts/${m}`)).spots[0].before_file}`; } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/shared/[token]/statement", "/api/shared/[token]/photos/[photo]", "/api/contact"];
