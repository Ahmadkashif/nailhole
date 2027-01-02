// The daily U.S. Treasury yield curve rate for 1 year on the first business day of each year, in percent. Maryland's deposit interest uses it.
// Copied by us from the official page on the date shown. Add a line each January.
import type { Source } from "../types.ts";
export const yearRates: Record<number, number> = { 2015: 0.25, 2016: 0.61, 2017: 0.89, 2018: 1.83, 2019: 2.6, 2020: 1.56, 2021: 0.1, 2022: 0.4, 2023: 4.72, 2024: 4.8, 2025: 4.17, 2026: 3.47 };
export const treasury: Source = { title: "U.S. Treasury, daily par yield curve rates, 1 year", url: "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve", read: "2027-01-02" };
export const marylandTool: Source = { title: "Maryland's rental security deposit calculator", url: "https://dhcd.maryland.gov/housing/renter-landlord-resources/rental-security-deposit-calculator", read: "2027-01-02" };
