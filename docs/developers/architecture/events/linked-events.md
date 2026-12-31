# Linked events

**An event may be linked to another**, one to one: `Event.linkedEventId` is unique, and the linked event's `linkedFrom` is the other side. Which kind links to which is `linksTo` in `kinds.ts`, today a speed interview to a company presentation, and `saveSetup` refuses any other link and an event that has another linked to it already, under the `lockEvent` of the event linked to, so the second of two at once is refused too. Deleting either event leaves the other without a link.

The link is set and cleared only by `saveSetup`, whose authorizer has `mayLinkEvent` ANDed in as it has `mayPutCompany`: any event a save names as the linked one, also the one linked already, takes administrating it, while clearing the link takes nothing more. One reason is that no other event can be linked to that one after. The other is that which event is linked cannot be found by trying ids. It takes `{ linksEvent }`, which the operation's `authorizerData` reads from the write. A page or a form gives the data `withNothingPicked(access)` makes.

## The link in the setup form

**The link in the setup form** is a field of the form's own kind `linkedEvent` (`EventSetupKinds.tsx`), shown for a kind that links to another. It binds `LinkedEventPicker`, which picks from the events `readLinkable` offers: those coming that the session administrates, with no other event linked to them. It writes the id picked, `null` to take the link away, and `undefined` while the link is left as it is saved, so nothing is sent then and a link the administrator may not see is kept.

## What a page shows of an event's link

**What a page shows of an event's link**, the other event on either side, is read by `eventOperations.readLinked`, as `linkedEvent` or `linkedFrom`, and only when the session may see that one: its authorizer, `withEventsSeen.allOf(canSeeEvent)`, lets in those who may see the event and gives the operation a filter of the events the session may see. `read` never gives the columns of the link, nor do the writes give them back (`eventLinkOmitted`), so a draft is not given away by the event linked to it. Each page links to the other where it is shown.

## A seat on the linked event

**An event may require a seat on its linked event**, `Event.requiresLinkedEventSeat`, which is read only while the link is set: a requirement without a link is kept and not in force, an event of a kind that links to nothing is refused one, and the setup form offers the switch only while an event is picked. Only `saveSetup` sets it, which fixes the places after. A seat is a place in a quota of the linked event, not one on its waiting list.

A user registering themselves is refused without one (`assertHoldsRequiredSeat` in `registration/linkedEventSeat.ts`), and `fixVariantPlaces` takes no user off the waiting list without one, so one who lost theirs since they queued waits on. One who gets their seat back while waiting is seated at the next change to the linking event, since a change to the linked event fixes no places of its linking event.

An administrator registering someone by hand is not held to it, as they are not held to the visibility of a quota, and neither is a guest, who can hold no seat. Losing the seat afterwards changes nothing on the linking event.

## What is said of the seat required

The refusal and the event's page say the same, from `seatRefusalOf`: `linkedEventSeatRefusal` names the linked event only to one who may see it and is a plain refusal to anyone else, and the name is given only of the very linked event the authorizer's filter was asked of, `seenLinkedEventIdOf`, since the link may move while a registration waits for the lock, and the page asks `eventRegistrationOperations.readSeatRefusal` before the user tries. `readLinked` says the requirement only with the linked event. A linking event requiring a seat is published only once the linked event is published and takes registration, `requiredLinkedEventProblems` in `setupChecks.ts`, which is beside the soft check since no form holds it; to one publishing who may not see the linked event it says only that it is not ready. `setPublished` takes the event's `lockEvent` first, whether it publishes or makes a draft, as `saveSetup` does before it saves, so it checks what a save under way leaves. Publishing then takes that of the linked event a seat is required on (`lockRequiredLinkedEvent`), so the linked event is still ready as the linking event is published. One made a draft after that leaves the linking event published.

`eventOperations.readPublishProblems` gives those who may publish the event what publishing it as it is saved would be refused with, this and what the soft check finds missing, which the publishing tab lists. The setup form says it below the switch. Who may see the linked event is in each the filter `withEventsSeen` gives the entry's authorizer, never asked of a session in an operation.

## The locks of a linking event and its linked event

**The locks of a linking event and its linked event** are taken in one order: the linking event's `lockEvent` first, then the linked event's. Reading the seats takes the linked event's lock (`holdingSeatOn`), which every change to its seats takes, so a seat is not lost under a registration that stands on it. Removing a registration with a payment that is paid or under way takes it before the money goes back or the payment is cancelled (`lockRequiredLinkedEvent`), since a refund holds the account paid into, which the two events may share. `saveSetup` takes it too, right after the linking event's own and so before it pays anyone back, when it links the event to another, once the kinds are known to link, or when it starts to require a seat and removes everyone (`lockLinkedEventOfSave`). So does publishing a linking event that requires a seat.

Nothing that holds a linked event's lock takes or writes its linking event: `eventOperations.destroy` of a linked event lets go of its linking event under the linking event's lock first, fixes its places, since those who waited for want of a seat may take one now, and tells those it seated, and it is refused, to be tried again, if an event was linked to it in between. This rests on `linksTo` never going in a circle: no kind may link to itself or back to one that links to it.
