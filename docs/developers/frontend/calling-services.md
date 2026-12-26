# Calling services

**IMPORTANT**: client components (`'use client'`) must NEVER import from `operations.ts`. They call server actions from `src/app/_capabilities/[domain]/`, where `capabilities.ts` beside `actions.ts` holds each action with its authorizer. Operations are server-only: they build on `serviceOperation.ts`, which imports `'@ow-server-only'`.

Server components do the opposite: pages, layouts and other server components import from `operations.ts` and call operations directly, not through actions. A read action exists only when a client component needs it, so don't add one for a page.

## Pages: `serverPage`

Pages are built with `serverPage` from `@/app/ServerPage`. The example below is trimmed from `src/app/(omegaweb)/omegaquotes/page.tsx`:

```tsx
import { omegaquoteOperations } from '@/services/omegaquotes/operations'
import { serverPage } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: () => omegaquoteOperations.readPage({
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

- `operation` loads everything the page needs. It runs inside a service context seeded with the request's session, so operations called in it pick the session up without it being passed. It runs once per request, shared by the page and `generateMetadata`.
- A service error thrown from `operation` renders `ServiceErrorView` in place of the page; `NOT FOUND` becomes `notFound()` and `UNAUTHENTICATED` redirects to login. Wrap calls whose failure should not take the page down in `withFallback(promise, fallback)`. It falls back on every service error; pass the error codes as a third argument to fall back only on those, for example `withFallback(promise, null, ['NOT FOUND'])`.
- Access to the page is decided in `operation`, by the authorizers of the operations it calls, or explicitly: admin pages call `authorizeAdminPage(path, session)`. `capabilities` does not guard the page. It declares what the user may do on it, under keys named for what each allows, and `render` receives the results as `allowed`. See [Capabilities](../architecture/capabilities.md).
- The page title comes from `metadata`. Don't render `PageTitleSetter` in a page built with `serverPage`.
- A logged-in user who has not finished registering (accepted the terms on `/register`) is sent there by `serverPage` and `serverLayout` before `operation` runs. Only the registration pages pass `allowUnregistered: true`.
- A page is served on its site. Only the pages of the auth kit pass `servedOn: 'auth-domain'`, see [Authentication](../architecture/authentication.md). A request on a domain that does not serve the page is redirected before anything else runs. Every page is built with `serverPage` for that reason too, also one that loads nothing; the logout page is the one exception and sends the request on itself.

## Layouts: `serverLayout`

Layouts that load data are built with `serverLayout`, also from `@/app/ServerPage`. It works like `serverPage` for layouts. The operation gets `params` and `session`; layouts have no `searchParams`. `render` also receives `children`:

```tsx
export default serverLayout({
    operation: ({ params }: LayoutOperationArgs<{ category: string }>) =>
        articleCategoryOperations.read({ params: { name: decodeURIComponent(params.category) } }),
    render: ({ data: category, children }) => <SideBar category={category}>{children}</SideBar>,
})
```

A layout needs it even when every page under it uses `serverPage`: an error thrown by a layout is not caught by the pages it wraps. Without `serverLayout`, an expected service error, such as an unknown committee, ends up in the error boundary instead of becoming a 404.

The root layout is the exception. It renders the document itself, so it has nothing to show an error view in. It uses `withPageSession` and wraps every read in `withFallback`.

## Other server components: `withPageSession`

Server components rendered inside a page, such as cards or sections, wrap their operation calls in `withPageSession(async session => ...)` from `@/app/ServerPage`. This sets up the same service context. Errors are not handled there. Wrap calls in `withFallback`, catch them with `handleServiceError`, or let them reach the error boundary.

## Actions in client components

An action takes what its entry takes: `action()` for no schema, `action({ params: { ... } })`, `action({ data: { ... } })`, and `action({ params: { ... } }, { data: { ... } })` for both. An owner's implementation of a sub-operation takes `{ implementationParams }` first.

**Who shows a user that an action failed shows it through these**, each given the failed `ActionReturn` itself, the `ActionError` whose `success` is `false`, and never its code or its messages:

- `actionErrorText(failed)` from `src/services/actionError.ts`: one text, a message on each line, for what takes a string, such as a scanner's answer.
- `actionErrorMessages(failed)`, beside it: the messages, each with the `path` it names, for what places them itself, as a form does at its fields.
- `<ActionErrorMessage failed={failed} />` from `@/components/ActionErrorMessage/ActionErrorMessage`: the text in the colour of a form's general error, for a component that keeps the failed return in its state. It is no live region, so what stands around it carries the `role`.

They give the action's own messages, and the text of its error code (`getDefaultErrorMessage(failed)`) where it gave none, so no caller writes a fallback sentence or reads `.error` or `.errorCode` to make a text. Of `UNAUTHENTICATED` they give the code's text always, so one who is not signed in reads the same sentence whether the browser or the server refused.

A caller may still branch on `errorCode`. Where something threw and there is no failed return, `createActionError('UNKNOWN ERROR')` makes one, as a form does of a `Step` that throws and `ServiceErrorView` of the service error it is given. Three places hold no failed return and say a sentence of their own: `QrCodeReader` of a scan that throws, and `ImageCollectionList` and `CmsImageEditor` of `ClientData`'s status, which keeps the error code alone.
