# Seeding

Every time the dev container starts, it applies any pending migrations and upserts the seed data, so your data survives restarts. To wipe the database and seed it from scratch, run the following command. It works whether or not the dev environment is running.

```bash
npm run docker:reseed
```

Run that same command once if your dev database predates migrations. A database left over from the old `db push --force-reset` workflow has no `_prisma_migrations` table, so the startup `migrate deploy` stops with P3005 ("the database schema is not empty") and the dev server never comes up. The reseed rebuilds it from the committed migrations, at the cost of the local data in it.

The seed that runs in production is not this one, see
[What a deploy runs](migrations.md#what-a-deploy-runs).
