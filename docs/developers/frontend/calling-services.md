# Calling services

**IMPORTANT**: client components (`'use client'`) must NEVER import from `operations.ts`. They call server actions from `src/app/_capabilities/[domain]/`, where `capabilities.ts` beside `actions.ts` holds each action with its authorizer. Operations are server-only: they build on `serviceOperation.ts`, which imports `'@ow-server-only'`.

Server components call operations through the service's **server capabilities**, not through actions: `fooServerCapabilities` from the `serverCapabilities.ts` beside its `capabilities.ts`, `omegaquoteServerCapabilities.readPage({ params })`. A read action exists only when a client component needs it, so don't add one for a page.

## Server capabilities

**`ServerCapabilities.from(fooCapabilities, fooOperations)`** gives, at each entry of the capabilities and through its groups, a function that calls the entry's operation with the session of the request. It takes the operation's `params`, `data` and `implementationParams`, and nothing else: `session`, `caller` and `prisma` are type errors. It answers what the operation answers and throws what it throws, so a service error reaches `serverPage`, `withFallback` or a `Suspendful` as it is.

The compiler holds each operation to its entry, as `defineCapabilities` holds each action, so one of another entry or of another contract is refused. The operations' `internal` is not among them, and an entry whose operation is not given is a type error to call.

Operations that are not shaped as the contract are put on its keys in `serverCapabilities.ts`, as the committees' `groupType: committeeOperations`. A category's `search` is a function that makes the operation, so it is called there, `search: committeeOperations.search()`, or, where it takes a site's config, left out with `search: undefined`.

ESLint refuses importing an `operations.ts` under `src/app` outside `_capabilities/`, `api/`, `.well-known/`, the `route.ts` files of `(omegaweb)/docs/` and `sitemapOfDomain.ts`, but its types. A service file that holds operations under another name, as `groups/readExpandedOfAllTypes.ts`, it does not see. It also refuses importing a `serverCapabilities.ts` or `ServerCapabilities` in a `'use client'` file, but their types. It reads the import statements alone, so an `await import()` is not seen, nor what a client file only exports again.

## The session of a render

The session of a render is read once. All that asks for it in a render, which is `serverPage`, `serverLayout`, `Suspendful`, `withPageSession`, every server capability, the root layout and a server component that needs the session alone, asks `RenderCacheServerSession.fromNextAuth()`, from `@/auth/session/RenderCacheServerSession`, which has the render's local cache remember what `ServerSession` reads. A server component never calls `ServerSession.fromNextAuth()` itself, which reads it again: under `src/app`, but in `api/` and `.well-known/`, eslint refuses importing `ServerSession`, but as a type, and NextAuth's `getServerSession`. An action is no render, so it reads the session of its own request with `ServerSession.fromNextAuth()`.

## Pages: `serverPage`

Pages are built with `serverPage` from `@/app/ServerPage`. The example below is trimmed from `src/app/(omegaweb)/omegaquotes/page.tsx`:

```tsx
import { omegaquoteServerCapabilities } from '@/capabilities/omegaquotes/serverCapabilities'
import { omegaquoteRoutes } from '@/app/(omegaweb)/omegaquotes/routes'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    route: omegaquoteRoutes.page,
    operation: () => omegaquoteServerCapabilities.readPage({
        params: { paging: { page: { pageSize, page: 0, cursor: null }, details: undefined } },
    }),
    metadata: () => ({ title: 'Omegaquotes' }),
    render: ({ data: quotes, session }) => (
        <PageWrapper headerItem={session.user && <CreateOmegaquoteForm userId={session.user.id} />}>
            <Paging.Provider
                paging={OmegaquotePaging}
                startPage={{ pageSize, page: 1 }}
                details={undefined}
                serverRenderedData={quotes}
            >
                <OmegaquoteList serverRendered={quotes.map(quote => <OmegaquoteQuote key={quote.id} quote={quote} />)} />
            </Paging.Provider>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
```

- `route` is the page's own, from the `routes.ts` of its part. The operation gets `params` and `searchParams` read, decoded and typed by it, see [Routes and links](routes.md).
- `operation` loads everything the page needs, through server capabilities. It runs once per request, shared by the page and `generateMetadata`.
- `params` arrive decoded in the `operation` of a page and of a layout, also for `generateMetadata`. A page never decodes them, since a name decoded twice is another name when it has a `%` in it.
- A read happens in the `operation` of a `serverPage`, a `serverLayout` or a `Suspendful`, never in a bare async component: a component is handed what it shows, as the frontpage hands its footer the version, the social links and the sponsors. Some components still read for themselves, and [Other server components](#other-server-components-withpagesession) names every one. Nothing new does.
- A service error thrown from `operation` renders `ServiceErrorView` in place of the page; `NOT FOUND` becomes `notFound()` and `UNAUTHENTICATED` redirects to login. What `metadata` and `render` throw themselves is handled the same way, but not what a server component inside what `render` returns throws, since it runs after the page has returned: that reaches the error boundary, as a bug does. Wrap calls whose failure should not take the page down in `withFallback(promise, fallback)`. It falls back on every service error; pass the error codes as a third argument to fall back only on those, for example `withFallback(promise, null, ['NOT FOUND'])`.
- Access to the page is decided in `operation`, by the authorizers of the operations it calls, or explicitly: admin pages call `authorizeAdminPage(path, session)`. `capabilities` does not guard the page. It declares what the user may do on it, under keys named for what each allows, and `render` receives the results as `allowed`. See [Capabilities](../architecture/capabilities.md).
- The page title comes from `metadata`. Don't render `PageTitleSetter` in a page built with `serverPage`.
- **What a link to a page is shared with** is in `src/app/sharingMetadata.ts`, and the root layout gives every page the defaults of its site. The page of a thing says more in its `metadata`, beside its title: its own `link`, a plain text as `description`, its `kind` and the picture it has as `image`, of which `serverPage` makes the tags. They are made from what `operation` returned alone, never from a read of their own, so they say nothing the one who asks may not read. The picture is shared as the JPEG the [image worker](../architecture/images.md#what-happens-to-an-upload) makes of it, and until there is one the site's own picture stands. Only a picture that is wider than tall, and at least as wide as `minLargeCardWidth` in `sharingMetadata.ts`, is shown on a large card; any other is shown small. A logo is never given as `image`, since a white one on a transparent ground becomes a white JPEG.
- A new page a visitor may read is added to the sitemap of its site, see [What search engines are given](../architecture/project-structure.md#what-search-engines-are-given).
- A logged-in user who has not finished registering (accepted the terms on `/register`) is sent there by `serverPage` and `serverLayout` before `operation` runs, with the page as the way back. Nothing else brings them there, neither one made at their first Feide login nor one who was imported. The pages of the auth kit, the terms and the not-found pages pass `allowUnregistered: true`, and so does a layout that leaves the check to its pages.
- A page is served on its site. Only the pages of the auth kit and of the company login pass `servedOn: 'auth-domain'`, see [Authentication](../architecture/authentication.md). A request on a domain that does not serve the page is redirected before anything else runs. Every page is built with `serverPage` for that reason too, also one that loads nothing; the logout page is the one exception and sends the request on itself.
- A link to a page is a `SiteLink` given a link from the page's routes, never `next/link`, see [Routes and links](routes.md#linking-to-a-page). While the router follows one, a bar shows at the top of the page (`FollowedLinkBar`), so a link needs no mark of its own that says it was clicked. A link that is taken away by its own click takes the bar with it, so what takes its links away when one is followed closes with `useCloseWithPage`, as the menus of `useMenu` and the search do. What closes on navigation, as Omega's phone menu and the pop-ups do, or keeps its links mounted, as the admin's side bar does, needs nothing. No bar shows for a page opened with `useSiteRouter`, such as by a click on a row of a user list or by a form that goes on after a save, or for the browser's back button.
- No site has a `loading.tsx` above its pages, so the server answers when `operation` is done, with the status the page has: 404 for one that does not exist, 307 for a redirect. Behind a `loading.tsx` it would answer 200 before it knows, with the 404 or the redirect streamed in. A read that is slow stands in a `Suspendful` instead, see [Sections of a page](sections.md).

## Layouts: `serverLayout`

Layouts that load data are built with `serverLayout`, also from `@/app/ServerPage`. It works like `serverPage` for layouts, and takes the route of the page or folder it stands at. The operation gets `params` and `session`; layouts have no `searchParams`. `render` also receives `children`:

```tsx
export default serverLayout({
    route: articleRoutes.category,
    operation: ({ params }) => articleCategoryServerCapabilities.read({ params: { name: params.category } }),
    render: ({ data: category, children }) => <SideBar category={category}>{children}</SideBar>,
})
```

A layout needs it even when every page under it uses `serverPage`: an error thrown by a layout is not caught by the pages it wraps. Without `serverLayout`, an expected service error, such as an unknown committee, ends up in the error boundary instead of becoming a 404.

The root layout is the exception. It renders the document itself, so it has nothing to show an error view in. It reads nothing but the session, with `RenderCacheServerSession.fromNextAuth()` and, for the browser, `RenderCacheServerSession.nextAuthSession()`, and has nothing to show if that read fails.

## Other server components: `withPageSession`

A server component that is neither a page, a layout nor a section of a page does not read, see [Pages](#pages-serverpage). These still do, and nothing new is added to them:

- **A server capability, with nothing around it**: the standard image (`StandardImageServer`), the editor of a cms image with its special collections (`CmsImageEditorServer`), the special cms parts (`SpecialCmsImage`, `SpecialCmsLink`, `SpecialCmsParagraph`), the frontpage's `Section`, and `CurrentNews`.
- **Server capabilities, inside `withPageSession` as they need the session too**: the frontpage's `LoggedIn`, `LedgerAccountOverview`, the layout of Omega's site, and the `generateMetadata` of the layout of a user's pages.
- **An action**: `OmegaId`, which makes its token for the user of the session as it renders.
- **The session, and no operation**: `RevueShell`, through `withPageSession`, and `UserNavBar`, `UserSettingsNav` and the root layout, with `RenderCacheServerSession.fromNextAuth()`. The first three decide with it what their navs show, and the nav of the revue's admin pages also reads who owns the mail aliases and lists, through a server capability.

`withPageSession(async session => ...)` from `@/app/ServerPage` hands its callback the session of the render. `serverLayout` and `Suspendful` load through it, and beside them only the components above call it. Errors are not handled there, nor by a server capability. Wrap calls in `withFallback`, catch them with `handleServiceError`, or let them reach the error boundary.

## Actions in client components

An action takes what its entry takes: `action()` for no schema, `action({ params: { ... } })`, `action({ data: { ... } })`, and `action({ params: { ... } }, { data: { ... } })` for both. An owner's implementation of a sub-operation takes `{ implementationParams }` first.

**Who shows a user that an action failed shows it through these**, each given the failed `ActionReturn` itself, the `ActionError` whose `success` is `false`, and never its code or its messages:

- `actionErrorText(failed)` from `src/services/actionError.ts`: one text, a message on each line, for what takes a string, such as a scanner's answer.
- `actionErrorMessages(failed)`, beside it: the messages, each with the `path` it names, for what places them itself, as a form does at its fields.
- `<ActionErrorMessage failed={failed} />` from `@/components/ActionErrorMessage/ActionErrorMessage`: the text in the colour of a form's general error, for a component that keeps the failed return in its state. It is no live region, so what stands around it carries the `role`.

They give the action's own messages, and the text of its error code (`getDefaultErrorMessage(failed)`) where it gave none, so no caller writes a fallback sentence or reads `.error` or `.errorCode` to make a text. Of `UNAUTHENTICATED` they give the code's text always, so one who is not signed in reads the same sentence whether the browser or the server refused.

A caller may still branch on `errorCode`. Where something threw and there is no failed return, `createActionError('UNKNOWN ERROR')` makes one, as a form does of a `Step` that throws, `ServiceErrorView` of the service error it is given, and a `Suspendful` of the service error of its section and, with `UNKNOWN ERROR`, of a bug in it. One place holds no failed return and says a sentence of its own: `QrCodeReader` of a scan that throws.
