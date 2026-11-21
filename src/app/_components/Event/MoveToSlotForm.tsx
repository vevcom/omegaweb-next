import { MoveToSlotSubmitter } from './RegistrationListSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { SlotOnBoard } from '@/services/events/slots/types'
import type { EventAccess } from '@/services/events/types'

type PropTypes = {
    registrationId: number,
    /** The slots of the registration's variant. */
    slots: SlotOnBoard[],
    registrantName: string,
    access: EventAccess,
}

/** Moves a registration to another free slot of its variant, as an administrator. */
export default function MoveToSlotForm({ registrationId, slots, registrantName, access }: PropTypes) {
    const free = slots.filter(slot => slot.holder === null)
    if (free.length === 0) return null

    return <Form.Form
        submitter={Submitter.bind(MoveToSlotSubmitter, { params: { registrationId }, authorizerData: access })}
        className="flex flex-wrap items-end gap-1"
        submitButton={false}
        refreshOnSuccess
        props={{ free, registrantName }}
    />
}
