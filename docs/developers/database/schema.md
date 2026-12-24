# The Prisma schema

Prisma schemas are split into multiple domain-specific files in `src/prisma/schema/`:
- `schema.prisma`: main configuration, generator and datasource
- `user.prisma`, `group.prisma`, `cms.prisma`, and so on: domain models

The Prisma client is generated to `generated/pn-prisma/` outside the src folder, and beside it, by a generator of our own that `schema.prisma` names, the table map in `generated/table-map/`, see [The local cache](../architecture/services/caches.md).

## After a schema change

To remigrate the db, just restart the dev container, which applies any pending migrations when it starts.
To regenerate the client library from the schema file run:

```bash
npx prisma generate
```

in the omegaweb-next container

A schema change reaches the database through a migration, see [Migrations](migrations.md).
