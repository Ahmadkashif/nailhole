import { getMoveout, getVersion, removeVersion, sentOf } from "@/product/moveouts";
import { statementPdf } from "@/product/pdf";
import { api, download } from "@/server/api";
import { notFound } from "@/server/errors";

/** The statement as it was sent that day, with the photos it had. */
export const GET = api(async ({ ws, params }) => {
  const v = getVersion(ws, params.id), sent = sentOf(v);
  if (!sent) throw notFound("That copy");
  return download(await statementPdf(ws, sent), `Deposit statement, ${getMoveout(ws, v.moveout_id).home}, sent ${v.sent_on}.pdf`, "application/pdf");
});
export const DELETE = api(({ ws, params }) => removeVersion(ws, params.id));
