"use client";
import type { Comparison, Picture } from "@/engine/compare";

/** Makes a phone photo smaller before it is sent, and turns HEIC into JPEG where the browser can read it. */
export async function shrink(file: File, max = 1600): Promise<File> {
  let img: ImageBitmap;
  try { img = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("This browser can't read that photo. Try a JPEG or PNG."); }
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height); img.close();
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error("This browser can't save that photo. Try another one.");
  return new File([blob], `${file.name.replace(/\.\w+$/, "") || "photo"}.jpg`, { type: "image/jpeg" });
}
async function pixels(url: string): Promise<Picture> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("We couldn't open one of the photos. Reload the page and try again.");
  const img = await createImageBitmap(await res.blob()), k = Math.min(1, 1280 / Math.max(img.width, img.height)), c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(img, 0, 0, c.width, c.height); img.close();
  return { width: c.width, height: c.height, data: x.getImageData(0, 0, c.width, c.height).data };
}
/** Compares two photos on this device, away from the page so it stays usable. */
export async function check(before: string, after: string): Promise<Comparison> {
  const [b, a] = await Promise.all([pixels(before), pixels(after)]), w = new Worker(new URL("./compare.worker.ts", import.meta.url), { type: "module" });
  try { return await new Promise<Comparison>((ok, no) => { w.onmessage = (e) => ok(e.data as Comparison); w.onerror = () => no(new Error("The photo check stopped. You can still decide by eye.")); w.postMessage({ before: b, after: a }); }); } finally { w.terminate(); }
}
