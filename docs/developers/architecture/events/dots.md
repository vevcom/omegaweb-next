# Dots at events

## The numbers

**The numbers of the rules of dots at events** are said once, in `eventDotRules` (`src/services/events/dotRules.ts`), which the browser reads too: the dots suggested for a late deregistration at each kind of event, `suggested`, when a deregistration is late, `lateDeregistration`, what active dots cost a user who registers, `atRegistration`, and the most each may be given at once for not showing up or for a deregistration, `mostAtOnce`.

Changing one there changes what is suggested, what is refused and what is said of it, so no number of them is written anywhere else, not in a text a user reads either.

How long a dot lasts is not a matter of events, and is `dotBaseDurationDays` in `src/services/dots/constants.ts`.

## The dots of a deregistration

**The dots of a deregistration** are suggested by `suggestedDotsOf` (`deregistration/suggestedDots.ts`), a function of instants alone: none while asking is free by the hours of `lateDeregistration` in `eventDotRules`, counted from when the variant's registration closes, to the event and from when a place was got from the waiting list, and otherwise the `LATE_DEREGISTRATION` of the event's kind there.

`readOfUser` gives what asking now would be suggested, `deregistrationDots`, which the page tells the user before they ask. The form sends that number as `toldDots`, and `request` reckons it anew under the lock, refuses when it is another by then, and stores it as `suggestedDots`. So what is stored, and shown to the administrators when they read the requests, is what the user was told, also once the event is moved, but for a denied request that a server of the release before opens anew, which keeps the number of the first asking. A request with none stored was taken by a server of the release before, which does not store what the user was told, and is shown as having no suggestion.

The administrator chooses the number as they approve, from none to `mostAtOnce`, and `approve` gives it as one dot in its own transaction, through the dots' `internal.createInternal`. It takes no more than `approve` does, since whoever administrates the event may give its registrants dots with `createDot` already. A dot locks its user, as deleting a user does before their registrations, so the user is locked before the registration there.
