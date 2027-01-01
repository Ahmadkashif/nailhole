import type { Metadata } from "next";
import { history } from "@/server/audit";
import { stamp } from "@/product/words";
import { pageWorkspace } from "@/server/page";
import { zoneOf } from "@/server/zone";

export const metadata: Metadata = { title: "History" };

const says: Record<string, string> = { "workspace.created": "made", "workspace.zone": "changed the time zone", "workspace.exported": "downloaded the workspace", "file.added": "added a file", "file.deleted": "deleted a file", "moveout.added": "added a move-out", "moveout.changed": "changed the details", "moveout.deleted": "deleted a move-out", "spot.added": "added a spot", "spot.changed": "renamed a spot", "spot.deleted": "deleted a spot", "photo.before": "added a move-in photo", "photo.after": "added a move-out photo", "charge.added": "added a charge", "charge.changed": "changed a charge", "charge.approved": "approved a charge", "charge.unapproved": "took back an approval", "charge.deleted": "deleted a charge", "receipt.added": "added a receipt", "statement.sent": "marked a statement as sent", "statement.reopened": "reopened a statement", "version.deleted": "deleted a copy of a sent statement", "tenant.agreed": "agreed with a charge", "tenant.disputed": "disputed a charge", "link.made": "made a tenant link", "link.renewed": "replaced a tenant link", "link.stopped": "switched off a tenant link" };
export default async function Page() {
  const ws = await pageWorkspace(), { zone } = zoneOf(ws);
  return (
    <>
      <h1>History</h1>
      <p>The last 200 changes in this workspace. The full record is in the export. Times are in your workspace&apos;s time zone.</p>
      <ul className="log">{history(ws.id, { count: 200 }).map((h) => (
        <li key={h.id}><time dateTime={h.at}>{stamp(h.at, zone)}</time> <b>{h.user_name}</b> {says[h.action] ?? h.action.replace(".", " ")}{h.subject && h.subject !== "moveout" && `: ${h.subject}`}</li>
      ))}</ul>
    </>
  );
}
