# Deploying WasteWise

This repository currently uses SQLite. Vercel can run it as a **temporary demo**, but its writable `/tmp` filesystem is isolated per instance and can be erased at any time. Records can disappear or differ between visitors. Do not use it for real student, inventory or operational data.

1. Import the GitHub repository into Vercel and use the default Next.js build settings.
2. Set `AUTH_SECRET` to a unique random string of at least 32 characters in the Vercel project environment. Generate one with `openssl rand -hex 32`. Redeploy after setting it. The app defaults to the campus timezone `Asia/Kolkata`; optionally set `WASTEWISE_TIME_ZONE` to change it.
3. If Vercel already has a PostgreSQL `DATABASE_URL`, add `WASTEWISE_SQLITE_DEMO=true` for the target environment to explicitly select the bundled SQLite demo without removing the existing secret. This does **not** connect to PostgreSQL.
4. The bundled `prisma/dev.db` supplies a fixed historical demo snapshot. It will become stale as time passes; the dashboard shows the last demo date when that happens. In Settings, Reset demo data regenerates the snapshot on the current instance and **deletes all data on that instance**.
5. The seeded accounts and credentials are public demo credentials; do not expose this deployment to sensitive data or treat it as a secure production system.

The application does not currently support PostgreSQL: changing the Prisma provider alone is insufficient because the database initialization explicitly uses SQLite. A production deployment needs a persistent database, migrations, secure account provisioning, per-meal dining-hall scans and further authorization and operational validation before use. Do not configure a PostgreSQL URL until that work is completed; the app rejects incompatible URLs unless the explicit SQLite demo switch is enabled.

`STATION_INGEST_KEY` is needed only for the optional station ingest API. Hardware and ID-card integrations are not included.
