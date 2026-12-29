'use client'
import { GiveDotsToAbsenteesSubmitter } from './EventDotSubmitters'
import { texts } from './texts'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess } from '@/services/events/types'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'

const popUpKey = 'giveDotsToAbsentees'

type PropTypes = {
    eventId: number,
    access: EventAccess,
    /** The one giving the dots - the session's own user, as a dot is given in the name of its giver. */
    accuserId: number,
    notAttended: EventRegistrationNotAttended[],
}

/**
 * A button opening the list of everyone who did not show up to the event, for giving them all a dot
 * at once. The list is shown before anything is given, and anyone may be taken off it first - a
 * single click never gives a dot to a dozen people.
 */
export default function GiveDotsToAbsentees({ eventId, access, accuserId, notAttended }: PropTypes) {
    const giveDots = Submitter.bind(GiveDotsToAbsenteesSubmitter, { authorizerData: { ...access, userId: accuserId } })

    return (
        <Form.Allowed submitter={giveDots}>
            <PopUp
                popUpKey={popUpKey}
                showButtonContent={texts.dotsForAbsentees}
                showButtonClass={buttonClassName()}
            >
                <div className="min-w-[min(28rem,85vw)]">
                    <Form.Form
                        submitter={Submitter.bind(giveDots, { params: { eventId, accuserId } })}
                        props={{ absentees: notAttended }}
                        defaultValues={{
                            value: 1,
                            reason: 'Møtte ikke opp',
                            userIds: notAttended.map(registration => registration.user.id),
                        }}
                        title={texts.dotsForAbsence}
                        submitButton={false}
                        closePopUpOnSuccess={popUpKey}
                        refreshOnSuccess
                    />
                </div>
            </PopUp>
        </Form.Allowed>
    )
}
