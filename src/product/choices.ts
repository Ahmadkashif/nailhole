// What a person can pick. Kept apart so pages can use it without the checking library.
export const HOW = { first: "First class mail", certified: "Certified mail", hand: "Handed over", email: "Email" } as const;
export type How = keyof typeof HOW;
export const KIND = { damage: "Damage", cleaning: "Cleaning", rent: "Unpaid rent", utility: "Utility bill", other: "Something else" } as const;
export const VERDICT = { damage: "Damage", wear: "Normal wear", before: "There before", unsure: "Not sure yet" } as const;
