# Who buys Nailhole, and what they might pay

Checked on 2026-12-31. "Search only" means we saw a search summary and didn't open the page. Prices from summaries can be old: check them before quoting one.

## Who buys, and how many

| Fact | Source | How checked |
|---|---|---|
| About 49.5 million rental homes in the US. Individuals own 70.2% of the properties and 37.6% of the homes | [CRS R47332](https://www.everycrsreport.com/reports/R47332.html), from the 2021 survey | Search only |
| In 2024 individuals owned 58.8% of rental homes in buildings of 2 to 4 homes | [NMHC, 2026](https://www.nmhc.org/research-insight/research-notes/2026/who-owns-americas-apartments-ownership-patterns-across-property-sizes-and-markets/) | Search only |
| Individuals still own most rental properties in 2024 | [HousingWire](https://www.housingwire.com/articles/small-investors-housing-supply/) | Search only |

**Our estimate.** 37.6% of 49.5 million is about 18.6 million homes owned by individuals. About one renter household in five moves in a year, so about 3.7 million move-outs a year. Our nine states hold about 14% of the US population, from memory, so about 500,000 of them. We found no count of landlords by number of homes. If a customer has three move-outs a year, that is room for about 170,000 customers. Treat it as a rough size, not a forecast.

## What they can buy today

| Choice | Price | What it does | Checked |
|---|---|---|---|
| A word processor and phone photos | $0 | Everything by hand, no deadline | Known |
| [Free PDF itemisation form](https://tenantscreeningbackgroundcheck.com/?p=3038430) | $0 | Adds up charges | Search only |
| [Nolo itemisation form](https://store.nolo.com/products/security-deposit-itemization-form.html) | Not seen | A legal form | Search only |
| [Deposit Letter PDF Generator](https://apps.apple.com/app/id6751270742) | $2.99, iPhone | A letter with charges | Search only |
| [Landlert](https://toolradar.com/tools/landlert) | $19 or $39 a month. Listings disagree | Return deadlines, alerts, itemised statements | Search only |
| [RentCheck](https://www.getrentcheck.com/plan-pricing) | About $1 to $1.75 a door each month | Inspections by tenants, side-by-side reports | Search only |
| [zInspector](https://www.capterra.com/p/176250/zInspector/pricing/) | From about $22 a month | Inspections, move-in and move-out comparison | Search only |
| [TenantCloud](https://www.tenantcloud.com/inspections) | From about $15 a month | Rent, leases and inspections | Search only |
| FairDeposit | $3 a home each month | AI compares photos and sorts wear from damage | Search only, not found again in a second search |

**Where rivals are strong.** They cover the whole tenancy, have phone apps, and have many reviews. FairDeposit and others offer an AI opinion on wear, which we refuse to give. RentCheck gets the tenant to take the photos.

**Where we aim to be better.** One yearly price below two or three months of the others. The deadline, with the law beside it. A replacement charge lowered for age, with the sum shown. An answer from the tenant for every line. Photos compared on your own device.

## Price

![Estimate of buyers and money left at five prices](demand.svg)

These are **our estimates**. Nobody has paid yet. Each row starts with 100 people who finish a first statement.

| Price a year | Share who pay | Customers | Takings | Cost to serve | Left over | Support hours |
|---|---|---|---|---|---|---|
| $19 | 19% | 19 | $361 | $149 | $212 | 3.8 |
| $29 | 16.5% | 16.5 | $479 | $134 | $345 | 3.3 |
| **$39** | **14%** | **14** | **$546** | **$118** | **$428** | **2.8** |
| $59 | 8.5% | 8.5 | $502 | $77 | $425 | 1.7 |
| $79 | 5.5% | 5.5 | $435 | $53 | $382 | 1.1 |

**Demand.** A small landlord does this two or three times a year, so they compare the price with doing it by hand. $39 is about the cost of one hour of a handyman. Above about $50 it starts to look like full landlord software, and we expect a sharp drop.

**Supply at each price.** Under $20 there are forms and a letter app. From $19 a month, which is $228 a year, there are deadline trackers and inspection apps. We found nothing between them that covers photos, deadline and statement together.

**Cost to serve one customer for a year:** about $7. Ten move-outs with 20 photos each come to about 80 MB. We assumed $1 for hosting and backups, and $6 for 12 minutes of support. Card fees of 2.9% and 30 cents come on top. Check Stripe's current fees.

**Chosen:** $39 a year for ten move-outs, and $190 for a hundred. The estimate is flat between $39 and $59, so we took the lower one: it brings more customers and more word of mouth for the same money. Try $59 with new visitors once 50 people have paid.

**Known weak point.** The need comes a few times a year, so people may pay once and forget. Yearly billing helps, and a reminder about move-in photos would give a reason to come back. If fewer than 7 of the first 100 pay, test $15 for one move-out.

## First 100 customers
Nobody has been contacted. The owner sends these.

1. **The state deadline page.** People search for "how long to return a deposit in Virginia" in the week they need it. The page answers with a link to the law, and leads into a first statement.
2. **Landlord associations** in the nine states. Offer a ten-minute talk on deadlines and wear, with the sample home on screen.
3. **Small property managers** with 50 to 300 homes. They have a move-out every week. Offer to go through one real statement with them.
4. **Landlord groups online.** Answer deposit questions first, and follow each group's rules on links.
5. **Tenants who open a link.** Some will show it to their next landlord. The page carries our name.

**First message, to a small manager:**

> Subject: Deposit statements in [state]
>
> Hi [name],
>
> In [state] you have [days] days after a move-out to send the deposit statement. I made a tool that counts it, lines up your move-in and move-out photos, and writes the statement with a photo next to each charge.
>
> It doesn't decide what is damage. You do, and you approve each line before anything goes out.
>
> Would you try it on your next move-out? The first five are free, with no card. I'd like to know where it slows you down.
>
> [Owner's name]

## What the owner must supply
- A domain, and a trademark search on the name.
- Hosting with a disk that is backed up, and the address in `APP_URL`.
- A Stripe account with two yearly prices, and its keys.
- An email service and a contact address.
- A landlord and tenant lawyer to read the nine rule summaries, the statement, privacy and terms.
- Three real move-outs with photos, with permission, to test the photo check outside made-up rooms.
