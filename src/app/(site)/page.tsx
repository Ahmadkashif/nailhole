import Link from "next/link";
import { Start } from "@/client/start";
import { TryIt } from "@/client/try-it";
import { Wear } from "@/client/wear";
import { states } from "@/engine/data/states";
import { order } from "@/product/hero";
import { today } from "@/server/zone";
import helper from "@/shots/tenant.png";
import paper from "@/shots/statement.png";
import Image from "next/image";
export default function Page() {
  const eastern = today({ id: "" }); // A visitor has no workspace, so no zone of their own.
  return (
    <>
      <section className="hero"><div className="say"><h1>Take the right amount from the deposit, and show why</h1><p>Compare move-in and move-out photos, decide what is damage and what is wear, and send the statement before your state&apos;s deadline.</p><p className="go"><Link className="button" href="/sign-up">Settle your first deposit free</Link><Start>Look round a sample</Start></p></div><TryIt left={eastern} /></section>
      <section className="clock"><div><h2>The clock starts when they leave</h2><p>Miss the date and in five of these nine states you lose the right to take money for damage, even when it is real. We count from the day your state counts from.</p><p><Link href="/states">Read each state&apos;s rule</Link></p></div>
        <ol>{order.map((k) => <li key={k}><Link href={`/states#${k}`}><span>{states[k].name}</span><i style={{ width: `${(states[k].days / 45) * 100}%` }} /><b>{states[k].days}{states[k].weekdays ? " weekdays" : " days"}</b></Link></li>)}</ol></section>
      <section className="aged"><h2>An old carpet isn&apos;t worth a new one</h2><p>Charging full price for something half used up is an easy charge to fight. When you replace, we take off the use it already had and write the sum on the statement.</p><Wear /></section>
      <section className="papers"><Image src={paper} alt="A finished statement: the deposit, each charge with its amount, and the move-in and move-out photo side by side" sizes="(max-width: 48rem) 90vw, 30rem" /><div><h2>One paper for the mail, one link for the tenant</h2><p>The PDF lists each charge with its two photos, the cost, how it was worked out and your state&apos;s rule. Print it and mail it with the refund.</p><p>The link shows the same thing on a phone. The tenant agrees or says why not, charge by charge, and you keep the answer.</p><Image src={helper} alt="The tenant's page on a phone: one charge, its two photos, and the tenant's answer" sizes="16rem" className="phone" /></div></section>
      <section className="proof"><h2>What the photo check caught, and what it missed</h2><div className="dots" role="img" aria-label="55 of 60 marks were among our check's first three. 5 were missed.">{Array.from({ length: 60 }, (_, i) => <i key={i} data-miss={i >= 55 || undefined} />)}</div><div><p>We drew 60 holes, stains, scratches and peeling patches into rooms it had never seen. In 55, the damage was among the first three places it pointed to. Laying one photo over the other found 3.</p><p>The rooms were computer-made, not real homes, and it also points at things that are fine. So it never decides or charges. <Link href="/method">See the full test</Link></p></div></section>
      <section className="last"><h2>$39 a year for up to ten move-outs</h2><div><p>Your first five are free for 14 days. No card.</p><p className="go"><Link className="button" href="/sign-up">Settle your first deposit free</Link><Link href="/pricing">Compare plans</Link></p></div></section>
    </>
  );
}
