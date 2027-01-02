# Authorization in client components

In `'use client'` components, use the `useAllowed` hook from `@/hooks/capabilities/useAllowed` instead of calling `useSession()` and checking `session.loading` manually. It is the browser's counterpart of a page's `capabilities`: it takes client capabilities under keys named for what each allows, each with the data its authorizer needs bound and its params bound or not, and gives `allowed`, the `AllowedCapabilities` a `serverPage` gives `render`, each refused while the session loads. The component holds `allowed` whole, and hands it on whole, and reads `allowed.doThing.authorized` where it is used, never into a boolean of its own:

```typescript
import useAllowed from '@/hooks/capabilities/useAllowed'
import { someClientCapabilities } from '@/capabilities/some/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

const allowed = useAllowed({
    doThing: ClientCapabilities.bind(ClientCapabilities.under(someClientCapabilities, 'operation'), {
        authorizerData: { userId },
    }),
})
return allowed.doThing.authorized ? <Thing /> : <OtherThing />
```

`null` under a key says the data is not there, such as the id of a visitor, and is refused, as `authorizerData: null` is on a page. `allowedFor(session, capabilities)` beside it decides the same for a session it is handed, as `EventAccessOverview.tsx` does for a visitor beside the one signed in.

## One place decides

**An authorizer is decided in one place: never ask a submitter's authorizer beside it, with `useAllowed` or a page's `allowed` key; the submitter decides its form, its `fallback` what stands in its place, and its gates, `Form.Allowed` and `Form.Editable`, whatever is shown with it.** So a page key or a `useAllowed` key that guards only a submitter goes, and the submitter decides.

What is shown in place of a form for one the authorizer refuses is the submitter's `fallback`. The button of a pop-up around a form, a list item, or a heading or section that stands with a form is shown by `Form.Allowed` of that submitter, and a form shown only in edit mode is mounted with `editMode`, and what stands with it is in its `Form.Editable`, see [Edit mode and gates](forms/edit-mode-and-gates.md).

`useAllowed` stays where it chooses between two things that both render and neither is a submitter's `fallback`, and for UI that is no form, such as a link or a read.

## Actions that are no submit: `useAction`

`useAction` from `@/hooks/capabilities/useAction` is how a client component calls an action that is no submit, such as a read on a timer. It sends no retry key, so the compiler refuses it the capability of an entry with `retryGuard`, whose act is a submit: a declared form, or a call by hand with `retryKeys()`, as the shop's page does. A submit goes through a submitter, also one with no fields and a new order dragged into place, see the `order` kind under [Kinds](forms/kinds.md), as every list dragged into an order now is.

The purchase of a shop's cart is called by hand, in `ShopUI` beside the shop's page, which shows its button by the page's `allowed.purchase`: its data is the cart, which the browser makes, and it sends the cart with a key of its own, see [Concurrency](../conventions/concurrency.md#an-act-sent-twice), so a press again after a request cut off, with the cart unchanged and the page not reloaded, buys once, as its message then says, and one who reloaded is told to check the balance first.

The cabin is booked and paid for in one press by hand, in `BookAndPay` beside the booking page: the reservation through `useAction` of the booker's own create, made in `StateWrapper` and kept by `useHeldReservations` for the next press while its inputs stay the same and it has not run out, and the payment through its action alone, since its authorizer's data, the booking's secret, is made in the same press. A second press in one opening of the pop-up, while one runs or while its check mark shows, sends nothing, as on a declared form, and a request cut off says what it says there, the text of `UNKNOWN ERROR`. A reservation held from before a reload is paid for with a declared form, `PayForReservation` beside the page.

`useAction` takes one argument, the client capability of the entry, stepped down to with `ClientCapabilities.under` and with the data its authorizer needs bound with `ClientCapabilities.bind`, and the compiler refuses a plain capability, one with something but its params still to bind, and authorizer data given beside it. It decides the capability's authorizer as a submitter does and gives `{ authorized, sessionLoading, run }`. `run` is given the params and data of one call, sends nothing while the user may not and answers as the server would refuse, `UNAUTHENTICATED` when no one is signed in and `UNAUTHORIZED` otherwise, and `sessionLoading` tells a refusal while the session loads from one that stands. It checks the data with the capability's schema as a form does, and gives what the action gave.

A sub-service's component that reads through its owner is given the owner's client capability of the entry bound, with the implementation params and the authorizer data, and gives `useAction` that alone, as `AddMembersPopUp` reads those who can be added, `useAction(ClientCapabilities.under(capabilities, 'readAddableUsers'))`. See `OmegaIdElement.tsx`:

```typescript
const generate = useAction(ClientCapabilities.bind(
    ClientCapabilities.under(omegaIdClientCapabilities, 'generate'),
    { authorizerData: { userId } },
))
const token = await generate.run({ params: { userId } })
```

## The session is the hooks'

Never read the session and run an authorizer yourself in a client component: the hooks do. The groups, the default permissions, the standard images and the special collections are read on the server and never by the browser. A client component that names or picks groups takes them with `useGroups`, see [Sections of a page](sections.md). The root layout hands the session it read to `SessionProvider` in `auth/session/useSession.tsx`, and `useSession` gives one who is not signed in the default permissions of that session, so a visitor's session in the browser is the server's and follows it when a refresh brings a new one. A standard image is shown by `StandardImageServer`, a server component, so a client component that shows a cms image is handed it by its page, as `ShopUI` is each product's photo.
