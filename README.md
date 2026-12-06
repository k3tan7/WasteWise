# WasteWise

A campus food planning and waste tracking prototype built with Next.js, Prisma and SQLite. The demo represents approximately 2,400 students and 200 staff/faculty, four daily meal sessions and two dining halls. Pushpa Devi Dining is approximately three times the capacity of Main Dining; the demo's 75/25 split is an assumption, not an assignment or observed attendance. Students may choose either hall.

The data, menus, users, waste and model results are synthetic. The estimate of 80–100 kg/day refers to **plate waste**; kitchen preparation waste and unserved food are additional streams. Existing stored demo snapshots are not automatically updated when seed code changes. Baseline comparisons are illustrative and do not establish actual savings.

## Local setup

Install dependencies with `npm ci`, copy `.env.example` to `.env`, set a unique `AUTH_SECRET`, and run `npm run dev`. The bundled SQLite database is a demo snapshot. `npm run db:seed` deletes and replaces all data in the configured database; run it only on a disposable demo database. Sign-in credentials are displayed on the demo login page.

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` to check the project. See [DEPLOYMENT.md](DEPLOYMENT.md) before deploying to Vercel.

## Current boundaries

The application tracks campus-wide meal sessions, not independent per-hall sessions. The existing attendance record holds one location per day, not a separate ID-card scan at each meal. Inventory uses aggregate stock, not batch-level expiry or FIFO. A complete surplus recovery workflow, multi-tenant isolation, durable Vercel storage, ID-card integration and production-ready security are not implemented. The model and reports use seeded assumptions until replaced by verified operational data.


## Persistent PostgreSQL on Vercel

The bundled SQLite database is a disposable demo and cannot keep changes in sync across Vercel instances. Connect a managed PostgreSQL database (for example, Neon through the Vercel Marketplace) to the project. Use `DATABASE_URL` or a `WASTEWISE_DATABASE_URL` supplied by a prefixed integration and remove or set `WASTEWISE_SQLITE_DEMO=false` for the target environment. Do not paste connection strings into source control.

Before deploying against a **new, empty** database, configure the same `DATABASE_URL` and `WASTEWISE_SQLITE_DEMO=false` locally, then run:

```sh
npm run db:generate
npm run db:push:postgres
npm run db:seed
```

The seed command deletes and replaces data, so use it only for a new disposable demo database. It does not migrate an existing SQLite database. For existing records, back up the database first and run `npm run db:reconcile-waste` to recompute meal waste totals and prediction scores from linked waste records. Meals without supporting food-waste records are left untouched. Deploy after initializing the database and configuring the environment. The Prisma client is generated for the configured provider during installation/build; use `npm run db:generate` after changing providers locally.
