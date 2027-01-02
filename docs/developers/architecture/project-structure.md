# Project structure

```
src/
├── app/          # Pages, layouts and routes, by the app router of Next.js
├── auth/         # Who is asking, and what they may do: sessions, signing in and the authorizers
├── contexts/     # React contexts
├── hooks/        # React hooks
├── lib/          # What knows of no single service, such as dates and paging, and the clients of things outside the site
├── prisma/       # The database: the schema, the migrations and the seeder
├── services/     # The business logic, a folder for each domain
├── styles/       # Global styles: Tailwind's theme, and Ohma for the SCSS
├── typings/      # Type definitions
└── workers/      # Work that runs outside requests

generated/        # Made by `npx prisma generate` and not in git
├── pn-prisma/    # The Prisma client
└── table-map/    # The table map, by which the local cache forgets
```

What belongs to one service is in its folder under `src/services/` and not in `src/lib/`, also a helper the pages use, see
[Where a helper goes](services/folder-structure.md#where-a-helper-goes).

## The three sites

The app is three websites in one: Omega's, the career site and the revue's. Each is a route group of `src/app/`, `(omegaweb)`,
`(careers)` and `(revue)`, since each has a layout, a navigation and a theme of its own. The name of a route group is not
part of the address. `src/app/layout.tsx` is around all three, so it holds the document, the shared providers and
the corner that shows what is new in [the feed](notifications.md#the-corner), and no navigation and no theme.

Which domain shows which site is no business of the code. It is said by `sites.json`, see
[Development](../getting-started/development.md).

## What search engines are given

Each domain has a `/robots.txt` and a `/sitemap.xml` of its own, made in `robotsOfDomain.ts` and `sitemapOfDomain.ts` in
`src/app/`.

- **A sitemap lists the pages named in `pagesOf` there that a visitor may read**, whoever asks for it, and only on the domain of
  their canonical addresses. Not every such page is named: the comment above `pagesOf` says what is left out on purpose.
- **A new page a visitor may read is added to `pagesOf`**, and one no crawler should open to `notCrawled` in
  `robotsOfDomain.ts`.
- The process's `SharedCache` keeps each domain's sitemap as it keeps the answer of a shared read, see
  [The caches](services/caches.md).

## What the sites share

The folders of `src/app/` that start with `_` are no pages:

- `_components/` is the React components more than one page uses.
- `_capabilities/` is how the frontend reaches the services, in a tree that mirrors `src/services/`, see
  [The files of a service](services/folder-structure.md).
- `_pageKits/` is pages that several sites show, each in its own looks. See
  [A page kit](../frontend/routes.md#a-page-kit).

`src/app/api/` is the routes that are not pages, see [The API](api.md).
