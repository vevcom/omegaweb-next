# Routes and links

The pages of the sites are declared in `routes.ts` files. Both the links to a page and what the page reads out of its address
come from its declaration, so the two cannot disagree, and a link to a page that does not exist does not compile.

**Every page is declared in the `routes.ts` of its part.** A part is a top-level folder of a site's addresses, such as
`src/app/(omegaweb)/committees/`. The frontpage of a site is a part too, and so is a page kit where it is mounted. Folders in
parentheses are not counted. `tests/app/routeFolders.test.ts` fails when a page is not declared, when a declared page has no
folder, and when a page does not take its route.

## Declaring pages

This is trimmed from `src/app/(omegaweb)/committees/routes.ts`:

```ts
export const committeeRoutes = routes({ site: 'OMEGAWEB', mount: '/committees' }, {
    list: page('/', {}, { query: { search: QueryParams.search } }),
    committee: dynamicPage('[shortName]', by<Committee>().name('shortName'), {
        members: page('members'),
    }),
})
```

- **`page`** is a page whose folder has a fixed name. The one where the part is mounted is `'/'`. The pages under it come second.
- **`dynamicPage`** is a page whose folder has a name in brackets, which is data. **`dynamicFolder`** is the same for a folder
  that has pages under it and none of its own.
- **`by<Model>()`** says which fields of a model stand in the address. `by<Committee>().name('shortName')` is a kind with one
  field, and `by<Company>().nameAndId({ name: 'name', id: 'id' })` one with several.

The kinds are in `src/lib/routes/segments.ts`, the one place data in an address is encoded and decoded. Where no kind fits, add one
there, and never an encoding in the part. A `[...param]` takes a kind of several texts and a `[param]` a kind of one, or it does not
compile. `oneOf(field, values)`, in the same file, is for data that is one of a few values.

A `routes.ts` is read by services and client components too, so ESLint lets it import only what a declaration takes.

## Linking to a page

```tsx
<SiteLink to={committeeRoutes.committee(committee).members}>Medlemmer</SiteLink>
```

A page named by data is a function of it, and takes any object with the fields that are bound. `SiteLink` and `ButtonLink` take
the link as `to`, and `siteRedirect` and the `push` of `useSiteRouter` take it as it is. `.query({ search })` adds the search
parameters the page declares, and `.hash('anchor')` a place on the page.

**A link never goes to a client component, but its `.href` does.** A link holds functions, which React refuses to send to the
browser. The `.href` is text, and `to` takes it too. It is also what a navigation definition or a notification is given.

An address that is no page, such as that of a file or another website, is the `href` of a `SiteLink`.

## The page takes its route

```tsx
const { page, generateMetadata } = serverPage({
    route: committeeRoutes.committee.members,
    operation: async ({ params }) => {
        const committee = await getCommittee(params.shortName)
        // ...
    },
    // ...
})
```

- `params` has a member for each name in brackets, with those of the pages above. A kind with one field gives its value, and one
  with several an object, as `params.nameAndId.id`.
- They are decoded already, so a page never calls `decodeURIComponent` or `parseInt` on one.
- `searchParams` has the search parameters the page declares, each `null` when it is not in the address.
- **An address the route cannot read is a page not found**, such as one with letters where the id stands, or a
  number larger than any id. That is answered before `operation` runs, so also to one who may not see the page.

`serverLayout` takes the route of the page or the folder it stands at in the same way, without search parameters. Write
the route itself after `route:`, as above, since the test reads it from the source. What takes none is listed in the test, with the
reason.

## A page kit

A page kit is pages that several sites show. It is made with `PageKit`, in the `kit.ts` of its folder under `src/app/_pageKits/`,
from a function that gives its routes where it is mounted:

```ts
export const eventPageKit = PageKit(({ mount }: PageKitConfig<EventPagesConfig>) => routes(mount, {
    list: page('/'),
    event: dynamicPage('[nameAndId]', by<Event>().nameAndId({ name: 'name', id: 'id' }), {
        attendance: page('attendance'),
    }),
}))
```

`EventPagesConfig` is what differs between the mounts beside the address, such as the titles. A kit where nothing does leaves the
type out: `PageKit(({ mount }) => …)`.

**A page of the kit is declared in a file of its own**, under `pages/`. It takes what `serverPage` takes, and names its route. Its
`operation`, `metadata` and `render` are given the `mount`, the `config` and the `routes` too:

```tsx
export const eventPage = eventPageKit.page({
    route: 'event',
    operation: ({ params, config }) => readEvent(params.nameAndId.id, config.kindsToShow),
    metadata: event => ({ title: event.name }),
    render: ({ data: event, routes }) => <SiteLink to={routes.event(event).attendance}>Oppmøte</SiteLink>,
})
```

**A mount is a folder of a site**, with three things in it:

```ts
// config.ts
export const omegaEventPages: PageKitConfig<EventPagesConfig> = {
    mount: { site: 'OMEGAWEB', mount: '/events' },
    config: { titles: { current: 'Hvad der hender', archive: 'Hvad der har hendt' } },
}
// routes.ts
export const omegaEventRoutes = eventPageKit.routes(omegaEventPages)
// page.tsx, and one like it at the address of every other page of the kit
const { page, generateMetadata } = serverPage(eventsPage(omegaEventPages))
```

- A page file imports its own page and never a list of them, since Next sends a visitor the client components of every page the
  file reaches.
- `kit.ts` imports nothing of the server but types, since client components link through it, as
  `eventPageKit.routes(pages).list`. A client component is given what the mount gives the kit, and never the routes.
- A page added to a kit needs a page file at every mount. `tests/app/routeFolders.test.ts` fails without it.

## The old ways

`defineLinks`, the `links.ts` files, `omegaLinks` and addresses written with `appHref` still work, and some code uses them. They
are being removed, so new code uses routes.
