import type { Metadata } from "next";
import Link from "next/link";
import { states } from "@/engine/data/states";
import { order } from "@/product/hero";
import { cite } from "@/product/words";
export const metadata: Metadata = { title: "State deadlines for deposit statements", description: "When a landlord must return a deposit or send the itemised list in nine states, what starts the clock, and what a missed date costs, with a link to each law." };
export default function Page() {
  return <div className="states"><h1>When the statement is due, state by state</h1><p className="lead">Written by us from the law itself, with a link to each one. We cover nine states. In any other, Nailhole won&apos;t give you a date.</p>
    <nav aria-label="States">{order.map((k) => <a key={k} href={`#${k}`}>{states[k].name}</a>)}</nav>
    {order.map((k) => { const r = states[k]; return <article key={k} id={k}><p className="days"><b>{r.days}</b>{r.weekdays ? "weekdays" : "days"}</p><div><h2>{r.name}</h2><p>From the day {r.startWords}.{r.nothingKept && ` ${r.nothingKept} days when you keep nothing.`}</p><h3>If you miss it</h3><p>{r.missed}</p><h3>How to send it</h3><p>{r.send}</p><h3>Also know</h3><ul>{r.also.map((x) => <li key={x}>{x}</li>)}</ul><p className="quiet"><a href={r.source.url}>{r.cite}</a>. {cite(r.source)}.</p></div></article>; })}
    <p>This is a summary, not legal advice. Cities can add rules of their own. Seen a mistake? <Link href="/contact">Tell us</Link>.</p></div>;
}
