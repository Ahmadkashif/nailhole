import { notFound } from "next/navigation";
import { Oops } from "../server/errors.ts";
import { pageWorkspace } from "../server/page.ts";
import { whole } from "./moveouts.ts";
/** A move-out for a page, or the "not found" page. */
export async function pageRow(id: string) {
  const ws = await pageWorkspace();
  try { return { ws, w: whole(ws, id) }; } catch (e) { if (e instanceof Oops && e.status === 404) notFound(); throw e; }
}
