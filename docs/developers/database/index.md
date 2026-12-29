# Database

The database is PostgreSQL, reached through Prisma.

- [The Prisma schema](schema.md): how the schema files are split, and generating the client.
- [Prisma 8 beside Prisma 7](prisma-8.md): the two clients the app has while it moves from one to the other.
- [Migrations](migrations.md): how a schema change reaches the dev database and production.
- [Seeding](seeding.md): the seed data, and wiping the database.

## The Postgres version

The database runs the Postgres version in `deploy/base/postgres.env`. A development database made on an older major version does not open on a newer one, so after a bump, reset it once with `docker compose --env-file .env --env-file deploy/base/postgres.env -f docker-compose.dev.yml down -v` and start as usual.

## Looking into the database

Access Prisma Studio for database exploration:
```bash
npm run docker:prisma-studio
```
