# Deregistration

**On an event with binding registration a user with a place asks the administrators to be let off it**, until the event starts or they are marked as attended, with an `EventDeregistrationRequest` that is `OPEN`, `APPROVED` or `DENIED`: the service `src/services/events/deregistration/`. The registration keeps its place, slot and payment until it is answered, and nothing else that happens to it goes by the request. A registration has one request, which asking again after a denial opens anew.

## How a request is answered

`approve` removes the registration as an administrator removes one, through `eventRegistrationOperations.internal.remove` and `fixVariantPlaces`, and `denyWithMessage` leaves it. `deny` does the same with the standard text, for the pages of the release before, which send no data. Each takes `lockEvent`, then the user's row and then the registration's before they read, so a request is answered once, and the user is told by system mail once that is saved (`deregistrationAnswerMail`), since it concerns them alone, unless the administrator chose to send none. An approval may give dots, see [The dots of a deregistration](dots.md#the-dots-of-a-deregistration).

`readOpenOfEvent` gives the open ones to those administrating the event, who answer them on the tab "Avmelding" of its administration, and no one is told of a new one.

## The mail of an answer

**The mail of an answer** is shown to the administrator before they answer, and they may change its text. `answerMailOf` (`deregistration/answerMail.ts`) makes its subject and text from the registration and the answer, for the server and the form alike.

The answer's `message` is left out while the text is unchanged, and the server then makes the text anew from the registration as it stands when it answers, so a payment, a mark as paid or a new name since the page was read changes it from what the form showed. It is `{ text }` for one the administrator wrote, and `null` for no mail.

Below a text of theirs the mail always says the outcome, the event and the dots, `facts`, since what they wrote may say otherwise. What they wrote is escaped as it becomes html, with its line breaks kept, and it is not stored.

The field is of the kind `outgoingMessage`, which holds nothing until the text is changed, so what it shows follows the dots chosen until then. A changed text keeps the dots it was written with, which the field tells the administrator to put right. With no mail the field says what the user is then told: of an approval nothing, since the registration is gone, and of a denial what the event's page shows them.

## What becomes of a request

A request goes with its registration by the database's cascade, however the registration goes, and an approved one, which has let go of its registration first, stays, as a check of the migration says. One whose registration is sent back to the waiting list is neither shown nor answered until it has a place again.
