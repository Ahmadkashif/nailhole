import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MoveoutForm } from "@/client/moveout-form";
import { canDelete, askOwner } from "@/product/finished";
import { mark, wasSent } from "@/product/moveouts";
import { countFromAll } from "@/product/state-day";
import { pageRow } from "@/product/page";
import { Do } from "@/client/account-forms";
export const metadata: Metadata = { title: "Change the details" };
export default async function Page({ params }: PageProps<"/app/moveouts/[id]/edit">) {
  const { id } = await params, { ws, w } = await pageRow(id);
  if (w.moveout.sent_on) redirect(`/app/moveouts/${id}`);
  return <><p className="crumb"><a href={`/app/moveouts/${id}`}>{w.moveout.home}</a></p><h1>Change the details</h1><MoveoutForm old={w.moveout} from={countFromAll(ws)} /><section className="danger"><h2>Delete this move-out</h2>{canDelete(ws, mark(w.moveout))
    ? <><p>Its photos, charges and receipts go too. {wasSent(w.moveout) && "Its statement was sent once, and these are your proof of what was in it. The kept copies go too. "}This can&apos;t be undone.</p><Do path={`/api/moveouts/${id}`} method="DELETE" confirm="Delete it all?" then="/app">Delete</Do></>
    : <p>Its statement was sent once. {askOwner(ws)}</p>}</section></>;
}
