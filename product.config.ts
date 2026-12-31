/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  yearly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Nailhole",
  /** Short, lower case. Used for cookies and file names. */
  slug: "nailhole",
  port: 5208,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", yearly: 0, currency: "USD", limits: { members: 3, storageMb: 200, "move-outs": 5 } } as Plan,
  plans: [
    { id: "small", name: "Small", yearly: 39, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SMALL", limits: { members: 3, storageMb: 1000, "move-outs": 10 } },
    { id: "manager", name: "Manager", yearly: 190, currency: "USD", stripePriceEnv: "STRIPE_PRICE_MANAGER", limits: { members: 15, storageMb: 10000, "move-outs": 100 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg"],
  },
};
