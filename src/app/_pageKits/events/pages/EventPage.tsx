import styles from './EventPage.module.scss'
import { readEventPageAccess } from './readEventPageAccess'
import { eventLinks } from '@/pageKits/events/links'
import { showsSeveralKinds } from '@/pageKits/events/config'
import { eventKinds } from '@/services/events/kinds'
import { omegaLinks } from '@/app/(omegaweb)/links'
import ShowAndEditName from '@/components/Event/ShowAndEditName'
import RegistrationUI from '@/components/Event/RegistrationUI'
import RegistrationsList from '@/components/Event/RegistrationsList'
import EventAdmin from '@/components/Event/EventAdmin'
import EventQuotaList from '@/components/Event/EventQuotaList'
import EventPaymentSection from '@/components/Event/EventPaymentSection'
import EventSeatingWishes from '@/components/Event/EventSeatingWishes'
import EventSection from '@/components/Event/EventSection'
import CompanySlotSchedule from '@/components/Event/CompanySlotSchedule'
import EventInfoRow from '@/components/Event/EventInfoRow'
import NotificationSubscriptionTree from '@/components/Notifications/NotificationSubscriptionTree'
import EventLocationMap from '@/components/Event/EventLocationMap'
import EventTag from '@/components/Event/EventTag'
import CompanyLogoAndName from '@/components/Company/CompanyLogoAndName'
import DateDisplay from '@/components/Date/Date'
import CmsImage from '@/components/Cms/CmsImage/CmsImage'
import CmsParagraph from '@/components/Cms/CmsParagraph/CmsParagraph'
import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import DraftBanner from '@/components/UI/DraftBanner'
import { AdminHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import HeaderItemLink from '@/components/HeaderItems/HeaderItemLink'
import { eventClientCapabilities } from '@/capabilities/events/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { eventTagServerCapabilities } from '@/capabilities/events/tags/serverCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import {
    notificationSubscriptionServerCapabilities,
} from '@/capabilities/notifications/subscription/serverCapabilities'
import { eventDeregistrationServerCapabilities } from '@/capabilities/events/deregistration/serverCapabilities'
import { eventSeatingServerCapabilities } from '@/capabilities/events/seating/serverCapabilities'
import { eventSlotServerCapabilities } from '@/capabilities/events/slots/serverCapabilities'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { stripeCustomerServerCapabilities } from '@/capabilities/stripeCustomers/serverCapabilities'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { withNothingPicked } from '@/services/events/auth'
import { hasNoTime, hasStarted } from '@/services/events/setupChecks'
import { eventCapabilities } from '@/capabilities/events/capabilities'
import { eventDeregistrationCapabilities } from '@/capabilities/events/deregistration/capabilities'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { eventSlotCapabilities } from '@/capabilities/events/slots/capabilities'
import { companyCapabilities } from '@/capabilities/careers/companies/capabilities'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { checkVisibility } from '@/auth/visibility/checkVisibility'
import { allowedToJsObject, runCapability } from '@/auth/authorizer/capabilities'
import { serverPage, withFallback } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { faCalendar, faLocationDot, faLock, faPeopleGroup, faQrcode } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { PageOperationArgs } from '@/app/ServerPage'

const iconRowClassName = `
    m-0 flex items-center gap-3 text-m
    [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-base-content/80
`

/** The page of one event, rendered under the config's path on Omega's site and on the career site. */
export function eventPage(config: EventPagesConfig) {
    const links = eventLinks(config)
    return serverPage({
        operation: async ({ params, session }: PageOperationArgs<{ nameAndId: string }>) => {
            const event = await eventServerCapabilities.read({
                params: {
                    id: decodeVevenUriHandleError(params.nameAndId),
                    kinds: config.kindsToShow,
                }
            })

            const tags = await eventTagServerCapabilities.readAll({})

            // Without COMMITTEE_USE the edit form simply gets no committee picker.
            const committees = await withFallback(committeeServerCapabilities.readAll({}), null)

            const { access, adminVisibilityKnown } = await readEventPageAccess(event)

            const administers = runCapability(session, {
                capability: eventCapabilities.saveSetup,
                authorizerData: withNothingPicked(access),
            }).authorized
            const ledgerAccounts = administers
                ? await withFallback(ledgerAccountServerCapabilities.readAccessible({
                    params: { includeGroupAccounts: true, includeUserAccounts: false },
                }), [])
                : []
            const linked = await eventServerCapabilities.readLinked({ params: { id: event.id } })
            const linkable = administers && eventKinds[event.kind].linksTo
                ? await withFallback(eventServerCapabilities.readLinkable({ params: { id: event.id } }), [])
                : []

            const publishProblems = administers
                ? await eventServerCapabilities.readPublishProblems({ params: { id: event.id } })
                : []

            const dotPunishment = event.variants.length > 0 && session.user
                ? await eventRegistrationServerCapabilities.readDotPunishmentOfUser({
                    params: { userId: session.user.id },
                })
                : null

            // Per variant: the viewer's registration, the quotas they pass, and whether one has a place.
            const userId = session.user?.id
            const registrations = event.variants.length > 0 && userId !== undefined
                ? await Promise.all(event.variants.map(variant => eventRegistrationServerCapabilities.readOfUser({
                    params: { eventId: event.id, userId, variantId: variant.id },
                })))
                : event.variants.map(() => null)
            // Told before they try, in the words the refusal would use.
            const seatRefusal = event.variants.length > 0 && userId !== undefined
                ? await eventRegistrationServerCapabilities.readSeatRefusal({ params: { eventId: event.id, userId } })
                : null
            const phoneNumberMissing = event.requiresPhoneNumber && event.variants.length > 0 && userId !== undefined
                && !(await userServerCapabilities.read({ params: { id: userId } })).mobile
            // Only a user is shown the slots, with the registration.
            const slots = await Promise.all(event.variants.map(async variant => (
                variant.registrationType === 'SLOTTED' && session.user
                    ? await eventSlotServerCapabilities.readOfVariant({ params: { variantId: variant.id } })
                    : null
            )))
            const variantViews = event.variants.map((variant, index) => {
                const eligibleQuotas = variant.quotas.filter(quota => checkVisibility(session.memberships, quota.visibility))
                return {
                    variant,
                    registration: registrations[index],
                    slots: slots[index],
                    eligibleQuotaIds: session.user ? eligibleQuotas.map(quota => quota.id) : null,
                    eligibility: {
                        seatRefusal,
                        phoneNumberMissing,
                        placeAvailable: eligibleQuotas.some(quota => quota.numOfRegistrations < quota.places)
                            && (slots[index]?.some(slot => slot.free) ?? true),
                    },
                }
            })

            let eventPaymentBalance: number | undefined
            let eventPaymentCustomerSessionSecret: string | undefined

            if (event.takesPayment && session.user) {
                eventPaymentBalance = (await ledgerAccountServerCapabilities.calculateBalance({
                    params: { userId: session.user.id },
                })).amount

                const customerSession = await withFallback(
                    stripeCustomerServerCapabilities.createSession({ params: { userId: session.user.id } }),
                    null
                )
                eventPaymentCustomerSessionSecret = customerSession?.customerSessionClientSecret
            }

            const channelsOfEvent = [
                event.notificationChannel,
                event.infoNotificationChannel,
                event.generalNotificationChannel,
            ]
            const subscriptions = session.user
                ? await notificationSubscriptionServerCapabilities.read({
                    params: { userId: session.user.id, channelIds: channelsOfEvent.map(channel => channel.id) },
                })
                : []

            const eventHasStarted = hasStarted(event)
            // For giving dots after the event; readable by those administrating it.
            const eventHasEnded = eventHasStarted && event.eventEnd < new Date()
            const notAttended = administers && event.takesRegistration && eventHasEnded
                ? await withFallback(
                    eventRegistrationServerCapabilities.readNotAttended({ params: { eventId: event.id } }),
                    null,
                )
                : null
            // For those administrating it too, so no one else is made to ask for it and be refused.
            const statistics = administers && event.takesRegistration
                ? await withFallback(eventServerCapabilities.readStatistics({ params: { id: event.id } }), null)
                : null
            const seatingBoard = administers && event.takesRegistration
                ? await withFallback(eventSeatingServerCapabilities.readBoard({ params: { id: event.id } }), null)
                : null
            const openDeregistrations = event.takesRegistration && runCapability(session, {
                capability: eventDeregistrationCapabilities.readOpenOfEvent,
                authorizerData: access,
            }).authorized
                ? await withFallback(
                    eventDeregistrationServerCapabilities.readOpenOfEvent({ params: { eventId: event.id } }),
                    null,
                )
                : null
            // For placing those who hold a slot in new ones, and moving one to a free one.
            const slotBoards = Object.fromEntries(administers
                ? await Promise.all(event.variants
                    .filter(variant => variant.registrationType === 'SLOTTED')
                    .map(async variant => [
                        variant.id,
                        await withFallback(
                            eventSlotServerCapabilities.readBoard({ params: { variantId: variant.id } }),
                            { slots: [], withoutSlot: [] },
                        ),
                    ] as const))
                : [])
            const companySchedules = runCapability(session, {
                capability: eventSlotCapabilities.readCompanySchedule,
                authorizerData: { companyId: event.companyId, kind: event.kind },
            }).authorized
                ? await Promise.all(event.variants
                    .filter(variant => variant.registrationType === 'SLOTTED')
                    .map(async variant => ({
                        id: variant.id,
                        name: variant.name,
                        schedule: await eventSlotServerCapabilities.readCompanySchedule({
                            params: { variantId: variant.id },
                        }),
                    })))
                : null
            const ownSeating = event.takesRegistration && session.user
                ? await withFallback(
                    eventSeatingServerCapabilities.readOwn({ params: { id: event.id, userId: session.user.id } }),
                    null,
                )
                : null

            return {
                event,
                tags,
                committees,
                access,
                adminVisibilityKnown,
                ledgerAccounts,
                linked,
                linkable,
                publishProblems,
                dotPunishment,
                variantViews,
                eventPaymentBalance,
                eventPaymentCustomerSessionSecret,
                eventHasStarted,
                notAttended,
                channelsOfEvent,
                subscriptions,
                statistics,
                seatingBoard,
                openDeregistrations,
                slotBoards,
                companySchedules,
                ownSeating,
            }
        },
        capabilities: (data, session) => ({
            destroy: { capability: eventCapabilities.destroy, authorizerData: data.access },
            saveSetup: {
                capability: eventCapabilities.saveSetup,
                authorizerData: withNothingPicked(data.access),
            },
            setPublished: { capability: eventCapabilities.setPublished, authorizerData: data.access },
            connectToLedgerAccount: {
                capability: eventCapabilities.connectToLedgerAccount,
                authorizerData: {
                    ...data.access,
                    accounts: data.ledgerAccounts.map(account => account.ownership),
                },
            },
            createNotification: {
                capability: eventNotificationCapabilities.createNotification,
                authorizerData: data.access,
            },
            readRegistrations: { capability: eventRegistrationCapabilities.readPage, authorizerData: data.access },
            readRegistrationsDetailed: {
                capability: eventRegistrationCapabilities.readPageDetailed,
                authorizerData: data.access,
            },
            registerAsAdmin: { capability: eventRegistrationCapabilities.createAsAdmin, authorizerData: data.access },
            registerGuest: { capability: eventRegistrationCapabilities.createGuest, authorizerData: data.access },
            takeAttendance: {
                capability: eventRegistrationCapabilities.registerAttendance,
                authorizerData: session.user ? { ...data.access, userId: session.user.id } : null,
            },
            readCompany: {
                capability: companyCapabilities.read,
                authorizerData: data.event.company ? { companyId: data.event.company.id } : null,
            },
        }),
        metadata: (data) => ({ title: data.event.name }),
        render: ({ data, allowed, session }) => {
            const { event, tags, committees, access, ledgerAccounts, dotPunishment } = data
            const severalVariants = event.variants.length > 1

            return (
                <div className="w-full flex flex-wrap items-stretch gap-2">
                    {!event.published && <div className="flex-[0_0_100%]">
                        <DraftBanner>
                            Arrangementet er ikke publisert. Bare de som administrerer det
                            {event.companyId !== null && ' og bedriftens brukere'} ser det.
                            {allowed.setPublished.authorized && ' Publiser det under Administrer.'}
                        </DraftBanner>
                    </div>}
                    <span className={`
                        ${styles.coverImage}
                        flex-[0_0_100%] block relative h-[20em]
                        max-mobile:h-auto max-mobile:aspect-video
                        bg-base-100 rounded-round overflow-hidden
                    `}>
                        <CmsImage
                            cmsImage={event.coverImage}
                            width={900}
                            sizes="100vw"
                            capability={ClientCapabilities.bind(
                                ClientCapabilities.under(eventClientCapabilities, 'updateCmsCoverImage'),
                                {
                                    implementationParams: { eventId: event.id },
                                    authorizerData: { ...access, ...noImagePicked },
                                },
                            )}
                        />
                        <div className={`
                            ${styles.overlay}
                            absolute inset-[auto_0_0_0] flex flex-wrap items-baseline gap-x-[1em] gap-y-0 pt-8 px-6 pb-4
                            bg-[linear-gradient(to_bottom,transparent,rgb(0_0_0/60%))] rounded-b-round
                            [&_h1]:text-xxl [&_h1]:wrap-anywhere [&_h1]:text-white
                        `}>
                            {showsSeveralKinds(config) && (
                                <SiteLink
                                    href={links.list({ kinds: [event.kind] })}
                                    className="flex-[0_0_100%] text-sm uppercase tracking-wide text-white no-underline"
                                >
                                    {eventKinds[event.kind].name}
                                </SiteLink>
                            )}
                            <ShowAndEditName event={event} config={config} access={access} />
                            <ul className="
                                list-none flex flex-wrap gap-x-[1em] gap-y-0
                                [&_a]:no-underline
                            ">
                                {/* Where the list takes no tag filter, the tags are not links. */}
                                {event.tags.map(tag => (
                                    <li key={tag.id}>
                                        {config.tagFilter ? (
                                            <SiteLink href={links.list({ tagNames: [tag.name] })}>
                                                <EventTag eventTag={tag} />
                                            </SiteLink>
                                        ) : (
                                            <EventTag eventTag={tag} />
                                        )}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className={`
                            ${styles.overlay}
                            absolute top-2 right-2 z-1 flex flex-wrap justify-end gap-2
                        `}>
                            {(allowed.saveSetup.authorized || allowed.destroy.authorized
                                || allowed.registerAsAdmin.authorized || allowed.registerGuest.authorized
                                || allowed.createNotification.authorized
                            ) && (
                                <AdminHeaderItemPopUp popUpKey="EventAdmin">
                                    <div className="min-w-[min(90vw,62rem)]">
                                        <WithGroups
                                            when={allowed.saveSetup.authorized || (
                                                event.takesRegistration && allowed.registerAsAdmin.authorized
                                            )}
                                            fallback={<Skeleton className="h-[calc(100svh-10rem)] w-full" />}
                                        >
                                            <EventAdmin
                                                event={event}
                                                eventHref={links.event(event)}
                                                access={access}
                                                adminVisibilityKnown={data.adminVisibilityKnown}
                                                config={config}
                                                eventTags={tags}
                                                committees={committees}
                                                ledgerAccounts={
                                                    allowed.connectToLedgerAccount.authorized ? ledgerAccounts : []
                                                }
                                                statistics={data.statistics}
                                                seatingBoard={data.seatingBoard}
                                                deregistrations={data.openDeregistrations && session.user ? {
                                                    requests: data.openDeregistrations,
                                                    decidedById: session.user.id,
                                                } : null}
                                                slotBoards={data.slotBoards}
                                                linkedEvent={data.linked.linkedEvent}
                                                requiresLinkedEventSeat={data.linked.requiresLinkedEventSeat}
                                                publishProblems={data.publishProblems}
                                                linkable={data.linkable}
                                                slotsOfVariants={Object.fromEntries(data.variantViews.flatMap(view => (
                                                    view.slots ? [[view.variant.id, view.slots]] : []
                                                )))}
                                                allowed={allowedToJsObject({
                                                    saveSetup: allowed.saveSetup,
                                                    setPublished: allowed.setPublished,
                                                    destroy: allowed.destroy,
                                                    registerAsAdmin: allowed.registerAsAdmin,
                                                    registerGuest: allowed.registerGuest,
                                                    createNotification: allowed.createNotification,
                                                })}
                                            />
                                        </WithGroups>
                                    </div>
                                </AdminHeaderItemPopUp>
                            )}
                            {event.takesRegistration && allowed.takeAttendance.authorized && (
                                <HeaderItemLink
                                    href={links.attendance(event)}
                                    label="Registrer oppmøte"
                                    icon={faQrcode}
                                    iconOnlyScale={40}
                                />
                            )}
                        </div>
                    </span>
                    <div className="
                        grid gap-2 w-full grid-cols-[minmax(0,1fr)]
                        mobile:grid-cols-[minmax(0,1fr)_22rem] mobile:grid-rows-[auto_1fr]
                    ">
                        <EventSection title="Tid og sted">
                            <p className={iconRowClassName}>
                                <FontAwesomeIcon icon={faCalendar} />
                                {hasNoTime(event) ? <span>Tiden er ikke satt</span> : <span>
                                    <DateDisplay date={event.eventStart} includeSeconds={false} />
                                    {' – '}
                                    <DateDisplay date={event.eventEnd} includeSeconds={false} />
                                </span>}
                            </p>
                            <p className={iconRowClassName}>
                                <FontAwesomeIcon icon={faLocationDot} />
                                <span>{event.location}</span>
                            </p>
                            {event.hostedByCommittee && <p className={iconRowClassName}>
                                <FontAwesomeIcon icon={faPeopleGroup} />
                                <span>
                                    Arrangeres av <SiteLink href={omegaLinks.committee(event.hostedByCommittee)}>
                                        {event.hostedByCommittee.name}
                                    </SiteLink>
                                </span>
                            </p>}
                        </EventSection>
                        <aside className="
                            flex flex-col gap-2 min-w-0
                            mobile:col-start-2 mobile:row-start-1 mobile:row-span-2
                        ">
                            {event.company && <EventSection title="Bedrift">
                                <CompanyLogoAndName company={event.company} allowed={{ readCompany: allowed.readCompany }} />
                            </EventSection>}
                            {[data.linked.linkedEvent, data.linked.linkedFrom].map(linked => linked && (
                                <EventSection key={linked.id} title={eventKinds[linked.kind].name}>
                                    <SiteLink href={links.event(linked)}>{linked.name}</SiteLink>
                                    {data.linked.requiresLinkedEventSeat && <p className="m-0 text-base-content/80">
                                        Du må ha plass på presentasjonen for å melde deg på, ikke bare stå på
                                        ventelisten. Det sjekkes når du melder deg på, og når du får plass fra
                                        ventelisten.
                                    </p>}
                                </EventSection>
                            ))}
                            {event.variants.length > 0 ? data.variantViews.map(view => (
                                <EventSection
                                    key={view.variant.id}
                                    title={severalVariants ? view.variant.name : 'Påmelding'}
                                >
                                    {view.variant.description && (
                                        <p className="m-0 font-medium">{view.variant.description}</p>
                                    )}
                                    {!view.variant.takesRegistration && (
                                        <p className="m-0 text-base-content/80">Varianten har ingen plasser ennå.</p>
                                    )}
                                    <EventQuotaList quotas={view.variant.quotas} eligibleQuotaIds={view.eligibleQuotaIds} />
                                    {event.waitingList && (
                                        <EventInfoRow label="På venteliste">{view.variant.numOnWaitingList}</EventInfoRow>
                                    )}
                                    <EventInfoRow label="Påmeldingsstart">
                                        <DateDisplay date={view.variant.registrationStart} includeSeconds={false} />
                                    </EventInfoRow>
                                    <EventInfoRow label="Påmeldingsslutt">
                                        <DateDisplay date={view.variant.registrationEnd} includeSeconds={false} />
                                    </EventInfoRow>
                                    {event.bindingRegistration && <p className={iconRowClassName}>
                                        <FontAwesomeIcon icon={faLock} />
                                        <span>
                                            {view.registration?.state === 'WAITING_LIST'
                                                ? 'Påmeldingen er bindende fra du får plass'
                                                : 'Påmeldingen er bindende'}
                                        </span>
                                    </p>}
                                    {view.variant.takesRegistration && <RegistrationUI
                                        config={config}
                                        event={event}
                                        variant={view.variant}
                                        registration={view.registration}
                                        slots={view.slots}
                                        dotPunishment={dotPunishment}
                                        eligibility={view.eligibility}
                                        access={access}
                                        variantQuotaVisibilities={view.variant.quotas.map(quota => quota.visibility)}
                                    />}
                                    {view.variant.takesPayment && (
                                        <EventPaymentSection
                                            eventId={event.id}
                                            eventStart={event.eventStart}
                                            variant={view.variant}
                                            registration={view.registration}
                                            userId={session.user?.id ?? null}
                                            availableBalance={data.eventPaymentBalance}
                                            customerSessionClientSecret={data.eventPaymentCustomerSessionSecret}
                                        />
                                    )}
                                </EventSection>
                            )) : (
                                <EventSection title="Påmelding">
                                    <p className="text-base-content/80">Dette arrangementet tar ikke påmelding.</p>
                                </EventSection>
                            )}
                            {data.ownSeating && session.user && <EventSection title="Bordplassering">
                                <EventSeatingWishes
                                    eventId={event.id}
                                    userId={session.user.id}
                                    access={access}
                                    seating={data.ownSeating}
                                />
                            </EventSection>}

                            {session.user && (
                                <EventSection title="Varslinger">
                                    <NotificationSubscriptionTree
                                        userId={session.user.id}
                                        channels={data.channelsOfEvent}
                                        subscriptions={data.subscriptions}
                                    />
                                </EventSection>
                            )}
                        </aside>
                        <main className="min-w-0 p-4 bg-base-100 rounded-round">
                            <CmsParagraph
                                cmsParagraph={event.paragraph}
                                capability={ClientCapabilities.bind(
                                    ClientCapabilities.under(eventClientCapabilities, 'updateParagraphContent'),
                                    {
                                        implementationParams: { eventId: event.id },
                                        authorizerData: access,
                                    },
                                )}
                            />
                            {event.locationMap && <section aria-label="Kart til arrangementet">
                                <h2>Her finner du oss</h2>
                                <EventLocationMap locationMap={event.locationMap} />
                            </section>}
                        </main>
                    </div>

                    {data.companySchedules && <div className="flex-[0_0_100%] flex flex-col gap-2">
                        <CompanySlotSchedule variants={data.companySchedules} namesVariants={severalVariants} />
                    </div>}

                    {event.takesRegistration && allowed.readRegistrations.authorized && session.user && (
                        <div className="
                            flex-[0_0_100%] bg-base-100 p-2 rounded-round
                            [&>h4]:text-xl [&>h4]:font-bold
                        ">
                            <RegistrationsList
                                event={event}
                                access={access}
                                canReadDetailed={allowed.readRegistrationsDetailed.authorized}
                                userId={session.user.id}
                                eventHasStarted={data.eventHasStarted}
                                notAttended={data.notAttended}
                                openDeregistrations={data.openDeregistrations?.length ?? 0}
                                slotBoards={data.slotBoards}
                            />
                        </div>
                    )}
                </div>
            )
        },
    })
}
