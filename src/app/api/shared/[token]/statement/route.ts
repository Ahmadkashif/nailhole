import { sentOf } from "@/product/moveouts";
import { statementPdf } from "@/product/pdf";
import type { MoveoutRow } from "@/product/types";
import { download, visitor } from "@/server/api";
import { notFound } from "@/server/errors";

export const GET = visitor<MoveoutRow>("moveout", async ({ visit }) => {
  const sent = sentOf(visit.row);
  if (!sent) throw notFound("That statement");
  return download(await statementPdf({ id: visit.workspaceId }, sent), "Deposit statement.pdf", "application/pdf");
});
