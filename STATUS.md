# Status of Nailhole, 2026-12-31

150 unit and API tests and 20 browser tests pass. The browser tests walk the full journey at laptop and phone size (360 pixels) on a production build. All of it also ran from a clean copy, where a backup was restored and the Docker image was built, started and asked for a sample. After that we changed how the font loads, fixed the move-out page, which was too wide on a phone, and made the width test stricter. The unit, API and browser tests ran again after those changes. The clean copy and Docker were not repeated.

| # | Criterion | State | Proof |
|---|---|---|---|
| 1 | Sample in one click, marked | passed | `journey.spec.ts`, "every state on the form" |
| 2 | Right deadline in nine states, others refused | passed | `statement.test.ts`, `moveouts.test.ts`. `journey.spec.ts`, "every state on the form" |
| 3 | Photos lined up in the browser, different rooms refused | passed | `compare.test.ts`. `journey.spec.ts`, "a landlord settles a deposit". 0 of 60 pairs of different rooms accepted |
| 4 | Beats laying one photo over the other on unseen rooms | passed | 55 of 60 against 3 of 60. See the README for the caveats |
| 5 | Nothing charged without a decision and approval | passed | `statement.test.ts`, `moveouts.test.ts` |
| 6 | Replacements charged for the use that was left | passed | `statement.test.ts`. `journey.spec.ts`, "a charge follows each kind" |
| 7 | PDF with photos, sums and the rule | passed | `moveouts.test.ts` |
| 8 | A sent statement is locked, reopening is recorded | passed | `moveouts.test.ts`, `journey.spec.ts` |
| 8b | After a statement was sent once, only an owner can delete the move-out, its spots and its charges | passed | `moveouts.test.ts`, "who can delete what". `journey.spec.ts`, "a member can correct" |
| 8c | Each sent statement that is reopened keeps its photos and receipts and prints again as it was sent, until an owner deletes the copy | passed | `versions.test.ts`, `journey.spec.ts` |
| 8d | Every "today" goes by the workspace's own time zone. The countdown goes by the later of that day and the day where the home is | passed | `today.test.ts`, `zone.test.ts`. `journey.spec.ts`, "invite, reset, export and delete" |
| 9 | Tenant's link limited to the sent statement. The page and its title name neither us nor the subject to a chat or the browser's history | passed | `share.test.ts`, `moveouts.test.ts`, `journey.spec.ts` |
| 10 | Workspaces are kept apart | passed | `isolation.test.ts`, every address with an id and every method |
| 11 | Plan limits, no pretend payments | passed | `plans.test.ts` |
| 12 | WCAG 2.1 AA checks, 360 pixels | passed | axe on every page in `journey.spec.ts` |

## What the owner needs to do, most important first
1. **Have a landlord and tenant lawyer read the nine rules** on the `/states` page, and the wording of the statement. We wrote them from each state's published code. No lawyer has seen them.
2. **Try the photo check on real move-outs.** It was measured only on computer-made rooms with damage drawn in. Three real homes, with permission, would show how much worse it gets.
3. Have a lawyer review the privacy and terms pages. Both are drafts.
4. Set `CONTACT_EMAIL` and the mail server. Until then, contact messages wait in the outbox (`npm run outbox`).
5. Add the Stripe keys, choose hosting and run a trademark search on the name.

## Website
Lighthouse on the production build, on this computer. Home and pricing: performance 94 to 100 on the phone setting over two runs, 100 on the laptop setting. States and sign-up, measured earlier while the computer was busy: 92 and 90 on the phone setting, 100 on the laptop setting. Accessibility is 100 everywhere. The home page is 206 to 218 KB before pictures. `npm audit` found no known problems.

## Changes to the shared base
- `tests/api/isolation.test.ts` used example notes. It now uses move-outs. Nothing else changed in it.
- `tests/e2e/helpers.ts` compared a page's width with the window's own width. A phone zooms out to fit a page that is too wide, so that hid the fault. It now compares with the screen size the test asked for.

## Known limits
- Several other states' sites refused automated requests or didn't answer, so we left those states out.
- About half of clean photo pairs get a false mark. A person decides about each one.
- A saved photo that is gone or damaged is named in the statement, and the page warns before it is sent. The check finds a missing file, a shortened one, and one that is no longer a picture. It can't see small damage inside a photo.
- When a statement was sent and reopened before this rule was added, the history shows which move-out it was. If all its charges are gone and two move-outs have the same home name, we can't tell, so that one isn't protected.
- Statements that were reopened before copies were kept show their day, sums and answers, but have no copy to download.
- The deadline's date comes from the home's dates and is the same everywhere. The days left are counted from the later of two days: today in the workspace and today in the home's state. So for some hours it can show a day too few, but not a day too many. Arizona uses Denver's time, which is an hour early for most of the state in summer.
- There is an export but no import. A backup restores everything, with the kept copies.
- HEIC photos work only where the browser can open them, which today means Safari.
- State laws change. Each rule shows the day we read it. Read them again at least once a year.
- Market figures come mostly from search summaries, and `docs/MARKET.md` says which.
- The name had a web search, not a trademark search.
- Stripe and email were tested with stand-ins, not real accounts.
