"use client";
import { useState } from "react";
import { states } from "@/engine/data/states";
import { daysBetween } from "@/engine/dates";
import { interest, statement } from "@/engine/statement";
import type { Charge, StateId, Tenancy, Verdict } from "@/engine/types";
import { VERDICT } from "@/product/choices";
import { hero, order } from "@/product/hero";
import { money, niceDate } from "@/product/words";
import { Pair } from "./pair";
import { Sum } from "./slip";

const things = [{ what: "Hole by the lamp", cost: 8500 }, { what: "Scuffs behind the chair", cost: 6000 }];
const picks = ["damage", "wear", "before"] as const;
/** The home page scene: a real pair of photos, the marks our check found, and the statement they lead to. */
export function TryIt({ left }: { left: string }) {
  const [said, setSaid] = useState<(Verdict | null)[]>(["damage", null]), [on, setOn] = useState(1), [state, setState] = useState<StateId>("PA");
  const charges = things.flatMap((t, i): Charge[] => (said[i] ? [{ id: String(i), kind: "damage", where: "Living room", what: t.what, verdict: said[i], costCents: t.cost, work: "repair", lifeMonths: null, ageMonths: null, setCents: null, reason: "", before: 1, after: 1, receipts: 1, noticeGiven: false, approved: true }] : []));
  const t: Tenancy = { state, ended: left, left, address: left, asked: left, depositCents: 145_000, paid: `${Number(left.slice(0, 4)) - 2}${left.slice(4) === "-02-29" ? "-02-28" : left.slice(4)}` }, s = statement(t, charges, left), ask = interest(t, left).ask;
  return (
    <div className="try">
      <Pair eager before="/pairs/corner-in.jpg" after="/pairs/corner-out.jpg" fit={hero.fit} alt="Living room wall by the lamp" pick={setOn} marks={hero.boxes.map((b, i) => ({ ...b, label: `Mark ${i + 1}: ${things[i]!.what}`, on: on === i, tone: said[i] ? (said[i] === "damage" ? "charged" : "same") : "open" }))} />
      <div className="slip">
        <fieldset className="verdict"><legend><b>{on + 1}</b> {things[on]!.what}</legend>{picks.map((v) => <label key={v}><input type="radio" name="hero" checked={said[on] === v} onChange={() => setSaid(said.map((x, i) => (i === on ? v : x)))} />{VERDICT[v]}</label>)}</fieldset>
        <Sum s={s}>{things.map((t, i) => <div key={t.what} className="item" data-wait={!said[i] || undefined}><dt>{i + 1}. {t.what}</dt><dd>{said[i] ? money(s.lines.find((l) => l.charge.id === String(i))!.cents) : "You decide"}</dd></div>)}</Sum>
        <p className="by"><label>Home in <select value={state} onChange={(e) => setState(e.target.value as StateId)}>{order.map((k) => <option key={k} value={k}>{states[k].name}</option>)}</select></label> <span aria-live="polite">Keys back today? Due <strong>{niceDate(s.due.date)}</strong>, in {daysBetween(left, s.due.date)} days.{ask && " Interest comes on top, once you add this year's Treasury rate."}</span></p>
      </div>
    </div>
  );
}
