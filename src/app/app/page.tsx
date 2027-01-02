import type { Metadata } from "next";
import Link from "next/link";
import { states } from "@/engine/data/states";
import { whole } from "@/product/moveouts";
import type { Answers, MoveoutRow } from "@/product/types";
import { daysLeft, money, niceDate } from "@/product/words";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Move-outs" };
export default async function Page() {
  const ws = await pageWorkspace(), all = ws.data.list<MoveoutRow>("moveout", { desc: true }).map((m) => whole(ws, m.id));
  const open = all.filter((w) => !w.moveout.sent_on).sort((a, b) => a.statement.due.date.localeCompare(b.statement.due.date)), sent = all.filter((w) => w.moveout.sent_on).sort((a, b) => b.moveout.sent_on!.localeCompare(a.moveout.sent_on!));
  if (!all.length) return (
    <div className="first"><h1>Add your first move-out</h1><p>You need the state, the day the lease ended, the day you got the keys back, and the deposit. We show the deadline straight away.</p><p><Link className="button" href="/app/moveouts/new">Add a move-out</Link></p>
      <ol className="path"><li><b>Photos</b>Add the move-in and move-out photo of each spot.</li><li><b>Decide</b>Say what is damage and what is wear, with a cost.</li><li><b>Send</b>Approve every line, download the statement and mail it.</li></ol></div>
  );
  return (
    <>
      <div className="head"><h1>{open.length ? `${open.length} ${open.length === 1 ? "deposit" : "deposits"} to settle` : sent.some((w) => w.statement.daysLeft < 0) ? "Nothing left to send" : "Nothing waiting"}</h1><Link className="button" href="/app/moveouts/new">Add a move-out</Link></div>
      <ul className="tickets">{open.map(({ moveout: m, statement: s, spots }) => {
        const wait = s.problems.filter((p) => p.stops).length, notes = s.problems.length - wait;
        return <li key={m.id} data-late={s.daysLeft < 0 || undefined} data-soon={s.daysLeft <= 7 || undefined}><p className="count"><b>{Math.abs(s.daysLeft)}</b>{daysLeft(s.daysLeft).replace(/^\d+ /, "")}</p><div><h2><Link href={`/app/moveouts/${m.id}`}>{m.home}</Link></h2><p>{m.tenant}, {states[m.state].name}. Due {niceDate(s.due.date)}.</p><p className="next">{!spots.length && !s.lines.length && s.daysLeft >= 0 ? "Next: add photos or charges" : wait ? `${wait} ${wait === 1 ? "thing" : "things"} to decide` : s.daysLeft < 0 ? "Late. Read the notes before you send it" : notes ? `Can go out. ${notes} ${notes === 1 ? "note" : "notes"} to read first` : "Ready to send"}</p></div><p className="back">{money(s.refundCents)}<small>{s.owedCents ? "back, and more owed" : "to give back"}</small></p></li>;
      })}</ul>
      {sent.length > 0 && <section aria-labelledby="sent"><h2 id="sent">Sent</h2><ul className="done">{sent.map(({ moveout: m, statement: s }) => { const a = Object.values(JSON.parse(m.answers ?? "{}") as Answers), no = a.filter((x) => x.say === "dispute").length; return <li key={m.id}><Link href={`/app/moveouts/${m.id}`}>{m.home}</Link><span>{m.tenant}</span><span>Sent {niceDate(m.sent_on!)}{s.daysLeft < 0 && <> <strong className="flag">{daysLeft(s.daysLeft)}</strong></>}</span><span>{no ? <strong className="flag">{no} disputed</strong> : a.length ? "Answered" : "No answer yet"}</span><span>{money(s.refundCents)} back</span></li>; })}</ul></section>}
    </>
  );
}
