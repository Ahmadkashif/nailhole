// Written by us from the official text at each link. Not legal advice. Read on the date shown.
import type { Source, StateId } from "../types.ts";
export type Rule = {
  name: string; cite: string; source: Source;
  days: number; weekdays?: true;
  /** What starts the clock: the earlier or later of these days. */
  starts: "earlier" | "later" | "ended" | "left"; needs?: "address" | "asked";
  startWords: string;
  /** A shorter deadline when nothing is kept. */
  nothingKept?: number;
  missed: string;
  send: string;
  /** Things to do or know that the statement can't do for you. */
  also: string[];
};
const read = "2026-12-31", again = "2027-01-02";
export const states: Record<StateId, Rule> = {
  AZ: { name: "Arizona", cite: "A.R.S. 33-1321", source: { title: "Arizona Revised Statutes 33-1321", url: "https://www.azleg.gov/ars/33/01321.htm", read: again },
    days: 14, weekdays: true, starts: "later", needs: "asked", startWords: "the tenancy ended, the home was given back and the tenant asked for the deposit",
    missed: "The tenant may recover what they are due, plus twice the amount wrongly kept.",
    send: "Mail the list and any refund by first class mail to the tenant's last known home, unless they agreed to something else in writing.",
    also: ["Weekends and legal holidays don't count. We leave holidays in, so our date can be a little early, never late.", "The tenant may be present at the move-out inspection. If they ask, tell them when it is.", "The tenant has 60 days from mailing to dispute the list."] },
  DE: { name: "Delaware", cite: "25 Del. C. 5514", source: { title: "Delaware Code, title 25, section 5514", url: "https://delcode.delaware.gov/title25/c055/index.html", read: again },
    days: 20, starts: "ended", startWords: "the rental agreement ended",
    missed: "You are treated as agreeing that no payment for damage is due, and the tenant may claim double the amount wrongly kept.",
    send: "Send the list, with the estimated cost of each repair, and the refund to the forwarding address the tenant gave in writing.",
    also: ["If you hold a pet deposit, damage by the animal comes out of that first.", "The tenant has 10 days after receiving the payment to object in writing.", "The law says to provide the list and the payment within 20 days. Don't count on a letter mailed on the last day."] },
  IA: { name: "Iowa", cite: "Iowa Code 562A.12", source: { title: "Iowa Code 2027, section 562A.12", url: "https://www.legis.iowa.gov/docs/code/562A.12.pdf", read: again },
    days: 30, starts: "ended", needs: "address", startWords: "the tenancy ended and the tenant gave a mailing address",
    missed: "You lose the right to keep any of the deposit.",
    send: "Send the refund or a written statement with the specific reason for each amount. For damage, say what the damage is.",
    also: ["Keeping a deposit in bad faith can cost up to twice the monthly rent on top of the tenant's losses.", "Interest the deposit earned in the first five years of the tenancy is yours. What it earned after that isn't, so we ask you for the amount."] },
  MD: { name: "Maryland", cite: "Md. Real Property 8-203", source: { title: "Maryland Code, Real Property, section 8-203", url: "https://mgaleg.maryland.gov/mgawebsite/Laws/StatuteText?article=grp&section=8-203", read: again },
    days: 45, starts: "ended", startWords: "the tenancy ended",
    missed: "You lose the right to keep any of the deposit for damage, and the tenant may claim up to three times the amount wrongly kept.",
    send: "Mail the list of damage, with what each repair cost you, by first class mail to the tenant's last known address. Put the receipt or estimate for each charge in the same envelope. The PDF doesn't hold them.",
    also: ["The deposit earns simple interest for each full month: the one-year U.S. Treasury rate of the year's first business day, or 1.5% a year, whichever is higher. We use the rate of the year each month began in.", "Leases from before January 1, 2015 earn 3% a year. We don't work that out, so we ask you for the amount.", "The list must come with papers that show the work or materials. An estimate will do at first. When the work is done, tell the tenant in writing and send the final invoice. If it cost less, return the difference within 30 days.", "The tenant may be present at the inspection if they asked by certified mail at least 15 days before moving.", "A tenant who was evicted or abandoned the home has other rules, in subsection (h). Don't use our date for them."] },
  MN: { name: "Minnesota", cite: "Minn. Stat. 504B.178", source: { title: "2026 Minnesota Statutes, section 504B.178", url: "https://www.revisor.mn.gov/statutes/cite/504B.178", read: again },
    days: 21, starts: "ended", needs: "address", startWords: "the tenancy ended and the tenant gave a mailing address",
    missed: "The tenant may claim the amount you kept and the same amount again as a penalty, with interest.",
    send: "Mail the refund or a written statement with the specific reason for each amount, first class, to the address the tenant gave.",
    also: ["The deposit earns simple interest of 1% a year.", "Keeping a deposit in bad faith can cost up to $500 more.", "If the building was condemned, you have 5 days, not three weeks. Don't use our date.", "You must tell the tenant they can ask for a move-out inspection and be there."] },
  MT: { name: "Montana", cite: "MCA 70-25-201 to 70-25-204", source: { title: "Montana Code Annotated 2025, 70-25-202", url: "https://mca.legmt.gov/bills/mca/title_0700/chapter_0250/part_0020/section_0020/0700-0250-0020-0020.html", read: again },
    days: 30, nothingKept: 10, starts: "earlier", startWords: "the tenancy ended or the home was given back, whichever came first",
    missed: "If you give no list, you lose the right to keep any of the deposit for damage or cleaning. The tenant may sue for what was wrongly kept, and the court can add lawyer's fees.",
    send: "Give the tenant a written list of rent, damage and cleaning charges with the refund, at the new address they gave or their last known one.",
    also: ["If there is no damage, cleaning or unpaid rent, the whole deposit is due within 10 days.", "You can only charge for cleaning after a written notice that says what to clean, and 24 hours for the tenant to do it. If the tenant left without telling you, the notice isn't needed, or you may leave it in the home and tell them by email, phone or text. Sent by certified mail, it counts from 3 days after mailing."] },
  PA: { name: "Pennsylvania", cite: "68 P.S. 250.512", source: { title: "Pennsylvania Landlord and Tenant Act of 1951, section 512", url: "https://www.legis.state.pa.us/WU01/LI/LI/US/HTM/1951/0/0020..HTM", read: again },
    days: 30, starts: "earlier", startWords: "the lease ended or the home was given back, whichever came first",
    missed: "You lose the right to keep any of the deposit or to sue for the damage. If you don't pay what is owed, the tenant may claim double.",
    send: "Send the written list of damage together with the refund.",
    also: ["After the second anniversary of the deposit, what it earns belongs to the tenant, less 1% a year for your costs. We can't know what your account paid, so we ask you for the amount.", "If the tenant didn't give a new address in writing, section 512(e) protects you. Send the list to the last address you have."] },
  VA: { name: "Virginia", cite: "Va. Code 55.1-1226", source: { title: "Code of Virginia, section 55.1-1226", url: "https://law.lis.virginia.gov/vacode/title55.1/chapter12/section55.1-1226/", read: again },
    days: 45, starts: "later", startWords: "the tenancy ended or the tenant left, whichever came last",
    missed: "If you fail on purpose, a court will order the deposit returned, with the tenant's losses and lawyer's fees.",
    send: "Give the tenant the written, itemized notice with any refund. With more than one tenant, make one check to all of them, unless each of them agreed to something else in writing.",
    also: ["Offer the tenant the chance to be at the inspection. It must happen within 72 hours of getting the home back.", "If the damage costs more than the deposit and needs a contractor, tell the tenant within the 45 days. You then have 15 more days for the itemized costs."] },
  VT: { name: "Vermont", cite: "9 V.S.A. 4461", source: { title: "Vermont Statutes, title 9, section 4461", url: "https://legislature.vermont.gov/statutes/section/09/137/04461", read },
    days: 14, starts: "left", startWords: "the tenant left, or you found out they had left",
    missed: "You lose the right to keep any of the deposit. If you fail on purpose, you owe double the amount wrongly kept, plus lawyer's fees.",
    send: "Hand over or mail the itemized statement and the refund to the tenant's last known address.",
    also: ["A seasonal home that isn't the tenant's main home has 60 days. We always show 14.", "Your town may have its own deposit rules."] },
};
/** Usual lives, for reducing a replacement by age. The first three are from the IRS; you can change any of them. */
export const lives: { id: string; name: string; months: number; from: "irs" | "ours" }[] = [
  { id: "carpet", name: "Carpet", months: 60, from: "irs" },
  { id: "appliance", name: "Stove or refrigerator", months: 60, from: "irs" },
  { id: "furniture", name: "Furniture", months: 60, from: "irs" },
  { id: "paint", name: "Interior paint", months: 36, from: "ours" },
  { id: "blinds", name: "Blinds or curtains", months: 60, from: "ours" },
  { id: "vinyl", name: "Vinyl floor", months: 120, from: "ours" },
  { id: "door", name: "Interior door", months: 240, from: "ours" },
  { id: "counter", name: "Countertop", months: 180, from: "ours" },
];
export const irs: Source = { title: "IRS Publication 527, table 2-1, recovery periods for rental property", url: "https://www.irs.gov/publications/p527", read };
