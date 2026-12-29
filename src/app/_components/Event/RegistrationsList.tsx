'use client'
import { GiveEventDotSubmitter } from './EventDotSubmitters'
import GiveDotPopUp from './GiveDotPopUp'
import GiveDotsToAbsentees from './GiveDotsToAbsentees'
import AttendanceToggle from './AttendanceToggle'
import ManuallyPaidToggle from './ManuallyPaidToggle'
import MoveToQuotaForm from './MoveToQuotaForm'
import MoveToSlotForm from './MoveToSlotForm'
import {
    DestroyRegistrationAsAdminSubmitter,
    MoveRegistrationSubmitter,
    SetAttendanceSubmitter,
} from './RegistrationListSubmitters'
import { EventRegistrationPaging } from '@/contexts/paging/EventRegistrationPaging'
import { Paging } from '@/components/Paging/Paging'
import { PagingContext } from '@/contexts/paging/PagingContext'
import UserCard from '@/components/User/UserCard'
import { EventRegistrationDetailedPaging } from '@/contexts/paging/EventRegistrationDetailedPaging'
import UserDisplayName from '@/components/User/UserDisplayName'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import Slider from '@/components/UI/Slider'
import EmptyText from '@/components/UI/EmptyText'
import TextInput from '@/components/UI/TextInput'
import { useDebounce } from '@/hooks/useDebounce'
import { searchMaxLength } from '@/services/search/constants'
import { Form as DeclaredForm } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import ContactCard from '@/components/User/ContactCard'
import { REGISTRATION_READER_TYPE } from '@/services/events/registration/constants'
import { displaySlot } from '@/services/events/slots/display'
import { registrantName } from '@/services/events/registration/registrantName'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons'
import { useState } from 'react'
import type { EventAccess, EventFiltered } from '@/services/events/types'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'
import type { SlotBoard } from '@/services/events/slots/types'

const SEARCH_DEBOUNCE_MS = 300

// In view however the rest of the row is scrolled.
const deleteColumnClassName = 'sticky right-0 z-1 bg-inherit'

function DetailedTable({
    event,
    access,
    type,
    search,
    userId,
    eventHasStarted,
    notAttended,
    slotBoards,
}: {
    event: EventFiltered,
    access: EventAccess,
    type: REGISTRATION_READER_TYPE,
    search: string,
    userId: number,
    eventHasStarted: boolean,
    notAttended: EventRegistrationNotAttended[] | null,
    slotBoards: Record<number, SlotBoard>,
}) {
    const onWaitingList = type === REGISTRATION_READER_TYPE.WAITING_LIST
    const severalVariants = event.variants.length > 1
    const severalQuotas = event.variants.some(variant => variant.quotas.length > 1)
    // The waiting list waits for any slot, so only those with a place have one.
    const showsSlots = !onWaitingList && event.variants.some(variant => variant.registrationType === 'SLOTTED')
    // "Møtt" and "Prikk" are counted also where their authorizer refuses, since a span past the last column draws no more.
    const columns = 9 + (severalVariants ? 1 : 0) + (severalQuotas ? 1 : 0) + (showsSlots ? 1 : 0)
        + (event.takesPayment ? 1 : 0)
    const quotasOfVariant = (variantId: number | undefined) =>
        event.variants.find(variant => variant.id === variantId)?.quotas ?? []
    // Who has a dot for it already is known once the event is over. Until then giving a second one is refused.
    const isAbsent = (registrantId: number, attendedAt: Date | null) => eventHasStarted && !onWaitingList
        && attendedAt === null && (notAttended?.some(({ user }) => user.id === registrantId) ?? true)
    const move = Submitter.bind(MoveRegistrationSubmitter, { authorizerData: access })
    const destroy = Submitter.bind(DestroyRegistrationAsAdminSubmitter, { authorizerData: access })
    const setAttendance = Submitter.bind(SetAttendanceSubmitter, { authorizerData: { ...access, userId } })
    const giveDot = Submitter.bind(GiveEventDotSubmitter, { authorizerData: { ...access, userId } })

    return <Paging.Provider
        paging={PagingContext.bind(EventRegistrationDetailedPaging, { authorizerData: access })}
        key={search}
        serverRenderedData={[]}
        startPage={{
            page: 0,
            pageSize: 50
        }}
        details={{
            eventId: event.id,
            type,
            search,
        }}
    >
        <div className="w-0 min-w-full overflow-x-auto scroll-pl-44 scroll-pr-40">
            <table className="
                ohma-table
                [&_a]:no-underline [&_a]:text-inherit
            ">
                <thead>
                    <tr>
                        <th>Flytt</th>
                        {severalVariants && <th>Variant</th>}
                        {severalQuotas && <th>Kvote</th>}
                        {showsSlots && <th>Tidsluke</th>}
                        <th>Navn</th>
                        <th>E-post</th>
                        <th>Mobil</th>
                        <th>Allergier</th>
                        <th>Notat</th>
                        {event.takesPayment && <th>Betalt</th>}
                        <DeclaredForm.Allowed submitter={setAttendance}><th>Møtt</th></DeclaredForm.Allowed>
                        <DeclaredForm.Allowed submitter={giveDot}><th>Prikk</th></DeclaredForm.Allowed>
                        <th className={deleteColumnClassName}>Slett</th>
                    </tr>
                </thead>
                <tbody>
                    <Paging.EndlessScroll
                        paging={EventRegistrationDetailedPaging}
                        emptyText={emptyRegistrationsText(type, search, eventHasStarted)}
                        columns={columns}
                        renderer={row => {
                            const name = row.user ? <SiteLink to={userRoutes.user(row.user)}>
                                <UserDisplayName user={row.user} width={20} />
                            </SiteLink> : row.contact?.name
                            return <tr key={row.id}>
                                <td>
                                    <div className="flex gap-1">
                                        {/* The waiting list is a queue; a place is only given by a freed one or by hand. */}
                                        {onWaitingList && (['UP', 'DOWN'] as const).map(direction => <DeclaredForm.Form
                                            key={direction}
                                            submitter={Submitter.bind(move, {
                                                params: { registrationId: row.id, direction },
                                            })}
                                            submitText={<>
                                                <FontAwesomeIcon icon={direction === 'UP' ? faArrowUp : faArrowDown} />
                                                <span className="sr-only">
                                                    Flytt {registrantName(row)} {direction === 'UP' ? 'opp' : 'ned'} på
                                                    ventelisten
                                                </span>
                                            </>}
                                            buttonClassName="relative w-auto!"
                                            refreshOnSuccess
                                        />)}
                                        {(onWaitingList || severalQuotas) && <MoveToQuotaForm
                                            registrationId={row.id}
                                            currentQuotaId={row.quota?.id ?? null}
                                            quotas={quotasOfVariant(row.quota?.variant.id ?? row.waitingListVariant?.id)}
                                            registrantName={registrantName(row)}
                                            access={access}
                                        />}
                                    </div>
                                </td>
                                {severalVariants && <td>{row.quota?.variant.name ?? row.waitingListVariant?.name}</td>}
                                {severalQuotas && <td>{row.quota?.name}</td>}
                                {showsSlots && <td className="tabular-nums">
                                    {row.slot && displaySlot(row.slot)}
                                    {row.slot && row.quota && <MoveToSlotForm
                                        registrationId={row.id}
                                        slots={slotBoards[row.quota.variant.id]?.slots ?? []}
                                        registrantName={registrantName(row)}
                                        access={access}
                                    />}
                                </td>}
                                <td>{name}</td>
                                <td className="min-w-40 wrap-anywhere">{row.user ? row.user.email : row.contact?.email}</td>
                                <td>{row.user ? row.user.mobile : row.contact?.mobile}</td>
                                <td>{row.user ? row.user.allergies : 'Ukjent'}</td>
                                <td>{row.note}</td>
                                {event.takesPayment && <td>
                                    {row.ledgerTransactions.length > 0 ? 'Ja' : <ManuallyPaidToggle
                                        registrationId={row.id}
                                        manuallyPaid={row.manuallyPaid}
                                        registrantName={registrantName(row)}
                                        access={access}
                                    />}
                                </td>}
                                <DeclaredForm.Allowed submitter={setAttendance}><td>
                                    <AttendanceToggle
                                        registrationId={row.id}
                                        registeredById={userId}
                                        attended={row.attendedAt !== null}
                                        registrantName={registrantName(row)}
                                        access={access}
                                        buttonClassName="w-auto! whitespace-nowrap"
                                    />
                                </td></DeclaredForm.Allowed>
                                <DeclaredForm.Allowed submitter={giveDot}><td>
                                    {row.user && <GiveDotPopUp
                                        eventId={event.id}
                                        eventKind={event.kind}
                                        access={access}
                                        accuserId={userId}
                                        userId={row.user.id}
                                        registrantName={registrantName(row)}
                                        absent={isAbsent(row.user.id, row.attendedAt)}
                                        popUpKey={`giveDot-${row.id}`}
                                    />}
                                </td></DeclaredForm.Allowed>
                                <td className={deleteColumnClassName}>
                                    <DeclaredForm.Form
                                        submitter={Submitter.bind(destroy, { params: { registrationId: row.id } })}
                                        submitText={<>
                                            Slett<span className="sr-only"> påmeldingen til {registrantName(row)}</span>
                                        </>}
                                        refreshOnSuccess
                                        submitColor="error"
                                        buttonClassName="relative w-auto!"
                                        confirmation={
                                            `Er du sikker på at du vil slette påmeldingen til ${registrantName(row)}?`
                                        }
                                    />
                                </td>
                            </tr>
                        }}
                    />
                </tbody>
            </table>
        </div>
    </Paging.Provider>
}

function RegistrationCards({ eventId, access, type, variantId, search, emptyText }: {
    eventId: number,
    access: EventAccess,
    type: REGISTRATION_READER_TYPE,
    variantId?: number,
    search: string,
    emptyText: string,
}) {
    return <Paging.Provider
        paging={PagingContext.bind(EventRegistrationPaging, { authorizerData: access })}
        key={search}
        serverRenderedData={[]}
        startPage={{
            page: 0,
            pageSize: 50
        }}
        details={{ eventId, type, variantId, search }}
    >
        <div className="
            w-full grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2
            [&>:last-child]:col-span-full
        ">
            <Paging.EndlessScroll
                paging={EventRegistrationPaging}
                emptyText={emptyText}
                renderer={row => {
                    if (row.user) {
                        return <UserCard key={row.id} user={{
                            ...row.user,
                            image: row.image
                        }} />
                    }
                    return <ContactCard key={row.id} name={row.contact?.name ?? 'Ukjent'} image={row.image} />
                }}
            />
        </div>
    </Paging.Provider>
}

/** With several variants, each gets its own list, so friends can see where someone is. */
function DefaultList({ event, access, type, search, eventHasStarted }: {
    event: EventFiltered,
    access: EventAccess,
    type: REGISTRATION_READER_TYPE,
    search: string,
    eventHasStarted: boolean,
}) {
    const emptyText = emptyRegistrationsText(type, search, eventHasStarted)
    if (event.variants.length < 2) {
        return <RegistrationCards
            eventId={event.id}
            access={access}
            type={type}
            search={search}
            emptyText={emptyText}
        />
    }

    const countOf = (variant: EventFiltered['variants'][number]) => (
        type === REGISTRATION_READER_TYPE.WAITING_LIST ? variant.numOnWaitingList : variant.numOfRegistrations
    )
    const variants = event.variants.filter(variant => countOf(variant) > 0)
    if (variants.length === 0) return <EmptyText>{emptyText}</EmptyText>

    return <div className="flex flex-col gap-3 w-full">
        {variants.map(variant => <section
            key={variant.id}
            className="flex flex-col gap-2"
        >
            <h5 className="m-0 text-l font-bold">
                {variant.name} {!search && <span className="font-normal text-base-content/80">({countOf(variant)})</span>}
            </h5>
            <RegistrationCards
                eventId={event.id}
                access={access}
                type={type}
                variantId={variant.id}
                search={search}
                emptyText={emptyText}
            />
        </section>)}
    </div>
}

export default function RegistrationsList({
    event,
    access,
    canReadDetailed,
    userId,
    eventHasStarted,
    notAttended,
    openDeregistrations,
    slotBoards,
}: {
    event: EventFiltered,
    access: EventAccess,
    canReadDetailed: boolean,
    /** The session's user, in whose name attendance is taken and dots are given. */
    userId: number,
    /** By the server's clock as the page was read. No dot for not showing up is offered until it has. */
    eventHasStarted: boolean,
    /**
     * Who did not show up and has no dot for it, once the event is over - null while it is not, or for those who
     * may not give dots.
     */
    notAttended: EventRegistrationNotAttended[] | null,
    /** How many ask to be deregistered. None for those who may not answer them. */
    openDeregistrations: number,
    /** The slots of each slotted variant by its id, with who holds them, for moving someone to a free one. */
    slotBoards: Record<number, SlotBoard>,
}) {
    const [detailedView, setDetailedView] = useState(false)
    const [search, setSearch] = useState('')
    const changeSearch = useDebounce(setSearch, SEARCH_DEBOUNCE_MS)

    return <>
        <h4>Påmeldte</h4>
        {openDeregistrations > 0 && <p className="m-0">
            {openDeregistrations} ber om å bli meldt av. Svar under Administrer.
        </p>}
        <TextInput
            label="Søk etter navn"
            name="registrationSearch"
            maxLength={searchMaxLength}
            onChange={changeEvent => changeSearch(changeEvent.target.value.trim())}
            className="max-w-none! mt-0!"
        />
        {notAttended && notAttended.length > 0 && <GiveDotsToAbsentees
            eventId={event.id}
            eventKind={event.kind}
            access={access}
            accuserId={userId}
            notAttended={notAttended}
        />}
        {canReadDetailed && <Slider
            label="Detaljert visning"
            name="detailedView"
            onChange={e => setDetailedView(e.target.checked)}
            checked={detailedView}
        />}
        {detailedView ? <DetailedTable
            event={event}
            access={access}
            type={REGISTRATION_READER_TYPE.REGISTRATIONS}
            search={search}
            userId={userId}
            eventHasStarted={eventHasStarted}
            notAttended={notAttended}
            slotBoards={slotBoards}
        /> : <DefaultList
            event={event}
            access={access}
            type={REGISTRATION_READER_TYPE.REGISTRATIONS}
            search={search}
            eventHasStarted={eventHasStarted}
        />}

        {event.waitingList && <>
            <h4>Venteliste</h4>
            {detailedView ? <DetailedTable
                event={event}
                access={access}
                type={REGISTRATION_READER_TYPE.WAITING_LIST}
                search={search}
                userId={userId}
                eventHasStarted={eventHasStarted}
                notAttended={notAttended}
                slotBoards={slotBoards}
            /> : <DefaultList
                event={event}
                access={access}
                type={REGISTRATION_READER_TYPE.WAITING_LIST}
                search={search}
                eventHasStarted={eventHasStarted}
            />}
        </>}
    </>
}

function emptyRegistrationsText(type: REGISTRATION_READER_TYPE, search: string, eventHasStarted: boolean) {
    if (search) return 'Ingen treff.'
    if (type === REGISTRATION_READER_TYPE.WAITING_LIST) return 'Ingen på ventelisten.'
    return eventHasStarted ? 'Ingen er påmeldt.' : 'Ingen er påmeldt ennå.'
}
