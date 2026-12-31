import { draft, sentOf, whole } from "@/product/moveouts";
import { statementPdf } from "@/product/pdf";
import { api, download } from "@/server/api";

/** The statement as a PDF. Before it is sent, every page says draft. */
export const GET = api(async ({ ws, params }) => {
  const w = whole(ws, params.id);
  return download(await statementPdf(ws, sentOf(w.moveout) ?? draft(ws, w)), `Deposit statement, ${w.moveout.home}.pdf`, "application/pdf");
});
