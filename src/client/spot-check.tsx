"use client";
import { useState } from "react";
import type { Mark } from "@/product/types";
import type { StateId } from "@/engine/types";
import { ChargeForm } from "./charge-form";
import { Pair } from "./pair";
import { check } from "./photos";
import { send } from "./send";

/** The two photos, what the check points at, and what a person says about each mark. */
export function SpotCheck({ id, moveout, state, room, name, before, after, first, fit: firstFit, locked }: { id: string; moveout: string; state: StateId; room: string; name: string; before: string | null; after: string | null; first: Mark[] | null; fit: number[] | null; locked: boolean }) {
  const [marks, setMarks] = useState(first), [fit, setFit] = useState(firstFit), [on, setOn] = useState<number | null>(null), [say, setSay] = useState(""), [busy, setBusy] = useState(false), [adding, setAdding] = useState(false);
  const save = async (next: Mark[], f = fit) => { await send(`/api/spots/${id}`, { marks: next, fit: f }, "PATCH"); setMarks(next); };
  const run = async () => {
    setBusy(true); setSay("Comparing the two photos on this device"); setOn(null);
    try {
      const r = await check(before!, after!), next = r.boxes.slice(0, 5).map(({ x, y, w, h }) => ({ x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) }));
      if (!r.lined) { setSay("We couldn't line these up. They may show different places, or be taken from too far apart. Decide by eye, or change a photo."); return; }
      setFit(r.matrix); await save(next, r.matrix);
      setSay(next.length ? `${next.length === 1 ? "One place looks" : `${next.length} places look`} different. Tap each one and decide.` : "Nothing stood out. Look for yourself too, small or faint marks can be missed.");
    } catch (e) { setSay((e as Error).message); } finally { setBusy(false); }
  };
  const same = async (i: number) => { try { await save(marks!.map((m, n) => (n === i ? { ...m, said: "same" } : m))); setOn(null); setSay(`Mark ${i + 1}: no charge.`); } catch (e) { setSay((e as Error).message); } };
  return (
    <div className="spot">
      <div><Pair before={before} after={after} fit={fit} alt={`${room}, ${name}`} pick={locked ? undefined : (i) => { setOn(i); setAdding(false); }} marks={(marks ?? []).map((m, i) => ({ ...m, label: `Mark ${i + 1}${m.said ? `, ${m.said === "same" ? "no charge" : "charged"}` : ", not decided"}`, tone: m.said ?? "open", on: on === i }))} />
        {!locked && before && after && <p><button type="button" disabled={busy} onClick={run}>{marks ? "Check again" : "Find what changed"}</button></p>}
        {!locked && !marks && <p><button type="button" className="second" disabled={busy} onClick={async () => { try { await save([]); setSay("Saved. You found nothing new here."); } catch (e) { setSay((e as Error).message); } }}>I looked, and nothing is new</button></p>}
        <p role="status">{say}</p></div>
      {!locked && <div className="decide">
        {on === null && !adding && <><h2>{marks?.length ? "Tap a mark, or add your own" : "See something?"}</h2><p>The check only points. You decide what is damage, what is normal wear, and what was there before.</p><button type="button" className="second" onClick={() => setAdding(true)}>Add a charge for this spot</button></>}
        {on !== null && <><h2>Mark {on + 1}</h2><p>Slide between the two photos. Is it new, and is it more than normal use?</p>{!adding && <p className="acts"><button type="button" onClick={() => setAdding(true)}>Write it down</button> <button type="button" className="second" onClick={() => same(on)}>Leave it out</button></p>}</>}
        {adding && <ChargeForm key={on ?? "own"} moveout={moveout} state={state} spot={id} room={room} done={async () => { if (on !== null && marks) await save(marks.map((m, n) => (n === on ? { ...m, said: "charged" } : m))); }} />}
      </div>}
    </div>
  );
}
