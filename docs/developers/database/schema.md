# The Prisma schema

Prisma schemas are split into multiple domain-specific files in `src/prisma/schema/`:
- `schema.prisma`: main configuration, generator and datasource
- `user.prisma`, `group.prisma`, `cms.prisma`, and so on: domain models

The Prisma client is generated to `generated/pn-prisma/` outside the src folder.

## After a schema change

To remigrate the db, just restart the dev container, which applies any pending migrations when it starts.
To regenerate the client library from the schema file run:

```bash
npx prisma generate
```

in the omegaweb-next container

A schema change reaches the database through a migration, see [Migrations](migrations.md).
