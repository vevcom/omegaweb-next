# Commands

| Command | What it does | More |
|---|---|---|
| `npm run docker:dev` | Starts the app | [Development](development.md) |
| `npm run docker:dev -- --mail` | Starts it with the mail server | [Mail in development](mail.md) |
| `npm run docker:dev -- --chat` | Starts it with the chat | [Chat in development](chat.md) |
| `npm run lint` | Lints the code | [Lint](../conventions/lint.md) |
| `npm run lint:fix` | Fixes the linting errors it can | [Lint](../conventions/lint.md) |
| `npm run lint:style` | Lints the styles | [Lint](../conventions/lint.md) |
| `npm run lint:style -- --fix` | Fixes the style linting errors it can | [Lint](../conventions/lint.md) |
| `npx tsc --noEmit` | Checks the types, also those of the tests | [Workflows](../conventions/workflows.md) |
| `npm run docker:test` | Runs the tests in Docker | [Testing](../testing/index.md) |
| `npm test` | Runs the tests on a database you started | [Testing](../testing/index.md) |
| `npm run test:coverage` | Runs them so and reports the test coverage | [Testing](../testing/index.md) |
| `npm run docker:migrate:dev -- --name <name>` | Makes a migration | [Migrations](../database/migrations.md) |
| `npx prisma generate` | Generates the Prisma client | [The Prisma schema](../database/schema.md) |
| `npm run docker:reseed` | Wipes the database and seeds it | [Seeding](../database/seeding.md) |
| `npm run docker:prisma-studio` | Opens Prisma Studio | [Database](../database/index.md) |
| `npm run app:configure -- <site>` | Makes the native projects that site's app | [Building a site's app](native-app.md) |
| `docker exec -it -w /workspaces/omegaweb-next pn-dev /bin/bash` | Opens a shell in the development container | [Getting started](index.md#development-container) |
| `./deploy/k3d/up.sh` | Runs the production images locally | [Trying the production images](../production/trying-the-images.md) |
