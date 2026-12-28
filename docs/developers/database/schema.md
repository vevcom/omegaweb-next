# The Prisma schema

Prisma schemas are split into multiple domain-specific files in `src/prisma/schema/`:
- `schema.prisma`: main configuration, generator and datasource
- `user.prisma`, `group.prisma`, `cms.prisma`, and so on: domain models

The Prisma client is generated to `generated/pn-prisma/` outside the src folder, and beside it, by a generator of our own that `schema.prisma` names, the table map in `generated/table-map/`, see [The local cache](../architecture/services/caches.md).

## Two versions of Prisma

The app is on its way from Prisma 7 to Prisma 8, which has another client, and the two run side by side until every service has
moved. The schema files are those of Prisma 7, and both read them.

| | Prisma 7 | Prisma 8 |
|---|---|---|
| Command | `npx prisma7` | `npx prisma` |
| Config | `prisma7.config.ts` | `prisma.config.ts` |
| Generated to | `generated/pn-prisma/` | `generated/prisma8/`, the contract its client reads |
| Has the migrations | Yes | No |

**The command of Prisma 8 reports its use to Prisma** unless `PRISMA_DISABLE_TELEMETRY=1` is set. The npm scripts set it, a bare
`npx prisma` does not. `skills: { check: false }` in `prisma.config.ts` is another matter: it stops the command from asking for
copies of Prisma's instructions for coding agents in the project, which it otherwise looks for on disk at each run.

How the two work together, and how a service queries with 8, is under [Prisma 8 beside Prisma 7](prisma-8.md).

**A new value of an enum goes last in the schema**, since that is where a migration puts it in the database, and Prisma 8
refuses a database that has them in another order.

## After a schema change

To remigrate the db, just restart the dev container, which applies any pending migrations when it starts.
To regenerate the client library from the schema file run:

```bash
npm run generate
```

in the omegaweb-next container

A schema change reaches the database through a migration, see [Migrations](migrations.md).
