# Deregistration

**On an event with binding registration a user with a place asks the administrators to be let off it**, until the event starts or they are marked as attended, with an `EventDeregistrationRequest` that is `OPEN`, `APPROVED` or `DENIED`: the service `src/services/events/deregistration/`. The registration keeps its place, slot and payment until it is answered, and nothing else that happens to it goes by the request. A registration has one request, which asking again after a denial opens anew.

## How a request is answered

`approve` removes the registration as an administrator removes one, through `eventRegistrationOperations.internal.remove` and `fixVariantPlaces`, and `deny` leaves it. Both take `lockEvent`, then the user's row and then the registration's before they read, so a request is answered once, and the user is told by system mail once that is saved (`deregistrationAnswerMail`), since it concerns them alone. An approval may give dots, see [The dots of a deregistration](dots.md#the-dots-of-a-deregistration).

`readOpenOfEvent` gives the open ones to those administrating the event, who answer them on the tab "Avmelding" of its administration, and no one is told of a new one.

## What becomes of a request

A request goes with its registration by the database's cascade, however the registration goes, and an approved one, which has let go of its registration first, stays, as a check of the migration says. One whose registration is sent back to the waiting list is neither shown nor answered until it has a place again.
