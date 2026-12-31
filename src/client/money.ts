/** Reads "85", "85.5" or "$1,450.00" as cents. Empty is null. */
export function cents(text: string | undefined, what = "amount"): number | null {
  const t = (text ?? "").trim().replace(/^\$\s*/, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (!t) return null;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) throw new Error(`Write the ${what} like 85 or 85.50.`);
  return Math.round(Number(t) * 100);
}
export const dollars = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(/\.00$/, ""));
