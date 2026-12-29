# Slots

**The registration type** is kept apart from the kind. It says how a variant hands out its places, `EventVariant.registrationType`: `LIST`, in the order people register, or `SLOTTED`, a time slot to each. Any variant of any kind may have either, chosen for each variant in the setup form with its field of the kind `registrationType` (`EventSetupKinds.tsx`), and the kind only gives the type of the first variant. The type of a variant with registrants is not changed.

**The slots** of a slotted variant are `EventSlot` rows, each with a start and an end, made from its schedule, an `EventSlotSchedule` row of its own that a list variant does not have: the start of the first slot, the length of a slot, the break between, the total length, and an optional longer break. The start is an instant of its own and not reckoned from the event, cut to the whole minute as the schedule is parsed. A schedule made in the form or at creation starts when the event does, and has no start while the event has no time, since its start is then a placeholder (`slotsStartOf` in `firstSetup.ts`); so `eventOperations.create` refuses registration on a slotted first variant of an event without a time.

The setup form holds the schedule as fields of the variant's row, `slotsStart`, `slotMinutes` and the others of `SlotScheduleSetup`, which a list variant's row holds too, so what was typed is there again if it is made slotted again. `slotScheduleSetupOf` makes them of a schedule, and `eventVariantSetupFormSchema` makes the schedule of them, checks them only for a slotted variant and saves a list variant without one.

The form's own kind `slotsStart` gives a variant made slotted the start of the event once it has one, and the start follows the time of the event until the start is set or emptied by hand or saved. The row holds whether it follows, `slotsStartFollows`, so that it is known also when the variant has been a list in between, and a variant added, which otherwise starts out like the first, follows whether or not the first does.

`slotsOfSchedule` in `src/services/events/slots/schedule.ts` turns a schedule into its slots, and `slotsOrProblem` beside it says what is wrong with the fields of one, its limits included, and at which field. The save, the setup form's preview and `eventSetupChecks` all go through them, so they cannot disagree.

`eventSetupChecks`, also as publishing runs it on a saved event, reads the schedule and not the slot rows, and finds slots outside the time of the event `missing`. Its lengths are real minutes, so across a change of the clock the slots keep their length and the clock in Oslo jumps.

`eventSlotOperations.internal.saveSchedule`, an entry of the slots' internal sub-contract, saves a schedule with its variant, as the variants' `saveSetup` does. It makes the slots again only when the schedule changes, so a schedule saved as it is keeps its rows: a changed schedule that gives other slots replaces them, and one that gives the same keeps them.

Replacing the slots lets every slot go, deletes the old ones, makes the new ones and gives those placed theirs, in that order, since a held slot cannot be deleted. The database checks that a slot starts before it ends, that the minutes of a schedule are positive, its break zero or more, and that a longer break has both its fields or neither, in checks of the migration that the schema cannot hold.

## A registration holds a slot

`EventRegistration.slotId` is unique, so a slot is held by one registration. On a slotted variant a registration holds a slot exactly while it has a place, and one on the waiting list holds none and waits for any slot.

A user, an administrator and a guest's registration all name the free slot they take, as the `slotId` of `create`, `createAsAdmin` and `createGuest`, and one that names none only waits: it is refused while a slot is free for it, and one that names a slot is refused when it would be left waiting. Who holds a slot changes only under `lockEvent`, so of two who pick the same slot at once the second is told it is taken, and picks again.

`fixVariantPlaces` keeps the slots: whoever it sends back to the waiting list gives their slot up, and whoever has a place without one gets a free slot, also one a server of the release before slots registered, the slot the change freed first, so a freed slot goes to the first on the waiting list who passes the quota. It takes no one off the waiting list while no slot is free. The promotion notice names the slot.

A user moves their own registration to another free slot with `moveToSlot` while registration is open, and it keeps its place, payment and attendance. An administrator moves anyone's, a guest's too, at any time with `moveToSlotAsAdmin`, from the slot column of the detailed list of registrations, and the registrant is told. A slot a registration holds cannot be deleted, and the migration checks that only a registration with a place holds one.

The slots of a variant and which are free are read with `eventSlotOperations.readOfVariant`, an entry of `eventSlotContract` for those who may see the event, which the event's page reads with `eventSlotServerCapabilities`. The pick on the event's page (`EventSlotPicker`) is one for the user's own form, the administrator's and the switch, so it is not a field of any, and is handed to each.

**The places of a slotted variant** are its slots. They are counted as on any variant, from its quotas, which still say who may register: the save refuses quotas whose places together are not the number of slots, and `eventOperations.create` refuses `places` that differ from the number of slots of a slotted first variant, which gets that number when they are left out. Since everyone with a place holds a slot of their own, there is then a free slot for every free place.

The setup form sets the places of a slotted variant with one quota from its slots and shows them untyped, with its own kind `slotPlaces`, and with several the places are shared out by hand, the form saying how many slots they have between them. `placesFromSlots` (`setupDraft.ts`) says which of the two it is, and the number. The form holds the number as any typed one, since it is what the variant goes on from when it is made a list or given a second quota.

## A schedule changed with people in it

While anyone holds a slot, a save that gives a variant other slots takes a placing of it, the variant's `slotPlacing`: each who holds a slot is put in a new slot, named by its start, or on the waiting list, keeping their place in the queue, or everyone registered to the variant is removed, as an administrator removes one. Without one the save is refused.

A removal of everyone names the registrations the form knew, and is refused under the lock when they are others now, so no one who came since is removed unseen. A placing must name each who holds a slot once and no slot twice, and one that names others than those holding a slot is refused as made before someone registered or left. It is refused whole when the places of the quotas, saved in the same save, would not let it stand once `fixVariantPlaces` has run, which also refuses one sent to the waiting list whom the pass would seat again, and one whom it seats in another variant instead.

One who has paid is not sent to the waiting list, as `fixVariantPlaces` keeps a paid place too. `saveSchedule` writes the registrations through sub-operations of their own service, `removeAllOfVariant`, `releaseSlots` and `takeSlots` of `eventRegistrationOperations.internal`, and returns what it did to each.

## The placing in the setup form

**The placing in the setup form** is a field of the variant's row of the form's own kind `slotPlacing` (`EventSlotPlacing`), below the schedule, for a variant that is saved as slotted. It shows only when the save would replace the slots (`slotsToPlaceIn` in `setupDraft.ts`), from the saved slots with who holds each, who has paid and who is registered without one, which `eventSlotOperations.readBoard` gives the event's administrators and the page reads again when it is refreshed. It holds what the administrator chose beside the placing that comes to with the slots as they are now, `slotPlacingSetupSchema`, and the save takes the placing.

Each is placed in the slot that starts when theirs did, or else the earliest left, until the administrator chooses otherwise. That follows the schedule with `field.setShown`, and only a choice is written with `field.set`. A save that removes everyone asks first, saying how many, that what they paid is given back, and that those marked as paid must be paid back by hand.

## Those whose slot changed

**Those whose slot changed** are told once, of every variant it changed in, in the info channel of the event as a change of it or by mail to a guest (`notifySlotChanges`): of their new slot in Oslo time, of waiting, or of being removed, with the variant named when the event has several. One whose slot has the same times is not told, and when the save tells everyone registered of the change, those told of their slot are told of both in one notification and left out of the other.

These notices, and those of a promotion, come once the save is committed: one that fails is logged and the rest are still sent, and the save stands.

## Attendance on a slotted variant

**Attendance on a slotted variant** is taken slot by slot on the event's attendance page, below the scanner: `eventRegistrationOperations.readSlotAttendance` gives the slots in order with whoever holds each and whether they came, and each is marked by hand with `setAttendance` as in the list of registrations (`AttendanceToggle`). `setAttendanceFinished` finishes it, as `EventVariant.attendanceFinishedAt`, from when one with a place who is not marked as having come did not come. Finishing marks no one and gives no dots, and opening it again takes it back, as does a save that replaces the slots. A list variant's attendance is taken as before and is not finished.

## The schedule a company sees

The users of an event's company see the schedule of its slotted variants when its kind says so, `companySeesSchedule`, which a speed interview does: each slot in order with the name, e-mail, class and study programmes of whoever holds it, and how many wait, through `eventSlotOperations.readCompanySchedule`, whose authorizer is `.companyMember()` and the kind.

One with a place and no slot, as a server of the release before slots leaves it, is not in it until the next change gives them a slot. The e-mail is `User.email`, the address the user is reached at, and a guest's is the one on their contact details, which nothing writes today, so a guest is shown by name alone. Nothing else of a registrant is in it, no phone number, and no one else is given it: those administrating the event read the slots with `readBoard` and the registrations.

The event's page shows it below the rest, a draft's too, when `eventSlotCapabilities.readCompanySchedule` lets the session in, and reads it with `eventSlotServerCapabilities`. Those who register are told what the company sees, in `RegistrationUI` and under «Deling med andre» in the terms (`TermsArticle.tsx`), so both change with `slotHolderForCompanySelection`. The page goes by `companySeesSchedule` itself, while the terms name the speed interview by hand, so they change too when another kind sets it.
