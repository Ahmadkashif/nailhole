import { Do } from "@/client/account-forms";
import { dayOf } from "@/server/zone";
import { sentOf, versionsOf } from "./moveouts";
import { type Answers, HOW } from "./types";
import { money, niceDate } from "./words";

/** Statements that were sent and then reopened, each with what the tenant received. */
export function SentBefore({ ws, id }: { ws: Parameters<typeof versionsOf>[0] & { id: string; role: string }; id: string }) {
  const all = versionsOf(ws, id);
  if (!all.length) return null;
  return (
    <section aria-labelledby="sb"><h2 id="sb">Sent before</h2>
      <ul className="plainlist">{all.map((v) => {
        const sent = sentOf(v), answers = JSON.parse(v.answers ?? "{}") as Answers, day = niceDate(v.sent_on);
        return <li key={v.id}><h3>{day}</h3><p>{HOW[v.sent_how]}.{v.charges_cents !== null && ` Charges ${money(v.charges_cents)}, refund ${money(v.refund_cents ?? 0)}.`}</p>
          {sent ? <>
            <p><a href={`/api/versions/${v.id}`} download>Download what you sent on {day}</a></p>
            {sent.statement.lines.map((l) => { const a = answers[l.charge.id], r = sent.photos[l.charge.id]?.receipt; return (a || r) && <p key={l.charge.id}>{l.charge.what}: {r && <><a href={`/api/photos/${r}`} target="_blank" rel="noreferrer">receipt</a>. </>}{a && (a.say === "agree" ? "The tenant agreed." : `The tenant disagreed: ${a.note}`)}</p>; })}
            {ws.role === "owner" && <Do path={`/api/versions/${v.id}`} method="DELETE" confirm={`Delete it for good? It is your proof of what you sent on ${day}. Photos and receipts that only this copy uses go too.`}>Delete this copy</Do>}
          </> : v.removed_at ? <p>{v.removed_by} deleted this copy on {niceDate(dayOf(ws, v.removed_at))}.</p>
            : <p>This one was reopened before Nailhole kept copies, so there is no statement to download here.</p>}
        </li>; })}</ul>
    </section>
  );
}
