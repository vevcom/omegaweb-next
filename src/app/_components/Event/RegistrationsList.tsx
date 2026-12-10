'use client'
import GiveDotPopUp from './GiveDotPopUp'
import GiveDotsToAbsentees from './GiveDotsToAbsentees'
import MoveToQuotaForm from './MoveToQuotaForm'
import {
    DestroyRegistrationAsAdminSubmitter,
    MoveRegistrationSubmitter,
    SetAttendanceSubmitter,
    SetManuallyPaidSubmitter,
} from './RegistrationListSubmitters'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import { EventRegistrationPagingProvider, EventRegistrationPagingContext } from '@/contexts/paging/EventRegistrationPaging'
import UserCard from '@/components/User/UserCard'
import {
    EventRegistrationDetailedPagingProvider,
    EventRegistrationDetailedPagingContext,
} from '@/contexts/paging/EventRegistrationDetailedPaging'
import UserDisplayName from '@/components/User/UserDisplayName'
import { omegaLinks } from '@/app/(omegaweb)/links'
import Slider from '@/components/UI/Slider'
import TextInput from '@/components/UI/TextInput'
import { useDebounce } from '@/hooks/useDebounce'
import { searchMaxLength } from '@/services/search/constants'
import { Form as DeclaredForm } from '@/components/Form/Declared/Form'
import ContactCard from '@/components/User/ContactCard'
import { REGISTRATION_READER_TYPE } from '@/services/events/registration/constants'
import SiteLink from '@/components/SiteLink/SiteLink'
import { useContext, useState } from 'react'
import type { AllowedCapabilitiesJsObject } from '@/auth/authorizer/capabilities'
import type { EventAccess, EventFiltered } from '@/services/events/types'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'

const SEARCH_DEBOUNCE_MS = 300

function DetailedTable({
    event,
    access,
    type,
    search,
    attendanceTakerId,
    dotGiverId,
}: {
    event: EventFiltered,
    access: EventAccess,
    type: REGISTRATION_READER_TYPE,
    search: string,
    attendanceTakerId: number | null,
    dotGiverId: number | null,
}) {
    const onWaitingList = type === REGISTRATION_READER_TYPE.WAITING_LIST
    const severalVariants = event.variants.length > 1
    const severalQuotas = event.variants.some(variant => variant.quotas.length > 1)
    const columns = 7 + (severalVariants ? 1 : 0) + (severalQuotas ? 1 : 0) + (event.takesPayment ? 1 : 0)
        + (attendanceTakerId !== null ? 1 : 0) + (dotGiverId !== null ? 1 : 0)
    const quotasOfVariant = (variantId: number | undefined) =>
        event.variants.find(variant => variant.id === variantId)?.quotas ?? []
    const move = DeclaredForm.bind(MoveRegistrationSubmitter, { authorizerData: access })
    const setManuallyPaid = DeclaredForm.bind(SetManuallyPaidSubmitter, { authorizerData: access })
    const destroy = DeclaredForm.bind(DestroyRegistrationAsAdminSubmitter, { authorizerData: access })

    return <EventRegistrationDetailedPagingProvider
        key={search}
        authorizerData={access}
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
        <div className="block overflow-x-auto overflow-y-visible">
            <table className="
                ohma-table
                [&_a]:no-underline [&_a]:text-inherit
            ">
                <thead>
                    <tr>
                        <th>Flytt</th>
                        {severalVariants && <th>Variant</th>}
                        {severalQuotas && <th>Kvote</th>}
                        <th>Navn</th>
                        <th>E-post</th>
                        <th>Mobil</th>
                        <th>Allergier</th>
                        <th>Notat</th>
                        {event.takesPayment && <th>Betalt</th>}
                        {attendanceTakerId !== null && <th>Møtt</th>}
                        {dotGiverId !== null && <th>Prikk</th>}
                        <th>Slett</th>
                    </tr>
                </thead>
                <tbody>
                    <EndlessScroll
                        pagingContext={EventRegistrationDetailedPagingContext}
                        loadingInfoWrapper={loadingInfo => <tr><td colSpan={columns}>{loadingInfo}</td></tr>}
                        renderer={row => {
                            const name = row.user ? <SiteLink href={omegaLinks.user(row.user)}>
                                <UserDisplayName user={row.user} width={20} />
                            </SiteLink> : row.contact?.name
                            return <tr key={row.id}>
                                <td>
                                    <div className="flex gap-1">
                                        {/* The waiting list is a queue; a place is only given by a freed one or by hand. */}
                                        {onWaitingList && (['UP', 'DOWN'] as const).map(direction => <DeclaredForm.Form
                                            key={direction}
                                            submitter={DeclaredForm.bind(move, {
                                                params: { registrationId: row.id, direction },
                                            })}
                                            submitButton={false}
                                            refreshOnSuccess
                                            props={{ direction }}
                                        />)}
                                        {(onWaitingList || severalQuotas) && <MoveToQuotaForm
                                            registrationId={row.id}
                                            currentQuotaId={row.quota?.id ?? null}
                                            quotas={quotasOfVariant(row.quota?.variant.id ?? row.waitingListVariant?.id)}
                                            access={access}
                                        />}
                                    </div>
                                </td>
                                {severalVariants && <td>{row.quota?.variant.name ?? row.waitingListVariant?.name}</td>}
                                {severalQuotas && <td>{row.quota?.name}</td>}
                                <td>{name}</td>
                                <td>{row.user ? row.user.email : row.contact?.email}</td>
                                <td>{row.user ? row.user.mobile : row.contact?.mobile}</td>
                                <td>{row.user ? row.user.allergies : 'Ukjent'}</td>
                                <td>{row.note}</td>
                                {event.takesPayment && <td>
                                    {row.ledgerTransactions.length > 0 ? 'Ja' : <DeclaredForm.Form
                                        submitter={DeclaredForm.bind(setManuallyPaid, {
                                            params: { registrationId: row.id },
                                        })}
                                        defaultValues={{ manuallyPaid: !row.manuallyPaid }}
                                        submitButton={false}
                                        refreshOnSuccess
                                        props={{ paid: row.manuallyPaid }}
                                    />}
                                </td>}
                                {attendanceTakerId !== null && <td>
                                    <DeclaredForm.Form
                                        submitter={DeclaredForm.bind(SetAttendanceSubmitter, {
                                            params: { registrationId: row.id, registeredById: attendanceTakerId },
                                            authorizerData: { ...access, userId: attendanceTakerId },
                                        })}
                                        defaultValues={{ attended: !row.attendedAt }}
                                        submitText={row.attendedAt ? 'Fjern møtt' : 'Møtt'}
                                        submitColor={row.attendedAt ? 'error' : 'success'}
                                        refreshOnSuccess
                                    />
                                </td>}
                                {dotGiverId !== null && <td>
                                    {row.user && <GiveDotPopUp
                                        eventId={event.id}
                                        access={access}
                                        accuserId={dotGiverId}
                                        userId={row.user.id}
                                        popUpKey={`giveDot-${row.id}`}
                                    />}
                                </td>}
                                <td>
                                    <DeclaredForm.Form
                                        submitter={DeclaredForm.bind(destroy, { params: { registrationId: row.id } })}
                                        submitText="Slett"
                                        submitColor="error"
                                        confirmation={{
                                            confirm: true,
                                            text: 'Er du sikker på at du vil slette denne påmeldingen?'
                                        }}
                                    />
                                </td>
                            </tr>
                        }}
                    />
                </tbody>
            </table>
        </div>
    </EventRegistrationDetailedPagingProvider>
}

/** Says when a search found no one. It sits inside the paging provider to know. */
function NoMatches({ search }: { search: string }) {
    const paging = useContext(EventRegistrationPagingContext)
    if (!search || !paging?.state.allLoaded || paging.state.data.length > 0) return null
    return <p className="m-0 text-base-content/80">Ingen treff.</p>
}

function RegistrationCards({ eventId, access, type, variantId, search }: {
    eventId: number,
    access: EventAccess,
    type: REGISTRATION_READER_TYPE,
    variantId?: number,
    search: string,
}) {
    return <EventRegistrationPagingProvider
        key={search}
        authorizerData={access}
        serverRenderedData={[]}
        startPage={{
            page: 0,
            pageSize: 50
        }}
        details={{ eventId, type, variantId, search }}
    >
        <NoMatches search={search} />
        <div className="
            w-full grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2
            [&>:last-child]:col-span-full
        ">
            <EndlessScroll
                pagingContext={EventRegistrationPagingContext}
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
    </EventRegistrationPagingProvider>
}

/** With several variants, each gets its own list, so friends can see where someone is. */
function DefaultList({ event, access, type, search }: {
    event: EventFiltered,
    access: EventAccess,
    type: REGISTRATION_READER_TYPE,
    search: string,
}) {
    if (event.variants.length < 2) {
        return <RegistrationCards eventId={event.id} access={access} type={type} search={search} />
    }

    const countOf = (variant: EventFiltered['variants'][number]) => (
        type === REGISTRATION_READER_TYPE.WAITING_LIST ? variant.numOnWaitingList : variant.numOfRegistrations
    )
    return <div className="flex flex-col gap-3 w-full">
        {event.variants.filter(variant => countOf(variant) > 0).map(variant => <section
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
            />
        </section>)}
    </div>
}

export default function RegistrationsList({
    event,
    access,
    canReadDetailed,
    userId,
    allowed,
    notAttended,
}: {
    event: EventFiltered,
    access: EventAccess,
    canReadDetailed: boolean,
    /** The session's user, in whose name attendance is taken and dots are given. */
    userId: number | null,
    /** Lays out the columns "Møtt" and "Prikk" of the detailed list, whose forms decide their own. */
    allowed: AllowedCapabilitiesJsObject<'setAttendance' | 'giveDots'>,
    /** Who did not show up, once the event is over - null while it is not, or for those who may not give dots. */
    notAttended: EventRegistrationNotAttended[] | null,
}) {
    const attendanceTakerId = allowed.setAttendance.authorized ? userId : null
    const dotGiverId = allowed.giveDots.authorized ? userId : null
    const [detailedView, setDetailedView] = useState(false)
    const [search, setSearch] = useState('')
    const changeSearch = useDebounce(setSearch, SEARCH_DEBOUNCE_MS)

    return <>
        <h4>Påmeldte</h4>
        <TextInput
            label="Søk etter navn"
            name="registrationSearch"
            maxLength={searchMaxLength}
            onChange={changeEvent => changeSearch(changeEvent.target.value.trim())}
            className="max-w-none! mt-0!"
        />
        {userId !== null && notAttended && notAttended.length > 0 && <GiveDotsToAbsentees
            eventId={event.id}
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
            attendanceTakerId={attendanceTakerId}
            dotGiverId={dotGiverId}
        /> : <DefaultList
            event={event}
            access={access}
            type={REGISTRATION_READER_TYPE.REGISTRATIONS}
            search={search}
        />}

        {event.waitingList && <>
            <h4>Venteliste</h4>
            {detailedView ? <DetailedTable
                event={event}
                access={access}
                type={REGISTRATION_READER_TYPE.WAITING_LIST}
                search={search}
                attendanceTakerId={attendanceTakerId}
                dotGiverId={dotGiverId}
            /> : <DefaultList
                event={event}
                access={access}
                type={REGISTRATION_READER_TYPE.WAITING_LIST}
                search={search}
            />}
        </>}
    </>
}
