import { photo, sentOf, shownFiles } from "@/product/moveouts";
import type { MoveoutRow } from "@/product/types";
import { download, visitor } from "@/server/api";
import { notFound } from "@/server/errors";

export const GET = visitor<MoveoutRow>("moveout", ({ visit, req }) => {
  const id = new URL(req.url).pathname.split("/").at(-1)!, sent = sentOf(visit.row);
  if (!sent || !shownFiles(sent).has(id)) throw notFound("That photo");
  const f = photo({ id: visit.workspaceId }, id);
  return download(new Uint8Array(f.data), f.name, f.type, { inline: true });
});
