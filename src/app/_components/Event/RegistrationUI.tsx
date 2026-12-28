'use client'
import {
    RegisterAsAdminSubmitter,
    RegisterSubmitter,
    UnregisterAsAdminSubmitter,
    UnregisterSubmitter,
    UpdateRegistrationNotesSubmitter,
} from './RegistrationSubmitters'
import CountDown from '@/components/CountDown/CountDown'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SubmitButton from '@/components/UI/SubmitButton'
import { authLinks } from '@/pageKits/auth/links'
import { eventLinks } from '@/pageKits/events/links'
import SiteLink from '@/components/SiteLink/SiteLink'
import { useEffect, useReducer } from 'react'
import { useSession } from 'next-auth/react'
import type { EventAccess, EventExpanded, EventVariantSummary } from '@/services/events/types'
import type { DotPunishment } from '@/services/events/registration/types'
import type { EventRegistration } from '@/prisma-generated-pn-types'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { VisibilityMatrix } from '@/services/visibility/types'

/** Whether a quota of the variant that the viewer passes has a place left. */
export type RegistrationEligibility = {
    placeAvailable: boolean,
}

/** The buttons of the registration, and those that only say how it stands, fill the card they stand in. */
const wideButtonClassName = 'w-full! m-0!'

type OwnRegistration = Pick<EventRegistration, 'id' | 'state' | 'note' | 'userId'>

export default function RegistrationUI({
    config,
    event,
    variant,
    registration,
    dotPunishment,
    eligibility,
    access,
    variantQuotaVisibilities,
}: {
    /** The event pages the registration sits in, whose site's login a visitor is sent to. */
    config: EventPagesConfig,
    event: Pick<EventExpanded, 'id' | 'kind' | 'name' | 'waitingList' | 'bindingRegistration'>,
    variant: Pick<EventVariantSummary,
        'id' | 'registrationType' | 'registrationStart' | 'registrationEnd' | 'takesRegistration'
    >,
    registration: OwnRegistration | null,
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

    if (variant.registrationType === 'SLOTTED') {
        return <p className="m-0 text-base-content/80">Påmelding til tidsluker er ikke mulig ennå.</p>
    }
    // Only a user registers for an event. A company user is signed in already, so only a visitor is offered the login.
    if (session.data?.companyUser) {
        return <p className="m-0 text-base-content/80">Du kan ikke melde deg på som bedrift.</p>
    }
    if (!session.data?.user) {
        const loginHref = authLinks(config.authPages).login({ callbackUrl: eventLinks(config).event(event) })
        return <SiteLink href={loginHref}>Logg inn for å melde deg på</SiteLink>
    }

    const userId = session.data.user.id
    const banned = dotPunishment?.type === 'ban'
    const notOpen = registrationStart > new Date()
    // A place is given up within the registration period; the waiting list is left at any time. A
    // binding registration, or one past the deadline, is only taken back by those who administrate
    // the event. The note, though, closes with the deadline for everyone registered.
    const deadlinePassed = variant.registrationEnd < new Date()
    const registrationClosed = registration?.state === 'IN_QUOTA' && deadlinePassed
    const mayUnregister = registration !== null && !event.bindingRegistration && !registrationClosed
    const mayRegister = !notOpen && !deadlinePassed && (eligibility.placeAvailable || event.waitingList)
    const register = Submitter.bind(RegisterSubmitter, {
        params: { eventId: event.id, variantId: variant.id, userId },
        authorizerData: { ...access, userId, variantQuotaVisibilities },
    })

    return <>
        {registration && (mayUnregister
            ? <Form.Form
                submitter={Submitter.bind(UnregisterSubmitter, {
                    params: { registrationId: registration.id },
                    authorizerData: { registrantId: registration.userId },
                })}
                submitText={registration.state === 'WAITING_LIST' ? 'Meld meg av ventelisten' : 'Meld meg av'}
                submitColor="error"
                buttonClassName={wideButtonClassName}
                confirmation={{ confirm: true, text: 'Er du sikker på at du vil melde deg av?' }}
                refreshOnSuccess
            />
            : <ShownButton label={registration.state === 'WAITING_LIST' ? 'På ventelisten' : 'Påmeldt'} />)}
        {!registration && banned && <ShownButton label="Utestengt på grunn av prikker" />}
        {!registration && !banned && <Form.Form
            submitter={register}
            submitText={registerLabel({
                notOpen,
                closed: deadlinePassed,
                placeAvailable: eligibility.placeAvailable,
                waitingList: event.waitingList,
            })}
            buttonClassName={wideButtonClassName}
            confirmation={mayRegister && event.bindingRegistration
                ? { confirm: true, text: 'Påmeldingen er bindende. Er du sikker på at du vil melde deg på?' }
                : undefined}
            disabled={!mayRegister}
            fallback={<ShownButton label="Du kan ikke melde deg på dette arrangementet" />}
            refreshOnSuccess
        />}

        {!registration && !banned && notOpen && <Form.Allowed submitter={register}>
            <p>Påmeldingen åpner om <CountDown referenceDate={registrationStart} /></p>
        </Form.Allowed>}

        {registration && event.bindingRegistration && (
            <p>Påmeldingen er bindende. Ta kontakt med arrangørene om du ikke kan komme.</p>
        )}
        {registration && !event.bindingRegistration && registrationClosed && (
            <p>Påmeldingsfristen er over. Ta kontakt med arrangørene om du ikke kan komme.</p>
        )}

        {/* Administrators of the event register outside the registration period and past their own dots,
            and unregister from a binding registration or after the deadline, through buttons of their
            own, so that it is clear it is not an ordinary registration. */}
        {!registration && <Form.Form
            submitter={Submitter.bind(RegisterAsAdminSubmitter, { params: { eventId: event.id }, authorizerData: access })}
            defaultValues={{ userId, variantId: variant.id }}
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
            confirmation={{ confirm: true, text: 'Er du sikker på at du vil melde deg av?' }}
            refreshOnSuccess
        />}

        {banned && (
            <p>Du har for mange prikker og kan derfor ikke melde deg på arrangementer.</p>
        )}

        {dotPunishment?.type === 'timeout' && (
            <p>
                Du har prikker og må derfor vente {dotPunishment.punishmentMinutes} minutter
                etter ordinær påmeldingsstart med å melde deg på.
            </p>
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
