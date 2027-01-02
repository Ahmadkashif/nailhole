import { z } from "zod";
import { states } from "../engine/data/states.ts";
import type { Charge, StateId, Tenancy } from "../engine/types.ts";
import type { Statement } from "../engine/statement.ts";

export type MoveoutRow = {
  id: string; home: string; tenant: string; mail_to: string; state: StateId; ended: string; left_on: string; address_on: string | null; asked_on: string | null;
  deposit_cents: number; paid_on: string | null; rates: string | null; interest_cents: number | null; dates_ok: string | null; sent_on: string | null; sent_how: How | null; sent: string | null; /** Stays after a reopening. */ last_sent_at: string | null; answers: string | null; answered_at: string | null; created_at: string; updated_at: string;
};
/** A statement that was sent and reopened. `sent` is empty when no copy was kept, or when an owner deleted it. */
export type VersionRow = { id: string; moveout_id: string; sent_on: string; sent_how: How; charges_cents: number | null; refund_cents: number | null; sent: string | null; answers: string | null; answered_at: string | null; removed_by: string | null; removed_at: string | null; created_at: string };
export type Mark = { x: number; y: number; w: number; h: number; said?: "same" | "charged" };
export type SpotRow = { id: string; moveout_id: string; room: string; name: string; before_file: string | null; after_file: string | null; marks: string | null; fit: string | null; created_at: string };
export type ChargeRow = {
  id: string; moveout_id: string; spot_id: string | null; kind: Charge["kind"]; room: string; what: string; verdict: Charge["verdict"]; cost_cents: number; work: Charge["work"]; life_months: number | null; age_months: number | null;
  set_cents: number | null; reason: string; receipt_file: string | null; notice_given: number; beyond: number; approved_by: string | null; approved_at: string | null; created_at: string;
};
/** What went out, kept as it was that day. */
export type Sent = { tenancy: Tenancy; statement: Statement; charges: Charge[]; photos: Record<string, { before: string | null; after: string | null; receipt: string | null }>; home: string; tenant: string; mailTo: string; from: string; /** The rule as it was printed. */ rule?: string; on: string; how: How; /** The day it was marked as sent. Not there in older ones. */ marked?: string };
export type Answers = Record<string, { say: "agree" | "dispute"; note: string }>;

import { type How, HOW, KIND, VERDICT } from "./choices.ts";
export * from "./choices.ts";
const keys = <T extends string>(o: Record<T, unknown>) => Object.keys(o) as [T, ...T[]];

const real = (d: string) => { const t = Date.parse(`${d}T00:00:00Z`); return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };
const day = z.string().regex(/^(19|20)\d\d-\d\d-\d\d$/, "Give a full date").refine(real, "That day doesn't exist");
const maybe = <T extends z.ZodType>(t: T) => t.nullable().default(null);
const cents = z.number({ error: "Give an amount" }).int().min(0, "The amount can't be below zero").max(100_000_000, "That amount is too high");
const line = (max: number) => z.string().trim().max(max);

const tenancy = z.object({
  home: line(200).min(1, "Give the home's address"), tenant: line(200).min(1, "Give the tenant's name"), mailTo: line(400).default(""),
  state: z.enum(keys(states), { error: "Choose one of the states we cover" }), ended: day, left: day, addressOn: maybe(day), askedOn: maybe(day),
  depositCents: cents.min(1, "Give the deposit"), paidOn: maybe(day), rates: maybe(z.record(z.string().regex(/^20\d\d$/), z.number().min(0, "A rate can't be below zero").max(25, "That rate is too high"))), interestCents: maybe(cents), /** The person looked at these dates again. */ datesRight: z.boolean().default(false),
});
export const NewMoveout = tenancy.superRefine((v, c) => {
  if (v.paidOn && v.paidOn > v.left) c.addIssue({ code: "custom", path: ["paidOn"], message: "The deposit can't be paid after the tenant left" });
});
export type NewMoveout = z.infer<typeof NewMoveout>;

const charge = z.object({
  kind: z.enum(keys(KIND)), spotId: maybe(z.string().max(64)), room: line(80).default(""), what: line(500).min(1, "Say what the charge is for"),
  verdict: maybe(z.enum(keys(VERDICT))), costCents: cents.default(0), work: z.enum(["repair", "replace"]).default("repair"),
  lifeMonths: maybe(z.number().int().min(1).max(1200)), ageMonths: maybe(z.number().int().min(0).max(1200)), setCents: maybe(cents), reason: line(500).default(""), noticeGiven: z.boolean().default(false), beyond: z.boolean().default(false),
});
export const NewCharge = charge;
export type NewCharge = z.infer<typeof NewCharge>;
export const Approve = z.object({ approved: z.boolean() });
export const Send = z.object({ on: day, how: z.enum(keys(HOW)), /** It really went out on that day, although it is marked after the deadline. */ sure: z.boolean().default(false) });
const part = z.number().min(0).max(1);
export const SpotChange = z.object({ room: line(80).min(1).optional(), name: line(120).min(1).optional(), marks: z.array(z.object({ x: part, y: part, w: part, h: part, said: z.enum(["same", "charged"]).optional() })).max(12).nullable().optional(), fit: z.array(z.number()).length(9).nullable().optional() });
export const TenantAnswer = z.object({ charge: z.string().max(64), say: z.enum(["agree", "dispute"]), note: line(1000).default("") });
