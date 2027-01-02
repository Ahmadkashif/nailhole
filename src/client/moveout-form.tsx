"use client";
import { useId, useState } from "react";
import { states } from "@/engine/data/states";
import { daysBetween } from "@/engine/dates";
import { treasury, marylandTool } from "@/engine/data/treasury";
import { dateKey, doubts, due, interest } from "@/engine/statement";
import type { StateId } from "@/engine/types";
import type { MoveoutRow } from "@/product/types";
import { daysLeft, niceDate } from "@/product/words";
import { Field, Form } from "./form";
import { cents, dollars } from "./money";
import { send } from "./send";

const soft = (v: string) => { try { return cents(v); } catch { return null; } };
const full = (d: string) => /^(19|20)\d\d-\d\d-\d\d$/.test(d);
export function MoveoutForm({ old, from }: { old?: MoveoutRow; from: Record<StateId, string> }) {
  const [state, setState] = useState<StateId | "">(old?.state ?? ""), [ended, setEnded] = useState(old?.ended ?? ""), [left, setLeft] = useState(old?.left_on ?? ""), [address, setAddress] = useState(old?.address_on ?? ""), [asked, setAsked] = useState(old?.asked_on ?? ""), [paid, setPaid] = useState(old?.paid_on ?? ""), [deposit, setDeposit] = useState(dollars(old?.deposit_cents));
  const oldRates = old?.rates ? (JSON.parse(old.rates) as Record<string, number>) : {};
  const id = useId(), r = state ? states[state] : null, ready = r && full(ended) && full(left);
  const t = ready ? { state: state as StateId, ended, left, address: full(address) ? address : null, asked: state === "AZ" && full(asked) ? asked : null, depositCents: soft(deposit) ?? 1_000_000, paid: full(paid) ? paid : null } : null;
  const d = t && due(t), odd = t ? doubts(t) : [], i = t && interest(t, from[t.state]), years = Array.isArray(i?.ask) ? i.ask : [];
  return (
    <Form className="sheet" button={old ? "Save changes" : "Add this move-out"} action={async (v) => {
      const body = { home: v.home, tenant: v.tenant, mailTo: v.mailTo, state: v.state, ended: v.ended, left: v.left, addressOn: v.addressOn || null, askedOn: v.askedOn || null, depositCents: cents(v.deposit, "deposit"), paidOn: v.paidOn || null, rates: years.length ? Object.fromEntries(years.filter((y) => v[`rate${y}`]).map((y) => [y, Number(v[`rate${y}`])])) : null, interestCents: i?.ask === "amount" && v.interest ? cents(v.interest, "interest") : null, datesRight: v.sure === "on" };
      const { moveout } = await send<{ moveout: { id: string } }>(old ? `/api/moveouts/${old.id}` : "/api/moveouts", body, old ? "PATCH" : "POST");
      window.location.assign(`/app/moveouts/${moveout.id}`);
    }}>
      <fieldset><legend>The home</legend>
        <Field label="Address of the rental" name="home" defaultValue={old?.home} maxLength={200} />
        <p data-part="field"><label htmlFor={id}>State</label><select id={id} name="state" required value={state} onChange={(e) => setState(e.target.value as StateId)}><option value="">Choose a state</option>{Object.entries(states).map(([k, s]) => <option key={k} value={k}>{s.name}</option>)}</select><small>We cover nine states so far. For any other, don&apos;t use our dates.</small></p>
      </fieldset>
      <fieldset><legend>The tenant</legend>
        <Field label="Tenant's name" name="tenant" defaultValue={old?.tenant} maxLength={200} />
        <Field label="Mailing address they gave" name="mailTo" defaultValue={old?.mail_to} required={false} maxLength={400} />
        <Field label="Day they gave it" name="addressOn" type="date" value={address} onChange={(e) => setAddress(e.target.value)} required={false} />
      </fieldset>
      <fieldset><legend>The dates</legend>
        <Field label="Lease or tenancy ended" name="ended" type="date" value={ended} onChange={(e) => setEnded(e.target.value)} />
        <Field label="Keys back, home empty" name="left" type="date" value={left} onChange={(e) => setLeft(e.target.value)} />
        {r?.needs === "asked" && <Field label="Tenant asked for the deposit" name="askedOn" type="date" value={asked} onChange={(e) => setAsked(e.target.value)} required={false} hint="Arizona's clock also waits for this. Leave it empty to count from move-out." />}
      </fieldset>
      <fieldset><legend>The deposit</legend>
        <Field label="Deposit you hold, in dollars" name="deposit" inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        <Field label="Day it was paid" name="paidOn" type="date" value={paid} onChange={(e) => setPaid(e.target.value)} required={state === "MN" || state === "MD" || state === "PA"} hint={state === "MN" || state === "MD" ? `${r!.name} adds interest from this day.` : state === "PA" || state === "IA" ? `After ${state === "PA" ? "two" : "five"} years, interest can belong to the tenant.` : undefined} />
        {years.map((y) => <Field key={y} label={`1-year Treasury rate for ${y}, in percent`} name={`rate${y}`} type="number" step="0.01" min={0} max={25} defaultValue={oldRates[y] ?? ""} required={false} />)}
        {years.length > 0 && <p className="quiet">Maryland uses the rate of the first business day of each year. We have the earlier years. Look this one up at the <a href={treasury.url} target="_blank" rel="noreferrer">U.S. Treasury</a>, in the column &ldquo;1 Yr&rdquo;. Without it, the statement can&apos;t go out.</p>}
        {i?.ask === "amount" && <><Field label="Interest you owe, in dollars" name="interest" inputMode="decimal" defaultValue={dollars(old?.interest_cents)} required={false} /><p className="quiet">{interest({ ...t!, interestCents: null }, from[t!.state]).need}{state === "MD" && <> The state has <a href={marylandTool.url} target="_blank" rel="noreferrer">a page about it</a>.</>}</p></>}
      </fieldset>
      {odd.length > 0 && <div className="strip" data-stop><p>{odd.join(" ")} Is a year or a month wrong?</p><p className="check"><label><input key={dateKey(t!)} type="checkbox" name="sure" defaultChecked={old?.dates_ok === dateKey(t!)} /> I looked again, and these dates are right</label></p></div>}
      <p role="status" className="due-now">{d && r ? <><strong>Due {niceDate(d.date)}.</strong> {daysLeft(daysBetween(from[state as StateId], d.date))}. {d.days} {r.weekdays ? "weekdays" : "days"} from the day {r.startWords}.{d.other && <> It is {niceDate(d.other.date)} only {d.other.when.replace(/\d{4}-\d\d-\d\d/g, niceDate)}.</>}</> : "Choose the state and the two dates to see the deadline."}</p>
    </Form>
  );
}
