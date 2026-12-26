'use client'
import { RequestDeregistrationSubmitter } from './DeregistrationSubmitters'
import DateDisplay from '@/components/Date/Date'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventRegistrationOfUser } from '@/services/events/registration/types'

/** How a user's request to be let off a registration stands, and the form to ask with while they may. */
export default function RequestDeregistration({ registration, mayAsk, buttonClassName }: {
    registration: Pick<EventRegistrationOfUser, 'id' | 'userId' | 'deregistrationRequest'>,
    mayAsk: boolean,
    buttonClassName: string,
}) {
    const request = registration.deregistrationRequest
    if (request?.state === 'OPEN') {
        return <p>
            Du ba om å bli meldt av <DateDisplay date={request.requestedAt} includeSeconds={false} />. Du
            har plassen din til arrangørene har svart.
        </p>
    }
    return <>
        {request?.state === 'DENIED' && (
            <p>Arrangørene har avslått at du meldes av. Du har fortsatt plassen din.</p>
        )}
        {mayAsk && <Form.Form
            submitter={Submitter.bind(RequestDeregistrationSubmitter, {
                params: { registrationId: registration.id },
                authorizerData: { registrantId: registration.userId },
            })}
            defaultValues={{ reason: '' }}
            submitText="Be om å bli meldt av"
            submitColor="neutral"
            buttonClassName={buttonClassName}
            refreshOnSuccess
        />}
    </>
}
