import { SetManuallyPaidSubmitter } from './RegistrationListSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess } from '@/services/events/types'

/** Marks a registration as paid, by hand, or takes that back. */
export default function ManuallyPaidToggle({ registrationId, manuallyPaid, registrantName, access }: {
    registrationId: number,
    manuallyPaid: boolean,
    registrantName: string,
    access: EventAccess,
}) {
    return <Form.Form
        submitter={Submitter.bind(SetManuallyPaidSubmitter, {
            params: { registrationId },
            authorizerData: access,
        })}
        defaultValues={{ manuallyPaid: !manuallyPaid }}
        submitText={<>
            {manuallyPaid ? 'Fjern betalt' : 'Marker betalt'}<span className="sr-only"> for {registrantName}</span>
        </>}
        submitColor={manuallyPaid ? 'error' : 'success'}
        buttonClassName="relative w-auto!"
        refreshOnSuccess
        confirmation={manuallyPaid ? {
            confirm: true,
            text: `Er du sikker på at påmeldingen til ${registrantName} ikke lenger skal være markert som betalt? `
                + 'Den regnes da som ubetalt.',
        } : undefined}
    />
}
