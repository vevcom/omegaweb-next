import { SetAttendanceSubmitter } from './RegistrationListSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { EventAccess } from '@/services/events/types'

/** Marks a registration as having come, by hand, or takes that back. */
export default function AttendanceToggle({
    registrationId,
    registeredById,
    attended,
    registrantName,
    access,
    buttonClassName,
}: {
    registrationId: number,
    registeredById: number,
    attended: boolean,
    /** Who the button is for, which a screen reader says with it. */
    registrantName: string,
    access: EventAccess,
    buttonClassName?: string,
}) {
    const pickText = usePickText()
    const shown = attended ? texts.unmarkAttended : texts.markAttended
    const spoken = attended ? texts.unmarkAttendedOf : texts.markAttendedOf

    return <Form.Form
        submitter={Submitter.bind(SetAttendanceSubmitter, {
            params: { registrationId, registeredById },
            authorizerData: { ...access, userId: registeredById },
        })}
        defaultValues={{ attended: !attended }}
        submitText={<>
            <span aria-hidden>{pickText(shown)}</span>
            <span className="sr-only">{pickText(spoken(registrantName))}</span>
        </>}
        submitColor={attended ? 'error' : 'success'}
        buttonClassName={buttonClassName}
        refreshOnSuccess
    />
}
