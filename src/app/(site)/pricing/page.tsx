import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Units } from "@/client/units";
export const metadata: Metadata = { title: "Pricing", description: "$39 a year for up to 10 move-outs, or $190 a year for up to 100. Start with five free." };
export default function Page() {
  return <div className="pricing"><h1>Pay for the year, not for every door</h1><Units plans={product.plans.map((p) => ({ id: p.id, name: p.name, yearly: p.yearly, outs: p.limits["move-outs"]!, people: p.limits.members }))} />
    <section className="same"><h2>In both plans</h2><ul><li>Deadlines and rules for nine states</li><li>Photo check on your own device</li><li>Statement as a PDF, with photos</li><li>A link for each tenant to answer</li><li>History of every change</li><li>Download everything at any time</li></ul></section>
    <section className="asks"><h2>Before you pay</h2><dl><dt>What is free?</dt><dd>14 days, five move-outs, three people, everything switched on. No card.</dd><dt>What happens after that?</dt><dd>You can still read and download your work. To change it or add more, choose a plan.</dd><dt>Can I stop?</dt><dd>Cancel at any time. The plan runs to the end of the year you paid for.</dd><dt>More than 100 move-outs?</dt><dd><Link href="/contact">Write to us</Link> with how many homes you have.</dd></dl></section>
    <p className="go"><Link className="button" href="/sign-up">Settle your first deposit free</Link></p></div>;
}
