'use client'
import { GiveEventDotSubmitter } from './EventDotSubmitters'
import { eventDotRules } from '@/services/events/dotRules'
import { registrantDotReasons } from '@/services/events/registration/constants'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess } from '@/services/events/types'
import type { EventKind } from '@/prisma-generated-pn-types'

type PropTypes = {
    eventId: number,
    eventKind: EventKind,
    access: EventAccess,
    /** The one giving the dot - the session's own user, as a dot is given in the name of its giver. */
    accuserId: number,
    userId: number,
    registrantName: string,
    /** Whether they may be given a dot for not showing up. */
    absent: boolean,
    /** Unique among the pop-ups of the page, as there is one of these per registration. */
    popUpKey: string,
}

/**
 * A button opening the form for giving one registered user a dot for the event, with as many dots
 * as its kind suggests for the reason picked. The name of the event is appended to the reason by the operation.
 */
export default function GiveDotPopUp({
    eventId, eventKind, access, accuserId, userId, registrantName, absent, popUpKey,
}: PropTypes) {
    const reasons = registrantDotReasons.filter(reason => absent || reason !== 'NO_SHOW')
    const [first] = reasons
    const giveDot = Submitter.bind(GiveEventDotSubmitter, { authorizerData: { ...access, userId: accuserId } })

    return (
        <Form.Allowed submitter={giveDot}>
            <PopUp
                popUpKey={popUpKey}
                showButtonContent={<>Gi prikk<span className="sr-only"> til {registrantName}</span></>}
                showButtonClass={buttonClassName({ className: 'relative whitespace-nowrap' })}
            >
                <div className="min-w-[min(20rem,85vw)]">
                    <Form.Form
                        submitter={Submitter.bind(giveDot, { params: { eventId, accuserId, userId } })}
                        props={{ eventKind, reasons }}
                        defaultValues={{ eventReason: first, value: eventDotRules.suggested[eventKind][first] }}
                        title={`Gi prikk til ${registrantName}`}
                        submitText="Gi prikk"
                        closePopUpOnSuccess={popUpKey}
                        refreshOnSuccess
                    />
                </div>
            </PopUp>
        </Form.Allowed>
    )
}
