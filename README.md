# Nailhole

Nailhole helps a small landlord settle a security deposit. It counts the deadline for their state, lines up the move-in and move-out photo of each spot, and marks what looks different. The landlord decides what is damage and what is wear, approves each charge, and gets a statement with the photos next to the charges. The tenant can agree or disagree with each one from a link.

It covers Arizona, Delaware, Iowa, Maryland, Minnesota, Montana, Pennsylvania, Vermont and Virginia. It isn't legal advice, and it never decides that something is damage.

![The home page](docs/screenshots/home-laptop.png)

## Run it

You need Node 24 or newer.

```sh
npm ci
npm run dev        # http://127.0.0.1:5208
```

Choose "Look round a sample" on the home page. It needs no account. The database and photos go into `./data`.

Or with Docker:

```sh
docker compose up --build
```

| Command | What it does |
|---|---|
| `npm test` | Engine and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Builds, then walks the full journey in Chrome at laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run seed` | Makes a sample workspace with its own sign-in |
| `npm run outbox` | Shows emails that were not sent because no mail server is set |
| `npm run backup` | Copies the database and photos to a new folder |

`GET /api/health` answers when the database can be used. Migrations run when the server starts.

## Settings

Copy `.env.example` to `.env`. Everything is optional on your own computer. In production you need `APP_URL` with https, `AUTH_SECRET`, `SMTP_URL`, `MAIL_FROM` and `CONTACT_EMAIL`. Payments switch on only when all four Stripe settings are there. Without them people get the free trial and nothing pretends to take money.

## Backup and restore

`npm run backup` is safe while the app runs. To restore, stop the app, move the current `DATA_DIR` aside, put the backup folder in its place, and start the app. Keep `AUTH_SECRET` the same, or everyone has to sign in again.

## How it works

- `src/engine/` has no framework code. `data/states.ts` holds the nine rules, each with its link and date, and `data/treasury.ts` the yearly rates for Maryland. `wording.ts` finds words in a charge that don't fit its kind. `statement.ts` works out deadlines, interest, charges and the refund. `compare.ts` lines two photos up and finds changes.
- `src/client/compare.worker.ts` runs the comparison in the browser, so comparing doesn't send photos anywhere. Saved photos are kept on the server for the statement.
- `src/product/` stores move-outs, photos and charges, and makes the PDF.
- `src/server/` is the account and workspace code.

A sent statement is stored as a copy. Later changes to the records don't touch it. Reopening it is written in the history.

## Measured against the simple way

The simple way is to lay one photo over the other and look for differences. We made 90 pairs from a computer-made office room that was not used while building: two standing points, changed light, JPEG loss, and damage drawn into 60 of them.

| Result | Nailhole | Laying one over the other |
|---|---|---|
| Lined up | 87 of 90 | doesn't try |
| Damage is the first mark | 51 of 60 | 1 of 60 |
| Damage is in the first three marks | 55 of 60 | 3 of 60 |
| Clean pairs with a false mark | 16 of 30 | 30 of 30 |

By kind, in the first three: peeling 16 of 17, stains 17 of 18, scratches 11 of 12, holes 11 of 13. It takes about half a second a pair. Pairs from two different rooms were accepted 0 times in 60.

Read these with care:
- The rooms are computer-made and we drew the damage. Real homes have moved furniture, worse light and years between photos. Expect worse.
- We chose the settings on 60 pairs from another room of the same set. We scored the office pairs once with them, and ran the same score again, unchanged, to check the script in this folder.
- It marks something in about half of clean pairs. That is why a person decides about every mark.
- Small nail holes and faint stains are missed more often.

To run it again, download the ICL-NUIM `traj1n` office frames, then `python3 tests/eval/pairs.py <frames> <new folder> 2 90` and `node tests/eval/score.ts <new folder>`.

## Limits

- Nine states. City rules and small exceptions are not covered. The date shown is the earlier one when a rule can be read two ways.
- No lawyer has reviewed the rules yet.
- Only carpet, appliances and furniture have a published useful life (an IRS tax table). The other lives are our own figures, marked as such.
- It doesn't suggest repair prices, mail anything or pay anything.
- Interest it can't work out: Pennsylvania deposits held over two years, Iowa deposits held over five, and Maryland leases from before 2015. The app asks for the amount, and the statement can't go out without it.
- Maryland's yearly Treasury rates are in `src/engine/data/treasury.ts`, up to 2026. Add a line each January. Until then the app asks the person for the rate of the new year.

See `docs/PRODUCT.md`, `docs/MARKET.md`, `STATUS.md`, `DATA_LICENSES.md` and `brand/BRAND.md`.

## Licence

AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
