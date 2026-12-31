import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  /** Move-outs added in the past year. In a sample, the five that came with it are free, so a visitor can add their own. */
  "move-outs": (id) => (db().prepare("select count(*) n from moveout m join workspace w on w.id = m.workspace_id where m.workspace_id = ? and m.created_at > ? and not (w.sample = 1 and m.home like '% Example %, Sampleton')").get(id, new Date(Date.now() - 365 * 86_400_000).toISOString()) as { n: number }).n,
};
