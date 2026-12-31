"use client";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { lay } from "@/engine/lay";

export type Spotted = { x: number; y: number; w: number; h: number; label: string; tone?: "open" | "charged" | "same"; on?: boolean };
/** The move-out photo with the move-in photo laid over it. Drag to wipe between them. `size` is the size the match was made at. */
export function Pair({ before, after, fit, marks, pick, alt, size = 640, eager, children }: { before: string | null; after: string | null; fit: number[] | null; marks: Spotted[]; pick?: (i: number) => void; alt: string; size?: number; eager?: boolean; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState(30), [wide, setWide] = useState(0), [shape, setShape] = useState(4 / 3), [was, setWas] = useState(4 / 3), both = before && after;
  useEffect(() => { const el = box.current!, see = new ResizeObserver(() => setWide(el.clientWidth)); see.observe(el); return () => see.disconnect(); }, []);
  const load = (set: (n: number) => void) => (el: HTMLImageElement | null) => { if (el?.complete && el.naturalWidth) set(el.naturalWidth / el.naturalHeight); };
  const long = (r: number) => (r >= 1 ? size : size * r), scale = wide / long(shape);
  return (
    <div className="pair">
      <div ref={box} className="stage" style={{ aspectRatio: shape }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {after ? <img src={after} ref={load(setShape)} onLoad={(e) => load(setShape)(e.currentTarget)} alt={`${alt}, at move-out`} fetchPriority={eager ? "high" : undefined} /> : <p className="none">No move-out photo</p>}
        {both && <div className="was" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}><img src={before} ref={load(setWas)} onLoad={(e) => load(setWas)(e.currentTarget)} alt={`${alt}, at move-in`} style={fit && wide ? { width: long(was) * scale, height: (long(was) * scale) / was, transform: lay(fit, scale) } : { width: "100%", height: "100%", objectFit: "cover" }} /></div>}
        {both && <span className="wipe" style={{ left: `${at}%` }} aria-hidden="true" />}
        {marks.map((m, i) => { const style = { left: `${m.x * 100}%`, top: `${m.y * 100}%`, width: `${m.w * 100}%`, height: `${m.h * 100}%` }; return pick ? <button key={i} type="button" className="mark" data-tone={m.tone ?? "open"} aria-pressed={!!m.on} aria-label={m.label} style={style} onClick={() => pick(i)}><b>{i + 1}</b></button> : <span key={i} className="mark" data-tone={m.tone ?? "open"} style={style}><b>{i + 1}</b></span>; })}
        {children}
      </div>
      {both && <label className="slide"><span>Move-in</span><input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label={`${alt}: slide between move-in and move-out`} /><span>Move-out</span></label>}
    </div>
  );
}
