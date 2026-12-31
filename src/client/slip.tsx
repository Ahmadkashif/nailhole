import type { ReactNode } from "react";
import type { Statement } from "@/engine/statement";
import { money } from "@/product/words";
/** The sum at the bottom of every statement. */
export function Sum({ s, children }: { s: Pick<Statement, "depositCents" | "interestCents" | "lines" | "refundCents" | "owedCents">; children?: ReactNode }) {
  const off = s.lines.reduce((n, l) => n + l.cents, 0);
  return <dl className="sum"><div><dt>Deposit held</dt><dd>{money(s.depositCents)}</dd></div>{s.interestCents > 0 && <div><dt>Interest you owe</dt><dd>{money(s.interestCents)}</dd></div>}{children}<div><dt>Charges</dt><dd>{off ? `-${money(off)}` : money(0)}</dd></div><div className="total"><dt>{s.owedCents ? "Tenant still owes" : "Refund to tenant"}</dt><dd>{money(s.owedCents || s.refundCents)}</dd></div></dl>;
}
