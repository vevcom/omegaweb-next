'use client'
import { GiveEventDotSubmitter } from './EventDotSubmitters'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess } from '@/services/events/types'

type PropTypes = {
    eventId: number,
    access: EventAccess,
    /** The one giving the dot - the session's own user, as a dot is given in the name of its giver. */
    accuserId: number,
    userId: number,
    registrantName: string,
    /** Unique among the pop-ups of the page, as there is one of these per registration. */
    popUpKey: string,
}

/**
 * A button opening the form for giving one registered user a dot for the event. The name of the
 * event is appended to the reason by the operation.
 */
export default function GiveDotPopUp({ eventId, access, accuserId, userId, registrantName, popUpKey }: PropTypes) {
    const giveDot = Submitter.bind(GiveEventDotSubmitter, { authorizerData: { ...access, userId: accuserId } })

    return (
        <Form.Allowed submitter={giveDot}>
            <PopUp
                popUpKey={popUpKey}
                showButtonContent={<>Gi prikk<span className="sr-only"> til {registrantName}</span></>}
                showButtonClass={buttonClassName({ className: 'relative whitespace-nowrap' })}
            >
                <Form.Form
                    submitter={Submitter.bind(giveDot, { params: { eventId, accuserId, userId } })}
                    defaultValues={{ value: 1 }}
                    title={`Gi prikk til ${registrantName}`}
                    submitText="Gi prikk"
                    closePopUpOnSuccess={popUpKey}
                    refreshOnSuccess
                />
            </PopUp>
        </Form.Allowed>
    )
}
