export type StateId = "AZ" | "DE" | "IA" | "MD" | "MN" | "MT" | "PA" | "VA" | "VT";
/** Dates are plain calendar dates, YYYY-MM-DD. Money is whole cents. */
export type Tenancy = {
  state: StateId;
  /** The day the lease or tenancy ended. */
  ended: string;
  /** The day the tenant gave the home back. */
  left: string;
  /** The day the tenant gave a forwarding address, if they did. */
  address: string | null;
  /** The day the tenant asked for the deposit back, if they did. Arizona only. */
  asked: string | null;
  depositCents: number;
  /** The day the whole deposit was paid. Needed for interest. */
  paid: string | null;
  /** Maryland only: the yearly rate that applies, in percent, when it is above 1.5. */
  ratePercent: number | null;
};
export type ChargeKind = "damage" | "cleaning" | "rent" | "utility" | "other";
export type Verdict = "damage" | "wear" | "before" | "unsure";
export type Charge = {
  id: string; kind: ChargeKind; where: string; what: string;
  /** For damage: what a person decided after looking at the photos. */
  verdict: Verdict | null;
  /** The full cost of the work. */
  costCents: number;
  /** A repair is charged in full. A replacement is reduced for age. */
  work: "repair" | "replace";
  /** How long the thing usually lasts, and how old it was at move-out, in months. */
  lifeMonths: number | null; ageMonths: number | null;
  /** The person's own lower amount, with the reason. */
  setCents: number | null; reason: string;
  before: number; after: number; receipts: number;
  /** Cleaning in Montana: the written notice was given. */
  noticeGiven: boolean;
  approved: boolean;
};
export type Source = { title: string; url: string; read: string };
