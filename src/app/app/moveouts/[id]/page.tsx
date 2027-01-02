import type { Metadata } from "next";
import { Do, ShareLink } from "@/client/account-forms";
import { ChargeForm } from "@/client/charge-form";
import { Sum } from "@/client/slip";
import { SpotForm } from "@/client/spot-forms";
import { SendForm } from "@/client/statement-forms";
import { states } from "@/engine/data/states";
import { advice, wrongWay } from "@/engine/statement";
import { askOwner, canDelete } from "@/product/finished";
import { mark, marksOf, sentOf, tenancyOf } from "@/product/moveouts";
import { today } from "@/server/zone";
import { pageRow } from "@/product/page";
import { countFrom } from "@/product/state-day";
import { cannotShow, unshown } from "@/product/pictures";
import { SentBefore } from "@/product/sent-before";
import { type Answers, HOW, KIND } from "@/product/types";
import { cite, daysLeft, money, niceDate } from "@/product/words";
import { getShare } from "@/server/share";
export const metadata: Metadata = { title: "Move-out" };
export default async function Page({ params }: PageProps<"/app/moveouts/[id]">) {
  const { id } = await params, { ws, w } = await pageRow(id), { moveout: m, spots, charges, statement: s } = w, r = states[m.state], locked = !!m.sent_on, answers = JSON.parse(m.answers ?? "{}") as Answers;
  const pick = spots.map((x) => ({ id: x.id, name: `${x.room}: ${x.name}` }));
  const plainDays = (x: string) => x.replace(/\d{4}-\d\d-\d\d/g, niceDate), sent = sentOf(m), tips = locked ? [wrongWay(m.state, m.sent_how!)].filter((x) => x !== null) : advice(tenancyOf(m), s.due, countFrom(ws, m.state)), papers = m.state === "MD" ? charges.filter((c) => c.receipt_file) : [];
  const general = s.problems.filter((p) => !p.charge), stops = s.problems.filter((p) => p.stops).length;
  const lost = locked ? [] : await unshown(ws, w), files = new Set(lost.map((x) => `${x.spot} ${x.side}`)).size;
  return (
    <>
      <p className="crumb"><a href="/app">Move-outs</a></p>
      <div className="head"><div><h1>{m.home}</h1><p>{m.tenant}. Keys back {niceDate(m.left_on)}. {!locked && <a href={`/app/moveouts/${id}/edit`}>Change the details</a>}</p></div>
        {locked ? <p className="stamp">Sent {niceDate(m.sent_on!)}<small>{HOW[m.sent_how!]}{s.daysLeft < 0 && `, ${daysLeft(s.daysLeft)}`}</small>{sent?.marked && sent.marked !== m.sent_on && <small>Marked here on {niceDate(sent.marked)}</small>}</p> : <p className="count big" data-soon={s.daysLeft <= 7 || undefined}><b>{Math.abs(s.daysLeft)}</b><span>{daysLeft(s.daysLeft).replace(/^\d+ /, "")}<small>{niceDate(s.due.date)}</small></span></p>}</div>
      {general.map((p) => <p key={p.say} className="strip" data-stop={p.stops || undefined}>{p.spot && <><a href={`/app/moveouts/${id}/spots/${p.spot}`}>{pick.find((x) => x.id === p.spot)?.name}</a>: </>}{plainDays(p.say)}</p>)}
      {tips.map((x) => <p key={x} className="strip">{plainDays(x)}</p>)}
      <div className="work">
        <div>
          <section aria-labelledby="ph"><h2 id="ph">Photos</h2>
            {spots.length ? <ul className="spots">{spots.map((x) => { const k = marksOf(x), left = k?.filter((y) => !y.said).length ?? 0, byEye = charges.filter((c) => c.spot_id === x.id); return <li key={x.id}><a href={`/app/moveouts/${id}/spots/${x.id}`}><span className="duo">{x.before_file ? <img src={`/api/photos/${x.before_file}`} alt="" loading="lazy" /> : <i>No move-in photo</i>}{x.after_file ? <img src={`/api/photos/${x.after_file}`} alt="" loading="lazy" /> : <i>No move-out photo</i>}</span><b>{x.room}: {x.name}</b></a><small>{!k ? (locked || (byEye.length && byEye.every((c) => c.approved_at && c.verdict !== "unsure")) ? "Decided by eye" : "Not compared yet") : left ? `${left} ${left === 1 ? "mark" : "marks"} to decide` : k.length ? "All marks decided" : "Nothing stood out"}</small></li>; })}</ul> : <p>No photos yet. Add one spot at a time, with its move-in photo if you have it.</p>}
            {!locked && <details className="adder" open={!spots.length || undefined}><summary>Add a spot</summary><SpotForm moveout={id} rooms={spots.map((x) => x.room)} /></details>}
          </section>
          <section aria-labelledby="ch"><h2 id="ch">Charges</h2>
            {!s.lines.length && <p>{s.problems.some((p) => p.spot) ? "No charges yet. The photos still need your decision" : "No charges. The whole deposit goes back"}{r.nothingKept ? `. ${r.name} wants the whole deposit back within ${r.nothingKept} days when nothing is kept` : ""}.</p>}
            <ul className="charges">{s.lines.map((l) => {
              const c = charges.find((x) => x.id === l.charge.id), mine = s.problems.filter((p) => p.charge === l.charge.id && !(p.say.startsWith("Read it") )), ok = !!c?.approved_at || locked, a = answers[l.charge.id];
              return <li key={l.charge.id} id={`charge-${l.charge.id}`} data-ok={ok || undefined}>
                <p className="amount">{money(l.cents)}</p><h3>{l.charge.what}</h3><p>{KIND[l.charge.kind]}{l.charge.where && `, ${l.charge.where}`}. {l.how}.{c?.receipt_file && <> <a href={`/api/photos/${c.receipt_file}`} target="_blank" rel="noreferrer">See the receipt</a>.</>}{c?.spot_id && <> <a href={`/app/moveouts/${id}/spots/${c.spot_id}`}>See the photos</a>.</>}</p>
                {!locked && mine.map((p) => <p key={p.say} className={p.stops ? "stop" : "hint"}>{plainDays(p.say)}</p>)}
                {lost.filter((x) => x.charge === l.charge.id).map((x) => <p key={x.side} className="hint">{x.side === "move-in" ? "Move-in" : "Move-out"} photo: {cannotShow(x.file)}. <a href={`/app/moveouts/${id}/spots/${x.spot}`}>Add it again</a>.</p>)}
                {a && <p className={a.say === "dispute" ? "said no" : "said"}><b>{a.say === "dispute" ? "The tenant disagrees:" : "The tenant agrees."}</b> {a.note}</p>}
                {!locked && c && <div className="acts">{c.approved_at ? <><span className="ok">Approved by {c.approved_by}</span> <Do path={`/api/charges/${c.id}`} method="PUT" body={{ approved: false }}>Take back</Do></> : !mine.some((p) => p.stops) && <span className="yes"><Do path={`/api/charges/${c.id}`} method="PUT" body={{ approved: true }}>Approve</Do></span>} {canDelete(ws, mark(m, c.created_at)) ? <Do path={`/api/charges/${c.id}`} method="DELETE" confirm="Delete this charge?">Delete</Do> : <span className="quiet">This was sent once. {askOwner(ws)}</span>}<details open={mine.some((p) => p.stops) || undefined}><summary>{mine.some((p) => p.stops) ? "Settle this" : "Change"}</summary><ChargeForm moveout={id} state={m.state} old={c} spots={pick} /></details></div>}
              </li>; })}</ul>
            {!locked && <details className="adder"><summary>Add rent, cleaning, a bill or other damage</summary><ChargeForm moveout={id} state={m.state} start="rent" spots={pick} /></details>}
          </section>
        </div>
        <aside aria-label="Statement"><h2>Statement</h2><Sum s={s} />{s.interestHow && <p className="quiet">Interest: {s.interestHow}.</p>}
          {files > 0 && <p className="strip" role="note">{files === 1 ? "1 photo can't be shown in the statement." : `${files} photos can't be shown in the statement.`} The paper will say so where the photo belongs. Look at the charges, and add {files === 1 ? "it" : "them"} again before you send this.</p>}
          <p><a className="button second" href={`/api/moveouts/${id}/statement`} download>{locked ? "Download what you sent" : "Download the draft"}</a></p>
          {locked ? <><h3>Tenant&apos;s link</h3><p>They can read the statement, see the photos behind each charge, and agree or disagree.</p><ShareLink kind="moveout" id={id} link={getShare(ws, "moveout", id)} /><Do path={`/api/moveouts/${id}/send`} method="DELETE" confirm="Reopen it? The tenant's answers are cleared, and their link shows nothing until you send again. A copy of what you sent stays on this page, with the answers.">Reopen to correct</Do></>
            : stops ? <p className="wait"><b>{stops} {stops === 1 ? "thing" : "things"} to settle first.</b> Every mark and every charge needs your decision.</p>
              : <><h3>Send it</h3><p>{r.send}</p><p className="quiet">Nailhole doesn&apos;t mail anything. Download it, send it, then mark it here. That locks a copy.</p>{papers.length > 0 && <><p>Papers to enclose:</p><ul className="plainlist">{papers.map((c) => <li key={c.id}><a href={`/api/photos/${c.receipt_file}`} target="_blank" rel="noreferrer">{c.what}</a></li>)}</ul></>}<SendForm moveout={id} today={today(ws)} first={m.left_on} due={s.due.date} state={m.state} /></>}
          <details><summary>{r.name}&apos;s rule</summary><p>{r.days} {r.weekdays ? "weekdays" : "days"} from the day {r.startWords}.</p><p>If you miss it: {r.missed}</p><ul>{r.also.map((x) => <li key={x}>{x}</li>)}</ul><p><a href={r.source.url} target="_blank" rel="noreferrer">{cite(r.source)}</a>. This isn&apos;t legal advice.</p></details>
          <SentBefore ws={ws} id={id} />
        </aside>
      </div>
    </>
  );
}
