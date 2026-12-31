import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Start } from "@/client/start";
import check from "@/shots/check.png";
import list from "@/shots/list.png";
import work from "@/shots/work.png";
export const metadata: Metadata = { title: "How it works", description: "From keys back to a mailed statement: the deadline, the photos, your decisions, and a locked copy." };
const steps = [
  { t: "The day you get the keys back", p: "Add the home, the state, two dates and the deposit. The deadline shows as you type, counted the way your state counts it.", i: list, a: "The list of move-outs, each with its days left and what to do next" },
  { t: "Walk through with your phone", p: "Take each move-out photo from about where the move-in photo was taken. The check lines the two up and marks what looks new. It runs on your own device.", i: check, a: "Two photos of one wall lined up, with a hole marked" },
  { t: "Decide, line by line", p: "Say damage, normal wear, or there before. Add the cost and the receipt. A replacement is lowered for its age. Nothing goes on the statement until you approve it.", i: work, a: "Charges for one home, with the statement adding up beside them" },
];
export default function Page() {
  return <div className="steps"><h1>From keys back to a mailed statement</h1>{steps.map((s, n) => <section key={s.t}><div><h2><b>{n + 1}</b>{s.t}</h2><p>{s.p}</p></div><Image src={s.i} alt={s.a} sizes="(max-width: 48rem) 92vw, 40rem" priority={!n} /></section>)}
    <section className="end"><div><h2><b>4</b>Send it and lock it</h2><p>Download the PDF and mail it with the refund the way your state asks. Mark the day, and we keep a copy that can&apos;t change. If the tenant disputes a charge, you have the photos, the sum and their answer in one place.</p></div><div><h2>What it doesn&apos;t do</h2><ul><li>Mail or pay anything for you</li><li>Decide what is damage</li><li>Cover a state that isn&apos;t on <Link href="/states">our list</Link></li><li>Replace a lawyer when the case is hard</li></ul></div></section>
    <p className="go"><Start>Try it with a sample home</Start></p></div>;
}
