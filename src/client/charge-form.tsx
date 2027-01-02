"use client";
import { useId, useState } from "react";
import { lives } from "@/engine/data/states";
import { line } from "@/engine/statement";
import type { Charge, StateId } from "@/engine/types";
import { KIND, VERDICT } from "@/product/choices";
import type { ChargeRow } from "@/product/types";
import { money } from "@/product/words";
import { Field, Form } from "./form";
import { cents, dollars } from "./money";
import { send } from "./send";

const soft = (t: string) => { try { return cents(t); } catch { return null; } };
/** Adds or changes one charge. The amount is worked out as the person types, by the same rules as the statement. */
export function ChargeForm({ moveout, state, old, spot, room, start, spots, done }: { moveout: string; state: StateId; old?: ChargeRow; spot?: string | null; room?: string; start?: Charge["kind"]; spots?: { id: string; name: string }[]; done?: () => Promise<void> }) {
  const id = useId(), [kind, setKind] = useState<Charge["kind"]>(old?.kind ?? start ?? "damage"), [verdict, setVerdict] = useState<Charge["verdict"]>(old?.verdict ?? null), [work, setWork] = useState(old?.work ?? "repair"), [cost, setCost] = useState(old ? dollars(old.cost_cents) : ""), [life, setLife] = useState(old?.life_months ? String(old.life_months) : ""), [age, setAge] = useState(old?.age_months !== null && old ? String(old.age_months) : ""), [set, setSet] = useState(dollars(old?.set_cents)), [item, setItem] = useState(""), [file, setFile] = useState<File | null>(null);
  const damage = kind === "damage", free = damage && (verdict === "wear" || verdict === "before"), swap = damage && work === "replace" && !free;
  const now = line({ id: "", kind, where: "", what: "", verdict: damage ? verdict : null, costCents: soft(cost) ?? 0, work: damage ? work : "repair", lifeMonths: Number(life) || null, ageMonths: age === "" ? null : Number(age), setCents: soft(set), reason: "", before: 0, after: 0, receipts: 0, noticeGiven: false, approved: false });
  const picked = lives.find((l) => l.id === item);
  return (
    <Form className="charge-form" button={old ? "Save this charge" : "Add this charge"} action={async (v) => {
      const body = { kind, spotId: spot ?? (damage ? v.spotId || null : null), room: v.room ?? "", what: v.what, verdict: damage ? verdict : null, costCents: cents(v.cost, "cost") ?? 0, work: damage ? work : "repair", lifeMonths: swap && life ? Number(life) : null, ageMonths: swap && age !== "" ? Number(age) : null, setCents: cents(v.set, "lower amount"), reason: v.reason ?? "", noticeGiven: v.notice === "on", beyond: v.beyond === "on" };
      const { charge } = await send<{ charge: { id: string } }>(old ? `/api/charges/${old.id}` : `/api/moveouts/${moveout}/charges`, body, old ? "PATCH" : "POST");
      // A new charge goes away again when its receipt is refused, so a second try doesn't add it twice.
      if (file) { const f = new FormData(); f.set("file", file); try { await send(`/api/charges/${charge.id}/receipt`, f); } catch (e) { if (!old) await send(`/api/charges/${charge.id}`, undefined, "DELETE").catch(() => {}); throw e; } }
      await done?.();
      window.location.assign(`/app/moveouts/${moveout}#charge-${charge.id}`); if (window.location.pathname.endsWith(moveout)) window.location.reload();
    }}>
      {!spot && <p data-part="field"><label htmlFor={`${id}k`}>What is it?</label><select id={`${id}k`} value={kind} onChange={(e) => setKind(e.target.value as Charge["kind"])}>{Object.entries(KIND).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></p>}
      {damage && !spot && <p data-part="field"><label htmlFor={`${id}s`}>Photos of it</label><select id={`${id}s`} name="spotId" defaultValue={old?.spot_id ?? ""}><option value="">Choose a spot</option>{spots?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>{!spots?.length && <small>Add a spot with its photos first. A damage charge needs one.</small>}</p>}
      {damage && <fieldset className="verdict"><legend>Your decision</legend>{Object.entries(VERDICT).map(([k, n]) => <label key={k}><input type="radio" name={`${id}v`} required checked={verdict === k} onChange={() => setVerdict(k as Charge["verdict"])} />{n}</label>)}</fieldset>}
      <div className="two"><Field label="Room" name="room" defaultValue={old?.room ?? room} required={false} maxLength={80} /><Field label={damage ? "What you see, and what was done" : "What it is for"} name="what" defaultValue={old?.what} maxLength={500} /></div>
      {!free && <div className="two"><Field label={damage ? "Cost of the work, in dollars" : "Amount, in dollars"} name="cost" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
        <p data-part="field"><label htmlFor={`${id}f`}>Receipt or quote</label><input id={`${id}f`} type="file" accept="application/pdf,image/jpeg,image/png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><small>{state === "MD" && (damage || kind === "cleaning" || kind === "other") && "Maryland wants one. An estimate will do until the work is done. "}{old?.receipt_file ? "One is on file. A new one replaces it." : "PDF, JPEG or PNG."}</small></p></div>}
      {damage && !free && <fieldset className="verdict"><legend>The work</legend><label><input type="radio" name={`${id}w`} checked={work === "repair"} onChange={() => setWork("repair")} />Repair</label><label><input type="radio" name={`${id}w`} checked={work === "replace"} onChange={() => setWork("replace")} />Replace with new</label></fieldset>}
      {swap && <div className="three"><p data-part="field"><label htmlFor={`${id}i`}>Item</label><select id={`${id}i`} value={item} onChange={(e) => { setItem(e.target.value); const l = lives.find((x) => x.id === e.target.value); if (l) setLife(String(l.months)); }}><option value="">Something else</option>{lives.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>{picked && <small>{picked.from === "irs" ? "From the IRS table for rentals." : "Our own figure. Change it if you know better."}</small>}</p>
        <Field label="Usual life, in months" type="number" min={1} max={1200} value={life} onChange={(e) => setLife(e.target.value)} /><Field label="Age at move-out, in months" type="number" min={0} max={1200} value={age} onChange={(e) => setAge(e.target.value)} /></div>}
      {(kind === "cleaning" || kind === "other") && <p className="check"><label><input type="checkbox" name="beyond" required defaultChecked={!!old?.beyond} /> It is more than normal wear, and no repair or new item</label></p>}
      {kind === "cleaning" && state === "MT" && <p className="check"><label><input type="checkbox" name="notice" defaultChecked={!!old?.notice_given} /> I gave a written cleaning notice, and 24 hours to do it</label></p>}
      {!free && <details open={!!old?.set_cents || undefined}><summary>Charge less than this</summary><div className="two"><Field label="Lower amount, in dollars" name="set" inputMode="decimal" value={set} onChange={(e) => setSet(e.target.value)} required={false} /><Field label="Reason" name="reason" defaultValue={old?.reason} required={soft(set) !== null} maxLength={500} /></div></details>}
      <p role="status" className="comes-to">Comes to <strong>{money(now.cents)}</strong>. {now.how}.</p>
    </Form>
  );
}
