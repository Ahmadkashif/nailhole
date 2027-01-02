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
  /** Maryland only: the Treasury's 1-year rate for a year that isn't in our table yet, typed by a person. */
  rates?: Record<string, number> | null;
  /** Interest a person worked out, where the law asks for some and we can't. */
  interestCents?: number | null;
  /** The dates a person looked at again and confirmed: see `dateKey`. */
  sure?: string | null;
  /** An address was written down, maybe without the day it was given. */
  hasAddress?: boolean;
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
  /** Cleaning and "something else": a person says that it is more than normal wear and no repair. */
  beyond?: boolean;
  /** The move-in and the move-out photo are the same file. */
  samePhoto?: boolean;
  /** The day the move-out photo was added here. */
  photoOn?: string | null;
  /** The spot in the home that it belongs to. */
  spot?: string | null;
  approved: boolean;
};
/** A place in the home, as far as somebody has looked at it. */
export type Spot = { id: string; name: string; /** Marks nobody decided on. Null when the photos were never compared. */ open: number | null; /** A mark was called a charge. */ charged: boolean };
export type Source = { title: string; url: string; read: string };
