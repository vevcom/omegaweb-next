# Testing

To run the tests run
```bash
npm run docker:test
```

The tests can also be run outside of docker using
```bash
npm run test
```
but this requires starting a database manually.

Tests use Jest with a custom Prisma test environment. When you run Jest without `npm test`, set `IGNORE_SERVER_ONLY=true`
yourself, or the files that are [for the server alone](../conventions/server-only-code.md) do not load.

- Tests located in `tests/` directory
- Custom Prisma test environment: `tests/PrismaTestEnvironment.ts`
- Test setup in `tests/setup.ts`
- The tests of the shared cache in Redis need `REDIS_URL` and are skipped without it, which the run says

## Writing tests

Full variable names are used in callbacks, see [Lint](../conventions/lint.md#variable-names).
