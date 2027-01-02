'use client'
import { GiveDotsToAbsenteesSubmitter } from './EventDotSubmitters'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { dotEventReasons } from '@/services/dots/constants'
import { eventDotRules } from '@/services/events/dotRules'
import type { EventAccess } from '@/services/events/types'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'
import type { EventKind } from '@/prisma-generated-pn-types'

const popUpKey = 'giveDotsToAbsentees'

type PropTypes = {
    eventId: number,
    eventKind: EventKind,
    access: EventAccess,
    /** The one giving the dots - the session's own user, as a dot is given in the name of its giver. */
    accuserId: number,
    notAttended: EventRegistrationNotAttended[],
}

/**
 * A button opening the list of everyone who did not show up to the event and has no dot for it, for
 * giving them all one at once. The list is shown before anything is given, and anyone may be taken off it first - a
 * single click never gives a dot to a dozen people.
 */
export default function GiveDotsToAbsentees({ eventId, eventKind, access, accuserId, notAttended }: PropTypes) {
    const giveDots = Submitter.bind(GiveDotsToAbsenteesSubmitter, { authorizerData: { ...access, userId: accuserId } })

    return (
        <Form.Allowed submitter={giveDots}>
            <PopUp
                popUpKey={popUpKey}
                showButtonContent="Gi prikker til de som ikke møtte opp"
                showButtonClass={buttonClassName()}
            >
                <div className="min-w-[min(28rem,85vw)]">
                    <Form.Form
                        submitter={Submitter.bind(giveDots, { params: { eventId, accuserId } })}
                        props={{ absentees: notAttended }}
                        defaultValues={{
                            value: eventDotRules.suggested[eventKind].NO_SHOW,
                            reason: dotEventReasons.NO_SHOW,
                            userIds: notAttended.map(registration => registration.user.id),
                        }}
                        title="Prikker for ikke å ha møtt opp"
                        submitButton={false}
                        closePopUpOnSuccess={popUpKey}
                        refreshOnSuccess
                    />
                </div>
            </PopUp>
        </Form.Allowed>
    )
}
