import { sentOf } from "@/product/moveouts";
import { type Answers, type MoveoutRow, TenantAnswer } from "@/product/types";
import { visitor } from "@/server/api";
import { Oops } from "@/server/errors";

/** The tenant agrees with one charge or disputes it. */
export const POST = visitor<MoveoutRow>("moveout", async ({ visit, body }) => {
  const g = await body(TenantAnswer), sent = sentOf(visit.row), line = sent?.statement.lines.find((l) => l.charge.id === g.charge);
  if (!line) throw new Oops(409, "The statement has changed. Reload the page.");
  if (g.say === "dispute" && !g.note) throw new Oops(400, "Say why you disagree.");
  const old = JSON.parse(visit.row.answers ?? "{}") as Answers, answers: Answers = { ...old, [g.charge]: { say: g.say, note: g.say === "dispute" ? g.note : "" } };
  visit.update({ answers: JSON.stringify(answers), answered_at: new Date().toISOString() });
  visit.record(visit.row.tenant, g.say === "agree" ? "tenant.agreed" : "tenant.disputed", `${visit.row.home}: ${line.charge.what}`, old[g.charge], answers[g.charge]);
  return { answers };
});
