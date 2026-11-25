# Deploying WasteWise

WasteWise is pre-configured to run out-of-the-box on Vercel with zero required environment variables:
- The bundled SQLite database (`prisma/dev.db`) is automatically traced and mounted to a writable copy in `/tmp/wastewise.db` per serverless instance.
- A built-in fallback `AUTH_SECRET` is provided, so sign-in and session cookies work immediately without manual setup.
- The committed demo database is pre-seeded with 30 days of campus operations up to the current date.

## Optional Environment Variables

If you wish to customize secrets, set these in **Vercel → Project → Settings → Environment Variables**:

| Variable            | Required | Notes                                                        |
| ------------------- | -------- | ------------------------------------------------------------ |
| `AUTH_SECRET`       | optional | 32+ characters. Overrides the default session signing key.  |
| `DATABASE_URL`      | optional | Defaults to the bundled SQLite DB (`file:./dev.db`).        |
| `STATION_INGEST_KEY`| optional | Shared device key for `POST /api/station/ingest`.            |

## The demo database on serverless

The demo ships as SQLite (`prisma/dev.db`, committed to the repo). Serverless
filesystems are read-only apart from `/tmp`, so `src/lib/db.ts` copies the
bundled database into `/tmp` once per instance and points Prisma at the copy.
`next.config.ts` traces `prisma/dev.db` into the deployment so the copy has a
source.

Trade-off: `/tmp` is per-instance and wiped when the instance is recycled, so
records you add on the deployed demo can disappear. That is fine for a demo
("Reset demo data" in Settings regenerates everything) but not for real use.

### The demo data is fixed at seed time

The committed database holds 30 days of history ending on the day it was last
seeded — not on the day it is opened. Every "today" figure (the dashboard KPI
tiles, *Today's meals*, the station totals) compares against the real current
date, so a database seeded yesterday shows empty tiles and "No meals recorded
for today yet".

To bring it up to date, either:

- Sign in as an admin and use **Settings → Reset demo data**, which regenerates
the whole campus through today (on Vercel this writes to the `/tmp` copy), or
- Re-seed locally and redeploy:

  ```bash
  npm run db:seed
  ```

This is a property of the seeded demo, not a bug in the charts: the history
views stay fully populated regardless of when the database was generated.

### Upgrading to a persistent database

For durable data, move to a hosted Postgres (Neon, Supabase, Vercel Postgres):

1. Create the database and copy its pooled connection string.
2. In `prisma/schema.prisma` change `datasource db { provider = "sqlite" }` to
   `provider = "postgresql"`.
3. Set `DATABASE_URL` to the connection string in Vercel.
4. Create the schema and load the demo data:

   ```bash
   npx prisma db push
   npm run db:seed
   ```

The `/tmp` copy in `src/lib/db.ts` only runs for `file:` URLs, so it becomes a
no-op once a Postgres URL is configured.

## Deploy checklist

```bash
npm run typecheck
npm run build
```

Then, on the deployed URL:

1. `/login` loads and shows the demo accounts.
2. Signing in with `admin@wastewise.demo / admin123` reaches `/dashboard`.
3. `/dashboard` shows KPIs and the waste/demand charts.
