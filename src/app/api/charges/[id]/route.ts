import { approve, changeCharge, removeCharge } from "@/product/moveouts";
import { Approve, NewCharge } from "@/product/types";
import { api } from "@/server/api";

export const PUT = api(async ({ ws, params, body }) => {
  ws.data.get("charge", params.id, "That charge");
  return { charge: approve(ws, params.id, (await body(Approve)).approved) };
});
export const PATCH = api(async ({ ws, params, body }) => ({ charge: changeCharge(ws, params.id, await body(NewCharge)) }));
export const DELETE = api(({ ws, params }) => removeCharge(ws, params.id));
