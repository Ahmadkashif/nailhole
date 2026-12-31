import { setPhoto, sideOf } from "@/product/moveouts";
import type { SpotRow } from "@/product/types";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(async ({ ws, params, req }) => {
  ws.data.get<SpotRow>("spot", params.id, "That spot");
  const sent = await form(req), file = sent.get("file");
  if (!(file instanceof File)) throw new Oops(400, "Choose a photo first.");
  return { spot: await setPhoto(ws, params.id, sideOf(sent.get("side")), file) };
});
