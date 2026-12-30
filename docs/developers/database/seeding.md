# Seeding

Every time the dev container starts, it applies any pending migrations and upserts the seed data, so your data survives restarts. To wipe the database and seed it from scratch, run the following command. It works whether or not the dev environment is running.

```bash
npm run docker:reseed
```

Run that same command once if your dev database predates migrations. A database left over from the old `db push --force-reset` workflow has no `_prisma_migrations` table, so the startup `migrate deploy` stops with P3005 ("the database schema is not empty") and the dev server never comes up. The reseed rebuilds it from the committed migrations, at the cost of the local data in it.

## Adding seed data

The seeder is in `src/prisma/seeder/src/`. `seed.ts` runs one function after the other, in an order that matters, since a row must
be there before another refers to it:

- `standardContent/` is what every installation needs. It runs in production too, on every deploy.
- `development/` is made up data, which runs only when `NODE_ENV` is `development`. Its functions are named `seedDev…`.

**A seed function must be safe to run again**, since it runs at every start of the dev container and never empties a table. It
upserts on something unique, or looks for the row first. Content users may edit is only made when it is missing, as the empty
`update` of `seedMail.ts` does, or a deploy would undo their changes.

A row that stands alone, and has something unique, is made with `createAndCount` and `{ onConflict: 'skip' }`. Most of what is made
with other rows, or by an operation of a service, goes through `upsert` in `upsert.ts`, which looks for it first. A few functions look
for it themselves, as those of the cabin and the dev news do. The classes, the omega membership groups and the study programmes are
brought up to omega's order by one update, whose count tells whether they are there.

A function is made with `defineSeedOperation`, which runs it with no authorizer, and is added to `seed.ts`. The text of a seeded cms
paragraph is a markdown file in `src/prisma/seeder/cms_paragraphs/`.

## The seed in production

Production runs the same `src/prisma/seeder/seed.ts` as development, but only the standard data of it. The file gives `seed` in
`src/prisma/seeder/src/seed.ts` the option `devData`, which is true only when `NODE_ENV` is `development`:

| Where | When it runs | What it seeds |
|---|---|---|
| Development | Every time the dev container starts, and in a reseed | `standardContent/`, then `development/` |
| Production | On every deploy, in the migrate job, after the migrations | `standardContent/` alone |

So production gets none of what `development/` makes, such as users, committees, permissions, events and the goods of the
shops.

**The reseed never runs in production.** It starts with `prisma7 migrate reset --force`, which wipes the database. The migrate job
runs `npm run migrate:deploy-and-seed`, which resets nothing, see [What a deploy runs](migrations.md#what-a-deploy-runs).
