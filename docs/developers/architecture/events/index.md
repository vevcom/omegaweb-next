# Events

An event has a kind, `Event.kind`, which says what it is: an ordinary event, a company presentation or a speed interview. The kind is picked as the event is created and no operation changes it, so what follows from it never changes under an event. Nothing goes by a tag; a tag is a label, and a kind is never shown as one. Pages and lists that hold several kinds, the search results and a user's registrations among them, say the kind of each event by its name, and the pages narrow their lists to kinds through `EventKindFilter`.

- [Slots](slots.md): a variant that hands out a time to each.
- [Linked events](linked-events.md): a speed interview and its company presentation, and the seat it may require.
- [Deregistration](deregistration.md): how a user asks to be let off a binding event, and how it is answered.
- [Dots](dots.md): the numbers of the rules of dots at events, the dots of a late deregistration, and a dot given for an event.

## What follows from a kind

**What follows from a kind** and may be known in the browser is said once, in `src/services/events/kinds.ts`: its name, the kind its events may be linked to, `linksTo`, whether the company of one sees its schedule, `companySeesSchedule`, and how its events are first set up. The file is read by client components, so it holds plain data. `eventKindOptions` beside it is the kinds as the options of a select.

A new thing that differs between kinds is a new field there, not a check on the kind where it is used, but for the dots suggested at each kind, which are with the other numbers of dots in `eventDotRules`, see [Dots](dots.md).

## How an event is first set up

**How an event is first set up** is its kind's `firstSetup`: whether registration is binding, whether it requires a phone number, the registration type of its first variant, and the registration period of that variant, as days before the day the event starts and an hour, in Oslo. A company presentation and a speed interview start binding and requiring a phone number, open a week before at 12:00 and close on the day at 12:00, or when the event starts if that is earlier. An ordinary event is neither and gives no period, so it starts as it always has.

A speed interview's first variant is slotted, with the default schedule starting where `slotsStartOf` says, and the others' a list. An administrator changes all of it freely after.

`eventOperations.create` writes them where its data leaves them out, `bindingRegistration` and `requiresPhoneNumber` being among what the data of `eventContract.create` may leave out, and the period only when its data gives neither end of one and the event has a time, since it is reckoned from the start (`firstRegistrationPeriod` in `firstSetup.ts`). What the kind gives the first variant is one value, `firstVariantSetup`.

A draft is mostly created from a name, with no time and no variant, so the setup form gives that to the first variant it makes, from the start as the form holds it then: `EventRegistrationFields` reads the form's `eventStart` and `eventEnd` with `Values` and hands the start and the value to its field of the kind `registrationShape`, which makes the variant with `newFirstVariantSetup`, and one given no period closes at that start.

Nothing else reads them, so a save never gives them again and never overwrites what an administrator chose. Whether a period was chosen by hand is not stored, so a start set later does not move a period already there.

## A phone number

**A phone number** may be required of a user who registers themselves, `Event.requiresPhoneNumber`, on an event of any kind and on the waiting list too. `register` refuses one whose `User.mobile` is empty, under the event's lock and after the seat on a linked event. An administrator registering someone by hand is not held to it, and neither is a guest, nor one registered already when the switch is turned on or who takes their number away later.

The event's page is told only whether a number is missing, `phoneNumberMissing` of the `RegistrationEligibility`, and then shows `GivePhoneNumberSubmitter`, a form of the profile's own `updateProfile`, in place of the button that registers, also before registration opens.

## What may be done with a registration

**What may be done with a registration** is said once, in `eventRegistrationActs` (`registration/acts.ts`): leaving, switching slot, editing the note and asking to be deregistered, and an administrator's approval of that. Each act is a list of its refusals in the order they are given, each with a name, the text the server refuses with, and the facts it holds for.

An operation reads the facts and calls the act's `assertAllowed`. For what one does with one's own registration, the event's page asks the act's `refusalOf` for the name of the refusal, shows or leaves out the button by it, and has words of its own, so a new refusal is a new entry in the list and holds on both sides. No page asks about the approval. An administrator who acts for someone is not held to `leave` and `switchSlot`.

What takes more than the registration, its event and its variant, such as whether a slot is free, is refused in the operation. So is asking without a place or while a request is open, and switching without a slot. Registering is refused there too, and the page gives its refusals in another order and other words, by `wayInFor` (`_components/Event/wayIn.ts`), which says how registering stands for one who is not registered. The two share the registration period, `eventRegistrationLib.periodFor`, which counts the minutes a user is held back by their dots.

## A change of who holds a place

**A change of who holds a place** goes through `changePlaces` (`registration/fixState.ts`), which takes the event's lock first, gives the change the time to wait for it that a sign-up has, and tells those taken off the waiting list once it is saved. The change fixes the places itself with `fixVariantPlaces`.

`fixVariantPlaces` reads the variant under the lock, and `planPlaces` (`registration/placePlan.ts`) decides from what it read, without the database, who goes back to the waiting list, who is seated in which quota and slot, and who is told. That is a `PlacePlan`, which `fixVariantPlaces` then writes. A new condition for a place goes in `planPlaces`, and what it needs to know in `VariantPlaces`.

What changes something else of the registrations under the lock goes through `underEventLock` (`registration/queue.ts`). `eventOperations.destroy` does neither, since it takes a linking event's lock before the event's.

## The channel of a kind

**The channel of a kind** is the special notification channel the own channels of its events sit under, `eventKindNotificationChannels` in `src/services/events/notifications/kindChannels.ts`. `EVENT` is the ordinary events'. That of another kind has no `special`: `implementSpecialNotificationChannel` takes `eventKind` in its place, and its row is told by `NotificationChannel.eventKind`.

## In the contracts

The kind is data of `eventContract.create` alone, `eventDataFieldSchemas.kind`, which it must be given, and the form that creates an event, `CreateEventSubmitter`, has it as a select on top, with the `defaultKind` of the pages it is on picked. A list of events, the registrations' `readUpcomingOfUser` among them, must be given the `kinds` it is of, `eventParamsFieldSchemas.kinds`, and the read of one event may be: it is then not found when it is of none of them. Another service that takes a kind or kinds takes the events' schema for it, as the notifications' `createChannels` does.

## The pages

A mount of the event page kit says which kinds it shows, as `kindsToShow` in its `EventPagesConfig`. Omega's site shows every kind. The career site has one mount per kind, under `/career/company-presentations` and `/career/speed-interviews`. An event of a kind a mount does not show is not found under it, since its pages read it with `kinds`.

## Home pages

Each kind has the pages it belongs on, in `src/app/_pageKits/events/homePages.ts`. `eventRoutesFrom(pages, event).event(event)` links under those pages when they show the event's kind and on the home pages of the kind otherwise, so a link to an event always takes its kind and none is built by hand. What is rendered on no pages, as a notification is, links with `eventHomeRoutes(event).event(event)`. Both are in `routesOfEvent.ts` beside it.

## The career site's kinds

**The career site's kinds** are those whose home pages are on the career site, `careerEventKinds` in `src/app/(careers)/eventKinds.ts`. The career search, the student's page, the company's page and the front page's highlights read them from there, and no kind is named in them. The highlights take an event of these kinds and no other, by `highlightableEvent`, which the front page and the administrators' page both read.

## A new kind

**A new kind** is a value in the enum, an entry in `kinds.ts` with how its events are first set up, a channel in `eventKindNotificationChannels`, and its home pages: a mount of the kit, entered in `eventHomePages`. The channel is its owner's as every special channel is: an entry of the owner's contract implementing `notificationChannelContract.readSpecial`, and `implementSpecialNotificationChannel` of that entry in a file of its own, as `careers` has the presentations' and the speed interviews' under Contactor's.

The compiler asks for the entries, and does not find the route folder of the mount or an event of the kind in the dev seeder. A kind with home pages on the career site is then among `careerEventKinds`, and takes two things more: its entry in the career navigation, and its channel in the `eventKindNotificationChannels` of `careersServerCapabilities`, which the student's page shows.

## Who may see and administrate an event

**The admin visibility of an event** decides who may change it, its quotas and its registrations, `eventAdminLevel` in `events/auth.ts`. `EVENT_ADMIN` bypasses it. The creator holds a draft while no one administrates it, as one made from just a name, and a host chosen later takes over at once.

**An event is seen**, `canSeeEvent`, by those who administrate it and the users of its company, by everyone once it is published and viewable by all, and otherwise, once published, by whoever passes the visibility of one of its quotas. A draft is its administrators' and its company's alone.

A list of events is filtered by the same, written as where clauses, `eventsAdministeredBy` and `eventsSeenBy`, and `visibilitiesShowingEvent` gives the visibilities that show an event, for the page to describe. These three change together with the two authorizers. Those with `EVENT_ADMIN`, the users of the event's company and the creator who holds a draft see it without passing any of those visibilities.

## The company of an event

**A company** is not a matter of kind. An event of any kind may have one, `Event.companyId`, set in its setup form.

Putting a company on an event takes `COMPANY_USE` besides the event's own authorizer, while keeping or clearing it does not: `mayPutCompany` in `events/auth.ts` is ANDed into the authorizers of `eventContract.create` and `saveSetup` and takes `{ setsCompany }`, which the operation's `authorizerData` reads from the write and the stored event (`setsCompany` in `events/access.ts`), and which a page or a form that decides the authorizer before a company is picked gives as `false`.

The field is the setup form's own kind `company` (`EventSetupKinds.tsx`), which holds the company's id, writes `null` to take it away, and binds `CompanyPicker` from `_components/Company/`: the company by its name, and for those `useAllowed` lets read the companies a button that opens the list job ads pick from in a pop-up, which a pick closes. `EventSetupForm` mounts a `PopUpProvider` of its own around its form, since the form stands in a pop-up itself, which a second one of the app's provider would replace, and so that the list is shown before the `<form>` and not in it, where its buttons and Enter would submit the form.

Its page and cards show the company when the event has one, and the search finds an event by its company's name. The company's page on the career site lists its events by kind: the kinds at home on the career site first, the coming ones, and the earlier ones newest first, a page at a time on a button. They are read by the lists of events, `readManyCurrent` and `readManyArchivedPage`, with `companyId` among their params, `eventParamsFieldSchemas.companyId`, the earlier ones through `EventArchivePaging`, mounted once for each kind, so a reader is shown what those lists would show them.

The company's own users see its events, drafts too, which a card marks, and open one on the site it is at home on, where their login signs them in as well. `.companyMember()` is one of the branches of `canSeeEvent`, on the `companyId` of `EventAccess`, and of `eventsSeenBy`. Seeing is all it gives them, since every authorizer that gives more of an event asks for its administrators or for a user.

**What an event shows of its company** is its name and logo, `eventCompanySelection`, and nothing else of it: those are public through an event that is, while the rest of a company takes `COMPANY_USE` or membership of it. `CompanyLogoAndName` shows them, and on the event's page the name links to the company's page only for those the companies' `read` lets in, the page's `allowed.readCompany`.
