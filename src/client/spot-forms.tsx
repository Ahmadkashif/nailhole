"use client";
import { useId, useState } from "react";
import { shrink } from "./photos";
import { Field, Form } from "./form";
import { send } from "./send";

async function put(spot: string, side: "before" | "after", file: File) { const f = new FormData(); f.set("side", side); f.set("file", await shrink(file)); await send(`/api/spots/${spot}/photo`, f); }
function Pick({ label, name, required }: { label: string; name: string; required?: boolean }) {
  const id = useId(), [url, setUrl] = useState("");
  return <p className="pick"><label htmlFor={id}>{url ? <img src={url} alt="" /> : <span aria-hidden="true">+</span>}{label}</label><input id={id} type="file" name={name} accept="image/*" required={required} onChange={(e) => { const f = e.target.files?.[0]; setUrl((old) => { if (old) URL.revokeObjectURL(old); return f ? URL.createObjectURL(f) : ""; }); }} /></p>;
}
/** One place in the home, with its two photos. */
export function SpotForm({ moveout, rooms }: { moveout: string; rooms: string[] }) {
  const list = useId();
  return (
    <Form button="Add this spot" action={async (v, form) => {
      const g = new FormData(form), { spot } = await send<{ spot: { id: string } }>(`/api/moveouts/${moveout}/spots`, { room: v.room, name: v.name });
      try { for (const side of ["before", "after"] as const) { const f = g.get(side); if (f instanceof File && f.size) await put(spot.id, side, f); } } catch (e) { await send(`/api/spots/${spot.id}`, undefined, "DELETE").catch(() => {}); throw e; }
      window.location.assign(`/app/moveouts/${moveout}/spots/${spot.id}`);
    }}>
      <div className="two"><Field label="Room" name="room" list={list} maxLength={80} /><Field label="Spot, such as wall by the window" name="name" maxLength={120} /></div>
      <datalist id={list}>{[...new Set([...rooms, "Living room", "Kitchen", "Bathroom", "Bedroom", "Hall"])].map((r) => <option key={r} value={r} />)}</datalist>
      <div className="two"><Pick label="Move-in photo" name="before" /><Pick label="Move-out photo" name="after" required /></div>
      <p className="quiet">Stand in about the same place for both. A very large photo is made smaller, to 1,600 pixels on its longer side. For small damage, take the photo from close by.</p>
    </Form>
  );
}
export function Replace({ spot, side, has }: { spot: string; side: "before" | "after"; has: boolean }) {
  const id = useId(), [say, setSay] = useState(""), what = side === "before" ? "move-in" : "move-out";
  return <span className="replace"><input id={id} type="file" accept="image/*" className="hid" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setSay("Sending the photo"); try { await put(spot, side, f); window.location.reload(); } catch (x) { setSay((x as Error).message); } }} /><label htmlFor={id} className="linky">{has ? `Change the ${what} photo` : `Add a ${what} photo`}</label> <span role="status">{say}</span></span>;
}
