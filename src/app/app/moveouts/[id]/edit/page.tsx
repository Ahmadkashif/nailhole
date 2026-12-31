import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MoveoutForm } from "@/client/moveout-form";
import { today } from "@/product/moveouts";
import { pageRow } from "@/product/page";
import { Do } from "@/client/account-forms";
export const metadata: Metadata = { title: "Change the details" };
export default async function Page({ params }: PageProps<"/app/moveouts/[id]/edit">) {
  const { id } = await params, { w } = await pageRow(id);
  if (w.moveout.sent_on) redirect(`/app/moveouts/${id}`);
  return <><p className="crumb"><a href={`/app/moveouts/${id}`}>{w.moveout.home}</a></p><h1>Change the details</h1><MoveoutForm old={w.moveout} today={today()} /><section className="danger"><h2>Delete this move-out</h2><p>Its photos, charges and receipts go too. This can&apos;t be undone.</p><Do path={`/api/moveouts/${id}`} method="DELETE" confirm="Delete it all?" then="/app">Delete</Do></section></>;
}
