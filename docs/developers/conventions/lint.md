# Lint

To lint the project (TS/JS) run

```bash
npm run lint
```

To auto-fix linting errors run

```bash
npm run lint:fix
```

`npm run lint -- --fix` fixes them too.

To lint style files (CSS/SCSS) run

```bash
npm run lint:style
```

To auto-fix style linting errors run

```bash
npm run lint:style -- --fix
```

The rules are in `eslint.config.ts`.

## Variable names

Use full variable names in callbacks. Single-letter identifiers are not allowed, per the ESLint `id-length` rule. Use the domain name itself, such as `group => group.id` or `user => user.id`, as long as there are no collisions.

## File and folder names

ESLint holds the names of files to where they are:

| Where | Files | Folders |
|---|---|---|
| `src/app/_components/` | `.tsx` and `.module.scss` in `PascalCase`, `.ts` in `camelCase` | `PascalCase` |
| `src/app/_pageKits/`, `src/app/_capabilities/` | The same | `camelCase` |
| The rest of `src/app/` | The same, except the names Next.js gives a meaning, such as `page.tsx` and `route.ts` | `kebab-case`, since they are the address, with `[param]`, `(group)` and `_private` |
| `src/services/` | `camelCase` | `camelCase` |
| `src/lib/` | `camelCase` | `camelCase` |
| `src/contexts/` | `.tsx` in `PascalCase` | `camelCase` |
| `src/hooks/` | `.ts` in `camelCase` | Any |
| `src/prisma/schema/` | `camelCase` | Any |
| `tests/` | `.test.ts` in `camelCase` | Any |

The few exceptions, such as `ClientCapabilities.ts`, are named in `eslint.config.ts`.

## Other rules you will meet

- A line is at most 125 characters.
- A type is written with `type`, not `interface`, and imported with `import type`.
- No import goes up a folder with `../`. Use an alias, see [Path aliases](../architecture/path-aliases.md).
