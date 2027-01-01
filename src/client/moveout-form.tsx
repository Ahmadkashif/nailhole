"use client";
import { useId, useState } from "react";
import { states } from "@/engine/data/states";
import { daysBetween } from "@/engine/dates";
import { due } from "@/engine/statement";
import type { StateId } from "@/engine/types";
import type { MoveoutRow } from "@/product/types";
import { daysLeft, niceDate } from "@/product/words";
import { Field, Form } from "./form";
import { cents, dollars } from "./money";
import { send } from "./send";

const full = (d: string) => /^(19|20)\d\d-\d\d-\d\d$/.test(d);
export function MoveoutForm({ old, from }: { old?: MoveoutRow; from: Record<StateId, string> }) {
  const [state, setState] = useState<StateId | "">(old?.state ?? ""), [ended, setEnded] = useState(old?.ended ?? ""), [left, setLeft] = useState(old?.left_on ?? ""), [address, setAddress] = useState(old?.address_on ?? ""), [asked, setAsked] = useState(old?.asked_on ?? "");
  const id = useId(), r = state ? states[state] : null, ready = r && full(ended) && full(left);
  const d = ready ? due({ state: state as StateId, ended, left, address: full(address) ? address : null, asked: full(asked) ? asked : null, depositCents: 1, paid: null, ratePercent: null }) : null;
  return (
    <Form className="sheet" button={old ? "Save changes" : "Add this move-out"} action={async (v) => {
      const body = { home: v.home, tenant: v.tenant, mailTo: v.mailTo, state: v.state, ended: v.ended, left: v.left, addressOn: v.addressOn || null, askedOn: v.askedOn || null, depositCents: cents(v.deposit, "deposit"), paidOn: v.paidOn || null, ratePercent: v.rate ? Number(v.rate) : null };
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
        <Field label="Deposit you hold, in dollars" name="deposit" inputMode="decimal" defaultValue={dollars(old?.deposit_cents)} />
        <Field label="Day it was paid" name="paidOn" type="date" defaultValue={old?.paid_on ?? ""} required={state === "MN" || state === "MD"} hint={state === "MN" || state === "MD" ? `${r!.name} adds interest from this day.` : undefined} />
        {state === "MD" && <Field label="Yearly interest rate, if above 1.5%" name="rate" type="number" step="0.01" min={0} max={25} defaultValue={old?.rate_percent ?? ""} required={false} />}
      </fieldset>
      <p role="status" className="due-now">{d && r ? <><strong>Due {niceDate(d.date)}.</strong> {daysLeft(daysBetween(from[state as StateId], d.date))}. {r.days} {r.weekdays ? "weekdays" : "days"} from the day {r.startWords}.</> : "Choose the state and the two dates to see the deadline."}</p>
    </Form>
  );
}
