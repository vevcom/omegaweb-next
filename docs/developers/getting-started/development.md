# Development

## Starting the app

Copy `sites.example.json` to `sites.json`, which maps the development hosts to the sites and is mounted into the stack; the app does not start without it. Omega's site answers at http://omegaweb.localhost:3000, a name every browser resolves to your machine, and http://localhost:3000 sends you there. Signing in happens on http://auth.localhost:3000, the auth domain, which every site sends you to and back from, see [Signing in](../production/signing-in.md). Have the docker daemon running, then run:

```bash
npm run docker:dev
```

or run

```bash
docker compose --env-file .env --env-file deploy/base/postgres.env -f docker-compose.dev.yml up --build
```

The second env file names the Postgres version, shared with the production manifests in `deploy/`. The npm scripts pass it for you.

The app can also be started with the real mail server, see [Mail in development](mail.md), and with the
chat, see [Chat in development](chat.md).

## The containers

`npm run docker:dev` starts these services of `docker-compose.dev.yml`:

| Service | What it is |
|---|---|
| `omegaweb-next` | The app, with your `src/` mounted into it, so a change shows at once |
| `worker` | The [background workers](../architecture/workers.md). It does not reload, so restart it after a change to what it runs |
| `db` | PostgreSQL, on port 5432 of your machine |
| `stripe` | The Stripe CLI, see [Stripe in development](stripe.md) |

It shows the log of `omegaweb-next` alone, and stops them all when you stop it.

## Environment variables

`.env.default` holds the variables the app is configured with, with values for development, and `.env` overrides them. **A new variable is
added to `.env.default`**: Compose gives the containers both files, so it is named nowhere else for development.

A variable whose name starts with `NEXT_PUBLIC_` is sent to the browser, so it never holds a secret. In production it is baked in
when the image is built, as a build argument in the `Dockerfile`.

## Reinstalling node_modules

Since we are using volumes in dev, the dev container should keep itself up to date with your working directory. But you will need to reinstall packages manually in omegaweb-next upon changing package.json. Run:

```bash
npm ci
```

inside the omegaweb-next container
