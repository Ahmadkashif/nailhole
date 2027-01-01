import { Pair } from "@/client/pair";
import { quiet } from "@/client/quiet";
import { Sum } from "@/client/slip";
import { AnswerForm } from "@/client/statement-forms";
import { sentOf } from "@/product/moveouts";
import { type Answers, HOW, KIND, type MoveoutRow } from "@/product/types";
import { money, niceDate } from "@/product/words";
import { pageShare } from "@/server/page";
// Neither the page nor its head names us or says what it is about: a title stays in the browser's history.
export const metadata = quiet("A page for you");
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row, workspaceName } = await pageShare<MoveoutRow>("moveout", token), sent = sentOf(row), answers = JSON.parse(row.answers ?? "{}") as Answers;
  if (!sent) return <main className="tenant"><h1>Nothing to show yet</h1><p>{workspaceName} hasn&apos;t sent this statement, or is correcting it. Try again later, or ask them.</p></main>;
  const url = (f: string | null | undefined) => (f ? `/api/shared/${token}/photos/${f}` : null), s = sent.statement;
  return (
    <main className="tenant">
      <h1>Your deposit for {sent.home}</h1><p>From {sent.from} to {sent.tenant}. Sent {niceDate(sent.on)}, {HOW[sent.how].toLowerCase()}.</p>
      <div className="slip"><Sum s={s} /><p><a href={`/api/shared/${token}/statement`} download>Download it as a PDF</a></p></div>
      {s.lines.length === 0 ? <p>Nothing was charged.</p> : <><h2>What was charged, and why</h2><p>Say if you agree with each one. Your answer goes to {sent.from}, and they can&apos;t change it.</p></>}
      <ol className="lines">{s.lines.map((l) => { const p = sent.photos[l.charge.id]; return <li key={l.charge.id}><p className="amount">{money(l.cents)}</p><h3>{l.charge.what}</h3><p>{KIND[l.charge.kind]}{l.charge.where && `, ${l.charge.where}`}. The work cost {money(l.charge.costCents)}. {l.how}.{p?.receipt && <> <a href={url(p.receipt)!} target="_blank" rel="noreferrer">See the receipt</a>.</>}</p>{(p?.before || p?.after) && <Pair before={url(p.before)} after={url(p.after)} fit={null} marks={[]} alt={l.charge.what} />}<AnswerForm token={token} charge={l.charge.id} what={l.charge.what} old={answers[l.charge.id]} /></li>; })}</ol>
      <p className="quiet">This isn&apos;t legal advice. If you can&apos;t agree, a local tenant group or legal aid office can explain your rights. If you are unsure about a charge, ask before you agree to it.</p>
    </main>
  );
}
