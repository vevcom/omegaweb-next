# Production

Production is the installation [vivat](https://github.com/vevcom/vivat) describes. This repo holds the generic shape of an installation in `deploy/`, see `deploy/README.md`: the app, the worker, the migrate job, the database and Redis, with nothing about where it runs. Our domains, certificate, buckets, backups and the release that runs are vivat's business, see its page on [omegaweb](https://github.com/vevcom/vivat/blob/main/docs/developers/omegaweb/index.md). Publishing a GitHub release builds the images and opens a pull request there, and merging that one deploys it, see [Releasing a service](https://github.com/vevcom/vivat/blob/main/docs/developers/releasing.md). The same pull request moves these docs on the docs server to the release, so they describe the version that runs. While vivat has no docs server, it moves only production.

No nginx stands in front of the app. Next serves `/store/` itself (`src/app/(omegaweb)/store/[...path]/route.ts`), in dev and prod alike.

- [Signing in](signing-in.md): the auth domain and what the deployment needs for it.
- [Migrations](../database/migrations.md): what a deploy does to the database.
- [Mail](mail.md): the mail server, the mailboxes and outbound mail.
- [Trying the production images](trying-the-images.md): running them on your machine.

## Whether it works

`/api/status` says of each service whether it works, and why not, to those with the role `STATUS_READ_DETAILS`. `STATUS_KEY` is the key to it for the [status service](https://github.com/vevcom/status), and for when nobody can sign in, a secret the installation sets. See [The status of the site](../architecture/status.md).

## The key of the Server Actions

`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` is a **build argument**, not only a runtime environment variable. Next bakes it into the build during `next build` to encrypt Server Action IDs, and a runtime env var is not passed to the build - so a build without it generates a fresh random key every time, which invalidates any Server Action referenced by a page a client still has open across the deploy ("Failed to find Server Action"). The release workflow passes the repository secret of that name, so it keeps the same value across releases, and the images are private because it is inside them.
