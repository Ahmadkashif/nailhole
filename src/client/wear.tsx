"use client";
import { useState } from "react";
import { lives } from "@/engine/data/states";
import { line } from "@/engine/statement";
import { money } from "@/product/words";
/** Shows how age lowers a replacement charge, with the same rule the statement uses. */
export function Wear() {
  const [id, setId] = useState("carpet"), [age, setAge] = useState(42), l = lives.find((x) => x.id === id)!, at = Math.min(age, l.months);
  const r = line({ id: "", kind: "damage", where: "", what: "", verdict: "damage", costCents: 90_000, work: "replace", lifeMonths: l.months, ageMonths: at, setCents: null, reason: "", before: 1, after: 1, receipts: 1, noticeGiven: false, approved: true });
  return (
    <div className="wear"><div className="roll" aria-hidden="true"><span style={{ width: `${100 - (at / l.months) * 100}%` }} /></div>
      <p className="wear-sum"><b>{money(r.cents)}</b> of a $900 replacement. {r.how}.</p>
      <div className="two"><p data-part="field"><label htmlFor="w-item">What was ruined</label><select id="w-item" value={id} onChange={(e) => { setId(e.target.value); setAge(Math.round(lives.find((x) => x.id === e.target.value)!.months * 0.7)); }}>{lives.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></p>
        <p data-part="field"><label htmlFor="w-age">Age at move-out: {at} months</label><input id="w-age" type="range" min={0} max={l.months} value={at} onChange={(e) => setAge(Number(e.target.value))} /></p></div></div>
  );
}
