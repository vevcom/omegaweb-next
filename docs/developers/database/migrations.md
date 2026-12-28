# Migrations

Schema changes go through [Prisma Migrate](https://www.prisma.io/docs/orm/prisma-migrate), in development as well as production. The dev database is built from the committed migrations (the dev reseed uses `prisma7 migrate reset`), so a schema change only reaches it through a migration.

Whenever you change a schema file under `src/prisma/schema/`, generate a migration for it locally and commit the result:

```bash
npm run docker:migrate:dev -- --name <name>
```

It writes `src/prisma/migrations/<timestamp>_<name>/`, which must be committed. The dev database is built from migrations, so a schema change only reaches it through one.

This runs in a one-off container, so it works whether or not the dev environment is running. It applies the migration to your dev database (checking it against a Prisma shadow database) and writes a new folder under `src/prisma/migrations/` containing the SQL. Commit that folder. If the change requires backfilling existing rows - a new required column with no single sensible default, or a restructuring that has to carry data across - edit the generated `migration.sql` by hand before committing: `migrate diff` only ever emits plain DDL and will happily generate something that fails against a populated table.

## One migration per feature

A PR must contain at most one migration per feature or fix it introduces, as long as that work has never reached prod. The one exception is what Postgres refuses to do in a single transaction, such as using an enum value in the migration that adds it; the second migration then says so in a comment at its top.

Iterating on a schema locally before a PR is normal and produces several migrations; squash them into one before opening or updating the PR, by deleting the extra migration folders, resetting the dev database, and regenerating a single migration from the final schema.

Once a migration has shipped to prod, it is final and must never be edited, deleted, or squashed; a later change goes in a new migration. The one exception is a migration that [failed there](#when-a-migration-fails-in-a-deploy).

## What a deploy runs

Committed migrations are applied **automatically on every deploy**. The migrate job in `deploy/base` runs `migrate:deploy` before the app and the worker roll, and a failed migration stops the sync, so the old pods keep serving instead of the new code booting against a half-applied schema. `migrate:deploy` only runs migrations that have not been applied yet, never touches existing data outside of what a migration's SQL explicitly does, and is a no-op once everything is applied, so an ordinary deploy costs nothing.

The same job then runs the standard seed (`seed:data`, via `migrate:deploy-and-seed`). This is not the dev reseed - it never resets anything. Every standard resource is upserted: content users can edit through the site (special CMS, news, notification channels, study programmes, ...) is only created if missing, while content they cannot edit (standard images, special image collections) is brought in line with the source code, so e.g. a changed file in `standard_store/` reaches production on the next deploy. It writes the standard images' files, so the job has the same store as the app.

Migrations therefore run *before* the new code is serving, while the previous release may still be up. Keep each migration backward-compatible with the release before it: add columns nullable, backfill, and drop the old shape in a later release rather than in the same one.

The migrate job runs the `tools` image with the command overridden. A dedicated leaner stage was measured and abandoned: at 2.80 GB against `tools`' 2.81 GB it saved nothing, because the weight is all in the shared `base` layer (`npm ci` with devDependencies, the generated Prisma client) rather than in the source tree on top. Reusing `tools` means the job is the same image `worker` already runs, so it adds no build time at all. The `tools` image has no default command: the migrate job and `worker` each set their own.

## When a migration fails in a deploy

The release before goes on serving meanwhile, so there is time to look. Prisma has marked the migration as begun and not finished, and every `migrate deploy` after that refuses with P3009 and applies nothing. The migrate job tries twice, so the log of its second try says P3009 and not what went wrong.

1. Find the cause in the log of Postgres, which has the statement that failed and why. The log of the migrate job's first try may have it too, until the next sync deletes the job.
2. See which statements of `migration.sql` are in the database. Some may be, such as when the file has a `BEGIN` and `COMMIT` of its own.
3. Mend the cause, and see that the whole file can run again, since it does. A statement that is in and can be applied twice, such as one with `IF EXISTS`, is left as it is. One that cannot is undone by hand, after a backup of the database. One that can be neither applied twice nor undone, such as a value added to an enum, takes a new release whose file passes over it, as `ADD VALUE IF NOT EXISTS` does. Where the SQL itself is wrong, it also takes a new release with the file corrected.
4. Say that the migration is rolled back, which only changes Prisma's own record of it, and apply it again:

```bash
npx prisma7 migrate resolve --rolled-back <name>
npx prisma7 migrate deploy
```

`<name>` is the name of the folder, with its timestamp. Run them in the `tools` image of the release being deployed, with the `DB_URI` of the installation, since the image of the release before does not have the migration. Then sync again, so that the migrate job also runs the seed.

Use `resolve --applied <name>` instead of `--rolled-back` **only when every statement of the migration is in the database**. Prisma then never runs it, so what is missing stays missing.

## Where the history starts

Tracked history starts at `20260922000000_init`, which creates the whole schema from empty. It carries no history from the `db push` era: anything merged before migrations existed is simply part of that initial snapshot rather than a migration of its own. It therefore expects an **empty database**, as a new installation's is before its first deploy. Run it against a database that already has these tables but no migration history and `migrate deploy` stops before applying anything, with P3005 ("the database schema is not empty").
