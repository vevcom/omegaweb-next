'use client'
import EventSlotPicker from './EventSlotPicker'
import RequestDeregistration from './RequestDeregistration'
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
import { displaySlot, slotClock } from '@/services/events/slots/display'
import { useEffect, useReducer, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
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
}: {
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
}) {
    if (!variant.takesRegistration) {
        throw new Error('Kan bare vise påmeldingsknapp for en variant som har påmelding')
    }

    // Dots push the start back for the user.
    const delayMs = dotPunishment?.type === 'timeout' ? dotPunishment.punishmentMinutes * 60 * 1000 : 0
    const registrationStart = new Date(variant.registrationStart.getTime() + delayMs)
    useRenderAt(registrationStart.getTime())

    const session = useSession()
    const { pickedSlot, pick, attempt, onSwitched } = usePickedSlot(slots)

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

    const { id: userId, username } = session.data.user
    const banned = dotPunishment?.type === 'ban'
    // The waiting list is left at any time. A place is given up within the registration period, and
    // one of a binding event, or past the deadline, is only taken back by those who administrate the
    // event. The note, though, closes with the deadline for everyone registered.
    const deadlinePassed = variant.registrationEnd < new Date()
    const notOpen = !deadlinePassed && registrationStart > new Date()
    const waitOutlastsRegistration = dotPunishment?.type === 'timeout' && registrationStart >= variant.registrationEnd
    const hasPlace = registration?.state === 'IN_QUOTA'
    const mayAskDeregistration = hasPlace && event.bindingRegistration && !registration.attendedAt
        && event.eventStart > new Date()
    const awaitsAnswer = registration?.deregistrationRequest?.state === 'OPEN'
    const mayUnregister = registration !== null && !(hasPlace && (event.bindingRegistration || deadlinePassed))
    const isOfferedToRegister = !registration && !banned
    const couldRegisterOnceOpen = !eligibility.seatRefusal && !deadlinePassed
        && (eligibility.placeAvailable || event.waitingList)
    // A free place on a slotted variant is taken in the slot picked, and one waits for any slot.
    const picksSlot = slots !== null && isOfferedToRegister && couldRegisterOnceOpen && !notOpen
        && eligibility.placeAvailable
    const mayRegister = couldRegisterOnceOpen && !notOpen && !(picksSlot && !pickedSlot)
    // Also before the registration opens, so that no one spends its first minutes on it.
    const asksPhoneNumber = eligibility.phoneNumberMissing && couldRegisterOnceOpen
    const heldSlot = slots?.find(slot => slot.id === registration?.slotId)
    const maySwitchSlot = heldSlot !== undefined && variant.registrationStart <= new Date() && !deadlinePassed
    const register = Submitter.bind(RegisterSubmitter, {
        params: {
            eventId: event.id,
            variantId: variant.id,
            userId,
            slotId: picksSlot ? pickedSlot?.id : undefined,
        },
        authorizerData: { ...access, userId, variantQuotaVisibilities },
    })
    const companySeesHolders = slots !== null && event.companyId !== null && eventKinds[event.kind].companySeesSchedule
    const registerAsAdmin = Submitter.bind(RegisterAsAdminSubmitter, { authorizerData: access })
    const slotPicker = (picking: boolean) => slots && <EventSlotPicker
        slots={slots}
        heldSlotId={heldSlot?.id ?? null}
        pickedSlotId={pickedSlot?.id ?? null}
        onPick={pick}
        picking={picking}
    />

    const mayNotRegister = <ShownButton label="Du kan ikke melde deg på dette arrangementet" />

    return <>
        {companySeesHolders && <p className="m-0 text-base-content/80">
            Bedriften ser navn, e-post, klassetrinn og studieprogram for dem som har en tidsluke, og hvilken de har.
        </p>}
        <Form.Allowed submitter={registerAsAdmin} fallback={slotPicker(picksSlot || maySwitchSlot)}>
            {slotPicker(!registration || maySwitchSlot)}
        </Form.Allowed>
        {heldSlot && <p className="m-0">Din tidsluke: <strong>{displaySlot(heldSlot)}</strong></p>}
        {registration && maySwitchSlot && pickedSlot && <Form.Form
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

        {registration && (mayUnregister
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
            : <ShownButton label="Påmeldt" />)}
        {!registration && banned && <ShownButton label="Utestengt på grunn av prikker" />}
        {isOfferedToRegister && asksPhoneNumber && <Form.Allowed submitter={register} fallback={mayNotRegister}>
            <Form.Form
                submitter={Submitter.bind(GivePhoneNumberSubmitter, {
                    params: { username },
                    authorizerData: { userField: { username } },
                })}
                submitText="Lagre mobilnummeret"
                buttonClassName={wideButtonClassName}
                refreshOnSuccess
            />
        </Form.Allowed>}
        {isOfferedToRegister && !asksPhoneNumber && <Form.Form
            submitter={register}
            props={attempt}
            submitText={eligibility.seatRefusal ?? (picksSlot && !pickedSlot ? 'Velg en tidsluke' : registerLabel({
                notOpen,
                closed: deadlinePassed,
                placeAvailable: eligibility.placeAvailable,
                waitingList: event.waitingList,
            }))}
            buttonClassName={wideButtonClassName}
            confirmation={mayRegister && event.bindingRegistration
                ? bindingConfirmation(eligibility.placeAvailable)
                : undefined}
            disabled={!mayRegister}
            fallback={mayNotRegister}
            refreshOnSuccess
        />}

        {isOfferedToRegister && !eligibility.seatRefusal && notOpen && <Form.Allowed submitter={register}>
            {waitOutlastsRegistration ? (
                <p>Du har prikker, og påmeldingen stenger før ventetiden din er over.</p>
            ) : <>
                <p>Påmeldingen åpner om <CountDown referenceDate={registrationStart} /></p>
                {dotPunishment?.type === 'timeout' && (
                    <p>
                        Du har prikker og må derfor vente {minutesInWords(dotPunishment.punishmentMinutes)}{' '}
                        etter ordinær påmeldingsstart med å melde deg på.
                    </p>
                )}
            </>}
        </Form.Allowed>}

        {hasPlace && event.bindingRegistration && (
            <p>
                Påmeldingen er bindende. {mayAskDeregistration || awaitsAnswer
                    ? 'Arrangørene må melde deg av om du ikke kan komme.'
                    : 'Ta kontakt med arrangørene om du ikke kan komme.'}
            </p>
        )}
        {registration?.state === 'IN_QUOTA' && <RequestDeregistration
            registration={registration}
            mayAsk={mayAskDeregistration}
            buttonClassName={wideButtonClassName}
        />}
        {hasPlace && !event.bindingRegistration && deadlinePassed && (
            <p>Påmeldingsfristen er over. Ta kontakt med arrangørene om du ikke kan komme.</p>
        )}

        {/* Administrators of the event register outside the registration period and past their own dots,
            and give up a place of a binding event or after the deadline, through buttons of their own,
            so that it is clear it is not an ordinary registration. */}
        {!registration && <Form.Form
            submitter={Submitter.bind(registerAsAdmin, { params: { eventId: event.id } })}
            props={attempt}
            defaultValues={{ userId, variantId: variant.id, slotId: pickedSlot?.id ?? null }}
            submitText="Meld meg på som administrator"
            submitColor="neutral"
            buttonClassName={wideButtonClassName}
            refreshOnSuccess
        />}
        {registration && !mayUnregister && <Form.Form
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

        {banned && (
            <p>Du har for mange prikker og kan derfor ikke melde deg på arrangementer.</p>
        )}

        {registration && !deadlinePassed && <Form.Form
            submitter={Submitter.bind(UpdateRegistrationNotesSubmitter, {
                params: { registrationId: registration.id },
                authorizerData: { ...access, registrantId: userId },
            })}
            defaultValues={{ note: registration.note || '' }}
            submitText="Oppdater notat"
        />}
    </>
}

/** A greyed button where there is nothing to submit, which says how the registration stands. */
function ShownButton({ label }: { label: string }) {
    return <SubmitButton success={false} color="primary" className={wideButtonClassName} disabled>{label}</SubmitButton>
}

function registerLabel({ notOpen, closed, placeAvailable, waitingList }: {
    notOpen: boolean,
    closed: boolean,
    placeAvailable: boolean,
    waitingList: boolean,
}) {
    if (notOpen) return 'Meld meg på'
    if (closed) return 'Påmeldingen er over'
    if (!placeAvailable) return waitingList ? 'Meld meg på ventelisten' : 'Fullt'
    return 'Meld meg på'
}

/** What is asked of one who registers for a binding event: a place binds them, the waiting list does not. */
function bindingConfirmation(placeAvailable: boolean) {
    return placeAvailable
        ? 'Påmeldingen er bindende. Er du sikker på at du vil melde deg på?'
        : 'Påmeldingen er bindende fra du får plass. Er du sikker på at du vil melde deg på ventelisten?'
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
