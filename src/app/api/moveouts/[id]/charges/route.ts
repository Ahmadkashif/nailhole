import { addCharge } from "@/product/moveouts";
import { NewCharge } from "@/product/types";
import { api } from "@/server/api";

export const POST = api(async ({ ws, params, body }) => ({ charge: addCharge(ws, params.id, await body(NewCharge)) }));
