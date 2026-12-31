"use client";
import { useState } from "react";
/** Picks a plan from the number of homes. */
export function Units({ plans }: { plans: { id: string; name: string; yearly: number; outs: number; people: number }[] }) {
  const [homes, setHomes] = useState(12), outs = Math.max(1, Math.ceil(homes * 0.25)), fit = plans.find((p) => p.outs >= outs);
  return (
    <div className="units"><p data-part="field"><label htmlFor="homes">You rent out <b>{homes}</b> {homes === 1 ? "home" : "homes"}</label><input id="homes" type="range" min={1} max={400} value={homes} onChange={(e) => setHomes(Number(e.target.value))} /><small>If one in four is given back each year, that is about {outs} {outs === 1 ? "move-out" : "move-outs"}.</small></p>
      <ul className="chips">{plans.map((p) => <li key={p.id} data-fit={fit?.id === p.id || undefined}><div className="holes" aria-hidden="true">{Array.from({ length: p.outs }, (_, i) => <i key={i} />)}</div><h2>{p.name}</h2><p className="price"><b>${p.yearly}</b> a year</p><p>Up to {p.outs} move-outs a year and {p.people} people.</p><p className="fit">{fit?.id === p.id ? `Fits you: about $${(p.yearly / outs).toFixed(outs > 9 ? 2 : 0)} a move-out` : p.outs < outs ? "Too small for you" : "More than you need"}</p></li>)}</ul></div>
  );
}
