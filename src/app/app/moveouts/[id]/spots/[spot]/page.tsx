import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { SpotCheck } from "@/client/spot-check";
import { Replace } from "@/client/spot-forms";
import { askOwner, canDelete } from "@/product/finished";
import { fitOf, mark, marksOf } from "@/product/moveouts";
import { pageRow } from "@/product/page";
import { money } from "@/product/words";
export const metadata: Metadata = { title: "Compare photos" };
export default async function Page({ params }: PageProps<"/app/moveouts/[id]/spots/[spot]">) {
  const { id, spot } = await params, { ws, w } = await pageRow(id), s = w.spots.find((x) => x.id === spot);
  if (!s) notFound();
  const url = (f: string | null) => (f ? `/api/photos/${f}` : null), locked = !!w.moveout.sent_on, next = w.spots[w.spots.indexOf(s) + 1], lines = w.statement.lines.filter((l) => w.charges.find((c) => c.id === l.charge.id)?.spot_id === s.id);
  return (
    <>
      <p className="crumb"><a href={`/app/moveouts/${id}`}>{w.moveout.home}</a></p>
      <div className="head"><h1>{s.room}: {s.name}</h1>{next && <a href={`/app/moveouts/${id}/spots/${next.id}`}>Next: {next.name}</a>}</div>
      <SpotCheck key={`${s.before_file}${s.after_file}`} id={s.id} moveout={id} state={w.moveout.state} room={s.room} name={s.name} before={url(s.before_file)} after={url(s.after_file)} first={marksOf(s)} fit={fitOf(s)} locked={locked} />
      {lines.length > 0 && <section><h2>Charges for this spot</h2><ul className="plainlist">{lines.map((l) => <li key={l.charge.id}><a href={`/app/moveouts/${id}#charge-${l.charge.id}`}>{l.charge.what}</a> {money(l.cents)}</li>)}</ul></section>}
      {!locked && <p className="foot"><Replace spot={s.id} side="before" has={!!s.before_file} /><Replace spot={s.id} side="after" has={!!s.after_file} />{canDelete(ws, mark(w.moveout, s.created_at)) ? <Do path={`/api/spots/${s.id}`} method="DELETE" confirm="Delete this spot and its photos?" then={`/app/moveouts/${id}`}>Delete this spot</Do> : <span className="quiet">This spot was there when the statement was sent. {askOwner(ws)}</span>}</p>}
    </>
  );
}
