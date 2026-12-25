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

Under `src/app/` a `.tsx` file and a `.module.scss` file are named in `PascalCase`, and so is a `.tsx` file under
`src/contexts/`. Every other file is in `camelCase`, also a `.tsx` file under `src/lib/`. Those Next.js gives a meaning, such
as `page.tsx`, have the name it gives them. Folders are in `camelCase` too, with two exceptions: under `src/app/_components/`
a folder is named as its components are, and the folders of the pages under `src/app/` are in `kebab-case`, since they are
the address of the page.

ESLint holds the names to this in the folders listed under `check-file` in `eslint.config.ts`, where the patterns and the few
files they leave out are. It does not check the others, such as `src/auth/`, where a file named for the one thing it exports is
written as that is, such as `Require.ts`.

## Other rules you will meet

- A line is at most 125 characters.
- A type is written with `type`, not `interface`, and imported with `import type`.
- No import goes up a folder with `../`. Use an alias, see [Path aliases](../architecture/path-aliases.md).
