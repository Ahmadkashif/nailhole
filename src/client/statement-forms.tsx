"use client";
import { useId } from "react";
import { addDays } from "@/engine/dates";
import { HOW } from "@/product/choices";
import { Field, Form } from "./form";
import { send } from "./send";

export function SendForm({ moveout, today, first }: { moveout: string; today: string; first: string }) {
  const id = useId();
  return (
    <Form button="Mark as sent" action={async (v) => { await send(`/api/moveouts/${moveout}/send`, { on: v.on, how: v.how }); window.location.reload(); }}>
      <Field label="Day you sent it" name="on" type="date" defaultValue={today} min={first === addDays(today, 1) ? today : first} max={today} />
      <p data-part="field"><label htmlFor={id}>How you sent it</label><select id={id} name="how">{Object.entries(HOW).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>
    </Form>
  );
}
export function AnswerForm({ token, charge, what, old }: { token: string; charge: string; what: string; old?: { say: string; note: string } }) {
  const say = async (body: object) => { await send(`/api/shared/${token}`, { charge, ...body }); window.location.reload(); };
  return (
    <div className="answer">
      {old && <p role="status"><strong>{old.say === "agree" ? "You agreed." : "You disputed this."}</strong> {old.note}</p>}
      {old?.say !== "agree" && <Form button={`Agree`} action={() => say({ say: "agree" })} />}
      <details><summary>{old?.say === "dispute" ? "Change what you wrote" : "I disagree"}</summary><Form button="Send this to the landlord" action={(v) => say({ say: "dispute", note: v.note })}><Field label={`Why you disagree with: ${what}`} name="note" defaultValue={old?.note} maxLength={1000} /></Form></details>
    </div>
  );
}
