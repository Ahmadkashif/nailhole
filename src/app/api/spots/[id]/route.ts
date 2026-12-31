import { changeSpot, removeSpot } from "@/product/moveouts";
import { SpotChange } from "@/product/types";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => ({ spot: changeSpot(ws, params.id, await body(SpotChange)) }));
export const DELETE = api(({ ws, params }) => removeSpot(ws, params.id));
