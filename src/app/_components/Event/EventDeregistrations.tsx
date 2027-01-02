'use client'
import AdminSection from './AdminSection'
import { ApproveDeregistrationSubmitter, DenyDeregistrationSubmitter } from './DeregistrationSubmitters'
import DateDisplay from '@/components/Date/Date'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { displaySlot } from '@/services/events/slots/display'
import { displayDots } from '@/services/dots/display'
import type { OpenDeregistration } from '@/services/events/deregistration/types'
import type { EventAccess } from '@/services/events/types'

/** Those who ask to be let off their registration, each approved or denied. */
export default function EventDeregistrations({ requests, decidedById, access }: {
    requests: OpenDeregistration[],
    /** The session's user, in whose name a request is answered. */
    decidedById: number,
    access: EventAccess,
}) {
    return <div className="flex flex-col gap-4 min-w-0">
        <h2 className="m-0">Avmelding</h2>
        <p className="m-0">
            De som ber om å bli meldt av, har plassen sin til dere har svart. Godtar dere, går plassen til den første på
            ventelisten. De får svaret på e-post. Dere ser den her, og kan endre teksten eller la være å sende den.
        </p>
        {requests.length === 0 && <p className="m-0 text-base-content/80">Ingen ber om å bli meldt av.</p>}
        {requests.map(request => {
            const answering = {
                params: { requestId: request.id, decidedById },
                authorizerData: { ...access, userId: decidedById },
            }
            return <AdminSection key={request.id} title={request.name}>
                <p className="text-base-content/80">
                    Ba om det <DateDisplay date={request.requestedAt} includeSeconds={false} />
                    {request.variantName && ` · ${request.variantName}`}
                    {request.slot && ` · ${displaySlot(request.slot)}`}
                </p>
                <p className="wrap-anywhere">{request.reason ?? 'Ingen grunn oppgitt.'}</p>
                {request.takesPayment && <p>{paymentText(request)}</p>}
                <p>{suggestionText(request.suggestedDots)}</p>
                <div className="
                    grid gap-4 min-w-0
                    md:grid-cols-2
                ">
                    <Form.Form
                        submitter={Submitter.bind(ApproveDeregistrationSubmitter, answering)}
                        props={{ registration: request }}
                        defaultValues={{ dots: request.suggestedDots ?? 0 }}
                        submitText="Godta"
                        submitColor="success"
                        confirmation={{ confirm: true, text: `Er du sikker på at du vil melde av ${request.name}?` }}
                        refreshOnSuccess
                    />
                    <Form.Form
                        submitter={Submitter.bind(DenyDeregistrationSubmitter, answering)}
                        props={{ registration: request }}
                        submitText="Avslå"
                        submitColor="error"
                        refreshOnSuccess
                    />
                </div>
            </AdminSection>
        })}
    </div>
}

function paymentText({ paid, manuallyPaid }: Pick<OpenDeregistration, 'paid' | 'manuallyPaid'>) {
    if (paid) return 'Har betalt på nettsiden, og får pengene tilbake på kontoen sin der når dere godtar.'
    if (manuallyPaid) return 'Er markert som betalt. De pengene må dere betale tilbake selv.'
    return 'Har ikke betalt.'
}

function suggestionText(suggestedDots: number | null) {
    if (suggestedDots === null) return 'Det er ikke lagret hva brukeren fikk vite om prikker, så det er ikke noe forslag.'
    return `Fikk vite at avmeldingen trolig gir ${displayDots(suggestedDots)}.`
}
