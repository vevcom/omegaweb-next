# Sections of a page

## `Suspendful`

A section of a page that loads on its own is a `Suspendful` from `@/app/Suspendful`. It is `serverPage` in component form: it loads the section with an operation and renders it behind a Suspense boundary of its own, so the page around it is sent without waiting for it. The example below is trimmed from `src/app/(omegaweb)/admin/accounts/[accountId]/page.tsx`, where it stands in the page's own `render`:

```tsx
<Suspendful
    operation={async () => ({
        allGroups: flattenExpandedGroups(await groupServerCapabilities.readExpandedOfAllTypes({})),
    })}
    section={LedgerAccountGroupsCard}
    props={{
        ledgerAccountId: ledgerAccount.id,
        ownership: ledgerAccount.ownership,
        groupIds: ledgerAccount.groupIds,
        allowed: { changeGroups: allowed.changeGroups },
    }}
/>
```

- A page or a layout places it, with the page's data in scope. Shared components stay synchronous and take data: a card does not load for itself, the page that places it wraps it in a `Suspendful`. A client component cannot render one, but can be handed one as `children`.
- A part that names or picks groups takes them as a prop one step down, and deeper from a `GroupsProvider` (`src/contexts/Groups.tsx`) through `useGroups`, which gives none of any type where no provider stands above. `WithGroups` (`src/app/_components/Group/WithGroups.tsx`) is the `Suspendful` of that one read with the provider around its children, and a page places it around such a part, with `when` saying whether the part offers this visitor groups. `when` is a boolean the page decides, most often a key of its `allowed` for the capability that offers them, as `allowed.addMembers.authorized` on a group's admin page. It is left out where the page has already decided it: inside the page's own check of an `allowed`, as on the admission page and the page that sends a notification, or on a page whose `operation` lets in only those who administer the thing, as a revue group's admin page. It guards the read alone: the part's form is still decided by its submitter. A pop-up keeps the context of where it is placed, so the groups reach a pop-up the part opens, and `WithGroups` inside a pop-up shows its fallback there. Such a pop-up is as wide as what it holds and an error asks for no width of its own, so the page places `WithGroups` in an element with the width of the part, as the pop-up of a new news article. Where the reader stands in a client component around the whole page, the page's own `operation` reads the groups, for whom `runCapability` lets in, and `render` places the provider, as the layout of an article category does. Where a client component only lays the part out, the page places `WithGroups` around the part and hands it over as an element, as the page of a news article hands `EditNews` the editors of its visibility.
- The page's own `operation` keeps what decides the page: the thing itself, access, the title and the main content. A section is a card or the like with a read of its own that the page is still a page without. One whose read is fast arrives with the page and shows no skeleton. A section does not set the page's title.
- `operation` reads through server capabilities, and receives the `session`.
- `section` is a component with its skeleton, made by `componentWithSkeleton`, see below. Its skeleton is the fallback, `props` is what is known before the read, and `operation` returns the component's read props. Where what it returns holds a key of `props`, `props` win. What the user may do in it is the page's to say: the page hands its own `allowed` on in `props`, as above.
- A section that is not one such component is given with `fallback` and `render` instead of `section` and `props`. `fallback` is a skeleton in the section's own size, since a smaller one moves the page when the section arrives. `capabilities` are declared as on `serverPage`, each a capability with the data its authorizer needs, and `render` receives `data`, `allowed` and `session`, see [Capabilities](../architecture/capabilities.md).
- `params` is optional: what the operation reads by, such as a filter or a page number. The operation receives it, and it is the boundary's key, so the fallback shows again when it changes. It is an object or left out, so a filter that may not be set is `params={{ filter }}`. On a page with a filter, the section that reads by it has `params`. A slower section without `params` on the same page holds the navigation back, so such a page gives every slow section `params` or keeps the slow ones off it.
- `router.refresh()`, which is what a form with `refreshOnSuccess` does, loads every section again without showing a fallback, but one whose boundary has caught a bug stays an error until its own button is pressed.
- The page is already sent when a section fails. `errors` says what a service error thrown by `operation` or `render` becomes, by its code: `'hide'` leaves the section out, and `'show'` shows the error where the section would have been, in the fallback's shape with a button that loads it again. It says what `actionErrorText` gives of the service error's failed return, see [Actions in client components](calling-services.md#actions-in-client-components). `NOT FOUND`, `UNAUTHENTICATED` and `UNAUTHORIZED` are hidden unless `errors` says otherwise, and every other code is shown. A bug is caught by the section's own boundary, which shows the text of `UNKNOWN ERROR` in the same shape, and the rest of the page stands. So is a service error thrown by a section's component or by a component under `render`, which `errors` does not reach.
- `notFound()` and a redirect are not caught by a section. They act on the whole page, after it has shown. So a section's operation does not call them, nor a helper that does, such as `siteRedirect`.
- A hidden section leaves a hole that closes, which moves the page. A section that is often not for the visitor is not placed for them: the page checks with its `allowed` first.
- `errors={{ UNAUTHENTICATED: 'login' }}` sends a visitor who is not logged in to the login, but only after the page has shown for as long as the section took to load. No page uses it. A page that needs a login says so in its own `operation`, which redirects before anything shows.
- A pop-up or a hidden tab does not make a section lazy: it loads with the page and holds the response open.

## A component with its skeleton: `componentWithSkeleton`

`componentWithSkeleton` from `@/app/componentWithSkeleton` makes a component and its skeleton from one body, so the skeleton is the component with blocks where the read data goes. The example below is trimmed from `src/app/_components/Ledger/Accounts/LedgerAccountTransactionSummaryCard.tsx`:

```tsx
type Known = { accountId: number, transactionsHref?: AppHref }
type Read = { transactions: ExpandedLedgerTransaction[] }

export const LedgerAccountTransactionSummary = componentWithSkeleton<Known, Read>(
    ({ accountId, transactionsHref, loaded, Skeleton, transactions }) => (
        <Card>
            <h2><PickedText>{texts.transactions}</PickedText></h2>
            <LedgerTransactionTable>
                {loaded ? transactions.map(transaction => (
                    <LedgerTransactionRow key={transaction.id} accountId={accountId} transaction={transaction} />
                )) : Array.from({ length: transactionSummarySize }, (_, row) => (
                    <tr key={row}>
                        <td colSpan={5}><Skeleton className="h-lh w-full" /></td>
                    </tr>
                ))}
            </LedgerTransactionTable>
            {transactionsHref && <ButtonLink href={transactionsHref}>{texts.seeAllTransactions}</ButtonLink>}
        </Card>
    )
)
```

- `Known` is what is known before the read, and `Read` is what is read. The two share no key. The body gets both in one props object, with `loaded` and `Skeleton`. With `loaded: true` the read props are there and `Skeleton` is `null`. With `loaded: false` the read props are not there, and `Skeleton` is the block from `@/components/UI/Skeleton`. The compiler refuses read data where `loaded` is false, and the block where it is true.
- The block has no size of its own. Its `className` gives it the size of what it stands for, and `h-lh` is one line of the text size it is given. Its colour is the text colour of the surface it stands on, faded.
- What the page already knows of the section's size goes in `props`, as the account's `groupIds` do above. What only the read can tell, such as the number of rows, the body guesses.
- The body is plain markup: no hooks, not async, in a file without `'use client'`. The module is server-only, so a `'use client'` file that calls it does not build. A part that needs a hook is a client component of its own, which the loaded branch renders and hands the data.
- The loading branch of the body must not fail. A `Suspendful` makes the skeleton where the page places the section, outside the section's boundary, so a bug there takes the page and not the section.
- The result is one object. A `Suspendful` takes it whole as `section`. A server component that has the data already renders `.Component`, as in `<LedgerAccountTransactionSummary.Component accountId={accountId} transactions={transactions} />`.
- A client component cannot import a card made with it, since the module is server-only. A card that a client component renders is a plain component that takes its data, and a section of it is given with `fallback` and `render`.
