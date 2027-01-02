# Dots at events

## The numbers

**The numbers of the rules of dots at events** are said once, in `eventDotRules` (`src/services/events/dotRules.ts`), which the browser reads too: the dots suggested at each kind of event for each thing they are given for, `suggested`, by `DotEventReason`, when a deregistration is late, `lateDeregistration`, what active dots cost a user who registers, `atRegistration`, and `mostAtOnce`, the most each may be given when all who did not show up are given dots at once, and for a deregistration. It does not hold for a dot given by hand to one user.

Changing one there changes what is suggested, what is refused and what is said of it, so no number of them is written anywhere else, not in a text a user reads either, and whatever gives dots at an event starts at the number `suggested` has for what it gives them for.

How long a dot lasts is not a matter of events, and is `dotBaseDurationDays` in `src/services/dots/constants.ts`.

## The dots of a deregistration

**The dots of a deregistration** are suggested by `suggestedDotsOf` (`deregistration/suggestedDots.ts`), a function of instants alone: none while asking is free by the hours of `lateDeregistration` in `eventDotRules`, counted from when the variant's registration closes, to the event and from when a place was got from the waiting list, and otherwise the `LATE_DEREGISTRATION` of the event's kind there.

`readOfUser` gives what asking now would be suggested, `deregistrationDots`, which the page tells the user before they ask. The form sends that number as `toldDots`, and `request` reckons it anew under the lock, refuses when it is another by then, and stores it as `suggestedDots`. So what is stored, and shown to the administrators when they read the requests, is what the user was told, also once the event is moved, but for a denied request that a server of the release before opens anew, which keeps the number of the first asking. A request with none stored was taken by a server of the release before, which does not store what the user was told, and is shown as having no suggestion.

The administrator chooses the number as they approve, from none to `mostAtOnce`, and `approve` gives it as one dot in its own transaction, through the dots' `internal.createInternal`. It takes no more than `approve` does, since whoever administrates the event may give its registrants dots with `createDot` already. A dot locks its user, as deleting a user does before their registrations, so the user is locked before the registration there.

## A dot given for an event

**A dot given for an event** says which, `Dot.eventId`, and why, `Dot.eventReason`: not showing up, a deregistration, coming late or behaviour. Its `reason`, which its user reads, is what the giver wrote, or else the words of `dotEventReasons` (`dots/constants.ts`), with the event's name after it, so it still says both once the event is deleted, which takes the link and leaves the dot. A dot of another kind, or given by a server of the release before, has neither, and one given here from a page of that release, which sends no reason, has the event alone and the giver's words.

`createDot` gives one registered a dot for any of them but a deregistration, whose dots are given as it is approved, and `createDotsForNonattendingUsers` gives all who did not show up one each. The forms start at the number `eventDotRules.suggested` has for the event's kind and the reason, which the administrator may change. What the two do, and what they refuse, is in `src/services/events/registration/eventDots.ts`.

A dot for not showing up is given once for an event, from when it starts (`hasStarted` in `setupChecks.ts`), to one with a place who is not marked as having come: both operations take `lockEvent` and then read the event's time and look for one, and refuse before the start and where there is one, and `readNotAttended` leaves out who has one. Deleting the dot puts them on the list again.

The event's page reads whether the event has started on the server, with the rest of the page, so "Gi prikk" offers it from the first refresh after the start, and the form for all who did not show up is there once the event is over.

The dots are written after that lock, and each holds a key share lock on its user, on the one giving it and on the event, so a user or an event being deleted waits for it or it for them.
