import { setPhoto, sideOf } from "@/product/moveouts";
import { asJpeg } from "@/product/photo-file";
import { check } from "@/product/pictures";
import type { SpotRow } from "@/product/types";
import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";

export const POST = api(async ({ ws, params, req }) => {
  ws.data.get<SpotRow>("spot", params.id, "That spot");
  const sent = await form(req), file = sent.get("file");
  if (!(file instanceof File)) throw new Oops(400, "Choose a photo first.");
  const side = sideOf(sent.get("side")), spot = await setPhoto(ws, params.id, side, await asJpeg(file));
  await check(ws, spot[`${side}_file`]!); // Now, so the page doesn't have to open it later.
  return { spot };
});
