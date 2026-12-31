import { setReceipt } from "@/product/moveouts";
import type { ChargeRow } from "@/product/types";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(async ({ ws, params, req }) => {
  ws.data.get<ChargeRow>("charge", params.id, "That charge");
  const file = (await form(req)).get("file");
  if (!(file instanceof File)) throw new Oops(400, "Choose a file first.");
  return { charge: await setReceipt(ws, params.id, file) };
});
