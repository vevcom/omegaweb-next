# Omegaweb Next

Omegaweb Next is the website for Sanctus Omega Broderskab.

## Running it

With Docker running:

```bash
cp .env.default .env
cp sites.example.json sites.json
npm run docker:dev
```

The site is then at http://omegaweb.localhost:3000.
[Getting started](docs/developers/getting-started/index.md) has what to install and the rest of the setup, and
[Development](docs/developers/getting-started/development.md) what the commands do.

## Documentation

The documentation is in [docs/developers](docs/developers/index.md):

- [Getting started](docs/developers/getting-started/index.md), with the mail server and the chat in development
- [Architecture](docs/developers/architecture/index.md)
- [Frontend](docs/developers/frontend/index.md)
- [Database](docs/developers/database/index.md): migrations and seeding
- [Conventions](docs/developers/conventions/index.md)
- [Testing](docs/developers/testing/index.md)
- [Production](docs/developers/production/index.md), and [deploy/README.md](deploy/README.md) for the manifests

Documentation for those who use the website is in [docs/users](docs/users/index.md), in Norwegian. How the docs
are written is under [Writing docs](docs/developers/writing-docs.md).
