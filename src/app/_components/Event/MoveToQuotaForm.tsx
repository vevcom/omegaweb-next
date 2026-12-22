import { MoveToQuotaSubmitter } from './RegistrationListSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess } from '@/services/events/types'

type PropTypes = {
    registrationId: number,
    currentQuotaId: number | null,
    /** The quotas of the registration's variant. */
    quotas: { id: number, name: string }[],
    access: EventAccess,
}

export default function MoveToQuotaForm({ registrationId, currentQuotaId, quotas, access }: PropTypes) {
    const choices = quotas.filter(quota => quota.id !== currentQuotaId)
    if (choices.length === 0) return null

    return <Form.Form
        submitter={Submitter.bind(MoveToQuotaSubmitter, { params: { registrationId }, authorizerData: access })}
        className="flex items-end gap-1"
        submitButton={false}
        refreshOnSuccess
        props={{ choices }}
    />
}
