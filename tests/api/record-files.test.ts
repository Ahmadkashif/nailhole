import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, pdf, signUp, upload } from "./helpers";
import { addCharge, addMoveout, addSpot } from "./made";

test("a member can't delete the photos or the receipt behind a statement that was sent", async () => {
  const o = await signUp(), member = await join(o), m = await addMoveout(o), s = await addSpot(o, m), c = await addCharge(o, m, { spotId: s });
  const receipt = (await o.ok("POST", `/api/charges/${c}/receipt`, upload("receipt.pdf", pdf))).charge.receipt_file as string;
  await o.ok("PUT", `/api/charges/${c}`, { approved: true });
  await o.ok("POST", `/api/moveouts/${m}/send`, { on: "2026-12-05", how: "first", sure: true });
  const spot = db().prepare("select before_file, after_file from spot where id = ?").get(s) as { before_file: string; after_file: string };
  for (const id of [spot.before_file, spot.after_file, receipt]) {
    expect((await member.call("DELETE", `/api/files/${id}`)).status).toBe(409);
    expect((await o.get(`/api/photos/${id}`)).status).toBe(200);
  }
});
