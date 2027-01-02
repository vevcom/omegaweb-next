'use client'
import EventSlotPicker from './EventSlotPicker'
import RequestDeregistration from './RequestDeregistration'
import { registerLabel, wayInFor } from './wayIn'
import {
    GivePhoneNumberSubmitter,
    RegisterAsAdminSubmitter,
    RegisterSubmitter,
    SwitchSlotSubmitter,
    UnregisterAsAdminSubmitter,
    UnregisterSubmitter,
    UpdateRegistrationNotesSubmitter,
} from './RegistrationSubmitters'
import CountDown from '@/components/CountDown/CountDown'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SubmitButton from '@/components/UI/SubmitButton'
import useSiteRouter from '@/hooks/useSiteRouter'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import { eventRoutesFrom } from '@/pageKits/events/routesOfEvent'
import SiteLink from '@/components/SiteLink/SiteLink'
import { minutesInWords } from '@/lib/dates/minutesInWords'
import { eventKinds } from '@/services/events/kinds'
import { eventRegistrationActs } from '@/services/events/registration/acts'
import { eventRegistrationLib } from '@/services/events/registration/lib'
import { displaySlot, slotClock } from '@/services/events/slots/display'
import { useEffect, useReducer, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import type { RegistersInto, WayIn } from './wayIn'
import type { EventAccess, EventDetailed, EventVariantSummary } from '@/services/events/types'
import type { DotPunishment, EventRegistrationOfUser } from '@/services/events/registration/types'
import type { SlotOfVariant } from '@/services/events/slots/types'
import type { EventPages } from '@/pageKits/events/config'
import type { VisibilityMatrix } from '@/services/visibility/types'

/**
 * Whether a quota of the variant that the viewer passes has a place left. A refusal is why they may
 * not register for want of a seat on the linked event the event requires.
 */
export type RegistrationEligibility = {
    seatRefusal: string | null,
    placeAvailable: boolean,
    /** Whether the event requires a phone number and the viewer has none. */
    phoneNumberMissing: boolean,
}

/** The buttons of the registration, and those that only say how it stands, fill the card they stand in. */
const wideButtonClassName = 'w-full! m-0!'

type OwnRegistration = Pick<
    EventRegistrationOfUser,
    'id' | 'state' | 'note' | 'userId' | 'slotId' | 'attendedAt' | 'deregistrationRequest' | 'deregistrationDots'
>

type Props = {
    /** The event pages the registration sits in, whose site's login a visitor is sent to. */
    pages: EventPages,
    event: Pick<
        EventDetailed,
        'id' | 'kind' | 'name' | 'waitingList' | 'bindingRegistration' | 'companyId' | 'eventStart'
    >,
    variant: Pick<EventVariantSummary, 'id' | 'registrationStart' | 'registrationEnd' | 'takesRegistration'>,
    registration: OwnRegistration | null,
    /** The slots of a slotted variant, which a registration with a place holds one of. Null for a list. */
    slots: SlotOfVariant[] | null,
    dotPunishment: DotPunishment | null,
    eligibility: RegistrationEligibility,
    access: EventAccess,
    /** The visibilities of the variant's quotas, one of which registering yourself takes. */
    variantQuotaVisibilities: VisibilityMatrix[],
}

export default function RegistrationUI({
    pages,
    event,
    variant,
    registration,
    slots,
    dotPunishment,
    eligibility,
    access,
    variantQuotaVisibilities,
}: Props) {
    if (!variant.takesRegistration) {
        throw new Error('Kan bare vise påmeldingsknapp for en variant som har påmelding')
    }

    const now = new Date()
    const minutesHeldBack = eventRegistrationLib.minutesHeldBackBy(dotPunishment)
    useRenderAt(eventRegistrationLib.periodFor(variant, { now, minutesHeldBack }).opensAt.getTime())

    const session = useSession()
    const slotPick = usePickedSlot(slots)

    // Only a user registers for an event. A company user is signed in already, so only a visitor is offered the login.
    if (session.data?.companyUser) {
        return <p className="m-0 text-base-content/80">Du kan ikke melde deg på som bedrift.</p>
    }
    if (!session.data?.user) {
        const loginHref = signInHref(pages.config.authPages, {
            callbackUrl: eventRoutesFrom(pages, event).event(event).href,
        })
        return <SiteLink href={loginHref}>Logg inn for å melde deg på</SiteLink>
    }

    const wayIn = registration
        ? null
        : wayInFor({ event, variant, slotted: slots !== null, dotPunishment, eligibility }, now)
    const heldSlot = slots?.find(slot => slot.id === registration?.slotId)
    const maySwitchSlot = heldSlot !== undefined
        && eventRegistrationActs.switchSlot.refusalOf({ variant }, now) === null
    const companySeesHolders = slots !== null && event.companyId !== null && eventKinds[event.kind].companySeesSchedule
    const slotPicker = (picking: boolean) => slots && <EventSlotPicker
        slots={slots}
        heldSlotId={heldSlot?.id ?? null}
        pickedSlotId={slotPick.pickedSlot?.id ?? null}
        onPick={slotPick.pick}
        picking={picking}
    />

    return <>
        {companySeesHolders && <p className="m-0 text-base-content/80">
            Bedriften ser navn, e-post, klassetrinn og studieprogram for dem som har en tidsluke, og hvilken de har.
        </p>}
        <Form.Allowed
            submitter={Submitter.bind(RegisterAsAdminSubmitter, { authorizerData: access })}
            fallback={slotPicker(maySwitchSlot || (wayIn !== null && takesSlot(wayIn)))}
        >
            {slotPicker(!registration || maySwitchSlot)}
        </Form.Allowed>
        {wayIn && <NotRegistered
            wayIn={wayIn}
            event={event}
            variant={variant}
            access={access}
            variantQuotaVisibilities={variantQuotaVisibilities}
            user={session.data.user}
            slotPick={slotPick}
        />}
        {registration && <Registered
            registration={registration}
            event={event}
            variant={variant}
            access={access}
            userId={session.data.user.id}
            banned={dotPunishment?.type === 'ban'}
            heldSlot={heldSlot}
            maySwitchSlot={maySwitchSlot}
            slotPick={slotPick}
            now={now}
        />}
    </>
}

type SlotPick = ReturnType<typeof usePickedSlot>

function NotRegistered({ wayIn, event, variant, access, variantQuotaVisibilities, user, slotPick }: {
    wayIn: WayIn,
    user: { id: number, username: string },
    slotPick: SlotPick,
} & Pick<Props, 'event' | 'variant' | 'access' | 'variantQuotaVisibilities'>) {
    const { pickedSlot, attempt } = slotPick
    const lacksSlot = takesSlot(wayIn) && !pickedSlot
    const asksPhoneNumber = (wayIn.state === 'OPEN' || wayIn.state === 'NOT_OPEN') && wayIn.asksPhoneNumber
    const register = Submitter.bind(RegisterSubmitter, {
        params: {
            eventId: event.id,
            variantId: variant.id,
            userId: user.id,
            slotId: takesSlot(wayIn) ? pickedSlot?.id : undefined,
        },
        authorizerData: { ...access, userId: user.id, variantQuotaVisibilities },
    })
    const mayNotRegister = <ShownButton label="Du kan ikke melde deg på dette arrangementet" />

    return <>
        {wayIn.state === 'BANNED' && <ShownButton label="Utestengt på grunn av prikker" />}
        {asksPhoneNumber && <Form.Allowed submitter={register} fallback={mayNotRegister}>
            <Form.Form
                submitter={Submitter.bind(GivePhoneNumberSubmitter, {
                    params: { username: user.username },
                    authorizerData: { userField: { username: user.username } },
                })}
                submitText="Lagre mobilnummeret"
                buttonClassName={wideButtonClassName}
                refreshOnSuccess
            />
        </Form.Allowed>}
        {wayIn.state !== 'BANNED' && !asksPhoneNumber && <Form.Form
            submitter={register}
            props={attempt}
            submitText={lacksSlot ? 'Velg en tidsluke' : registerLabel(wayIn)}
            buttonClassName={wideButtonClassName}
            confirmation={wayIn.state === 'OPEN' && !lacksSlot && event.bindingRegistration
                ? bindingConfirmation(wayIn.into)
                : undefined}
            disabled={wayIn.state !== 'OPEN' || lacksSlot}
            fallback={mayNotRegister}
            refreshOnSuccess
        />}

        {wayIn.state === 'NOT_OPEN' && <Form.Allowed submitter={register}>
            {wayIn.closesBeforeThen ? (
                <p>Du har prikker, og påmeldingen stenger før ventetiden din er over.</p>
            ) : <>
                <p>Påmeldingen åpner om <CountDown referenceDate={wayIn.opensAt} /></p>
                {wayIn.minutesHeldBack > 0 && (
                    <p>
                        Du har prikker og må derfor vente {minutesInWords(wayIn.minutesHeldBack)}{' '}
                        etter ordinær påmeldingsstart med å melde deg på.
                    </p>
                )}
            </>}
        </Form.Allowed>}

        {/* A button of its own, so that it is clear it is not an ordinary registration. */}
        <Form.Form
            submitter={Submitter.bind(RegisterAsAdminSubmitter, { params: { eventId: event.id }, authorizerData: access })}
            props={attempt}
            defaultValues={{ userId: user.id, variantId: variant.id, slotId: pickedSlot?.id ?? null }}
            submitText="Meld meg på som administrator"
            submitColor="neutral"
            buttonClassName={wideButtonClassName}
            refreshOnSuccess
        />
        {wayIn.state === 'BANNED' && <BannedNotice />}
    </>
}

function Registered({
    registration,
    event,
    variant,
    access,
    userId,
    banned,
    heldSlot,
    maySwitchSlot,
    slotPick,
    now,
}: {
    registration: OwnRegistration,
    userId: number,
    banned: boolean,
    heldSlot: SlotOfVariant | undefined,
    maySwitchSlot: boolean,
    slotPick: SlotPick,
    now: Date,
} & Pick<Props, 'event' | 'variant' | 'access'>) {
    const { pickedSlot, attempt, onSwitched } = slotPick
    const leaveRefusal = eventRegistrationActs.leave.refusalOf({ registration, event, variant }, now)
    const mayAskDeregistration = eventRegistrationActs.askToBeDeregistered
        .refusalOf({ registration, event }, now) === null
    const awaitsAnswer = registration.deregistrationRequest?.state === 'OPEN'
    const mayEditNote = eventRegistrationActs.editNote.refusalOf({ variant }, now) === null

    return <>
        {heldSlot && <p className="m-0">Din tidsluke: <strong>{displaySlot(heldSlot)}</strong></p>}
        {maySwitchSlot && pickedSlot && <Form.Form
            submitter={Submitter.bind(SwitchSlotSubmitter, {
                params: { registrationId: registration.id },
                authorizerData: { registrantId: registration.userId },
            })}
            props={{ onAttempt: attempt.onAttempt, onSwitched }}
            defaultValues={{ slotId: pickedSlot.id }}
            submitText={`Bytt til ${slotClock(pickedSlot)}`}
            submitColor="neutral"
            buttonClassName={wideButtonClassName}
            refreshOnSuccess
        />}

        {leaveRefusal === null
            ? <Form.Form
                submitter={Submitter.bind(UnregisterSubmitter, {
                    params: { registrationId: registration.id },
                    authorizerData: { registrantId: registration.userId },
                })}
                submitText={registration.state === 'WAITING_LIST' ? 'Meld meg av ventelisten' : 'Meld meg av'}
                submitColor="error"
                buttonClassName={wideButtonClassName}
                confirmation="Er du sikker på at du vil melde deg av?"
                refreshOnSuccess
            />
            : <ShownButton label="Påmeldt" />}

        {leaveRefusal === 'PLACE_IS_BINDING' && (
            <p>
                Påmeldingen er bindende. {mayAskDeregistration || awaitsAnswer
                    ? 'Arrangørene må melde deg av om du ikke kan komme.'
                    : 'Ta kontakt med arrangørene om du ikke kan komme.'}
            </p>
        )}
        {registration.state === 'IN_QUOTA' && <RequestDeregistration
            registration={registration}
            mayAsk={mayAskDeregistration}
            buttonClassName={wideButtonClassName}
        />}
        {leaveRefusal === 'PLACE_IS_KEPT_ONCE_CLOSED' && (
            <p>Påmeldingsfristen er over. Ta kontakt med arrangørene om du ikke kan komme.</p>
        )}

        {/* A button of its own, so that it is clear it is not the ordinary way to leave. */}
        {leaveRefusal !== null && <Form.Form
            submitter={Submitter.bind(UnregisterAsAdminSubmitter, {
                params: { registrationId: registration.id },
                authorizerData: access,
            })}
            submitText="Meld meg av som administrator"
            submitColor="neutral"
            buttonClassName={wideButtonClassName}
            confirmation="Er du sikker på at du vil melde deg av?"
            refreshOnSuccess
        />}
        {banned && <BannedNotice />}

        {mayEditNote && <Form.Form
            submitter={Submitter.bind(UpdateRegistrationNotesSubmitter, {
                params: { registrationId: registration.id },
                authorizerData: { ...access, registrantId: userId },
            })}
            defaultValues={{ note: registration.note || '' }}
            submitText="Oppdater notat"
        />}
    </>
}

function BannedNotice() {
    return <p>Du har for mange prikker og kan derfor ikke melde deg på arrangementer.</p>
}

function takesSlot(wayIn: WayIn) {
    return wayIn.state === 'OPEN' && wayIn.into === 'SLOT'
}

/** A greyed button where there is nothing to submit, which says how the registration stands. */
function ShownButton({ label }: { label: string }) {
    return <SubmitButton success={false} color="primary" className={wideButtonClassName} disabled>{label}</SubmitButton>
}

/** What is asked of one who registers for a binding event: a place binds them, the waiting list does not. */
function bindingConfirmation(into: RegistersInto) {
    return into === 'WAITING_LIST'
        ? 'Påmeldingen er bindende fra du får plass. Er du sikker på at du vil melde deg på ventelisten?'
        : 'Påmeldingen er bindende. Er du sikker på at du vil melde deg på?'
}

/**
 * The slot picked to register in or switch to, no longer picked once it is taken, registered in or switched to.
 * The first pick after either was sent reads the page again, since one refused may have lost its slot to someone.
 */
function usePickedSlot(slots: SlotOfVariant[] | null) {
    const { refresh } = useSiteRouter()
    const [pickedSlotId, setPickedSlotId] = useState<number | null>(null)
    const attempted = useRef(false)
    return {
        pickedSlot: slots?.find(slot => slot.id === pickedSlotId && slot.free),
        pick: (slotId: number) => {
            setPickedSlotId(slotId)
            if (attempted.current) refresh()
            attempted.current = false
        },
        attempt: {
            onAttempt: () => {
                attempted.current = true
            },
            onRegistered: () => {
                attempted.current = false
                setPickedSlotId(null)
            },
        },
        // One picked while the switch was under way stays picked.
        onSwitched: (slotId: number) => {
            attempted.current = false
            setPickedSlotId(picked => (picked === slotId ? null : picked))
        },
    }
}

/** Renders the component anew at `time`, as when the registration opens. */
function useRenderAt(time: number) {
    const [, renderAnew] = useReducer((count: number) => count + 1, 0)
    useEffect(() => {
        const untilThen = time - Date.now()
        if (untilThen <= 0) return undefined
        const timeout = setTimeout(renderAnew, untilThen)
        return () => clearTimeout(timeout)
    }, [time])
}
