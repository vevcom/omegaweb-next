import { SetAttendanceSubmitter } from './RegistrationListSubmitters'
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
    const text = attended ? 'Fjern møtt' : 'Møtt'
    return <Form.Form
        submitter={Submitter.bind(SetAttendanceSubmitter, {
            params: { registrationId, registeredById },
            authorizerData: { ...access, userId: registeredById },
        })}
        defaultValues={{ attended: !attended }}
        submitText={<>
            <span aria-hidden>{text}</span>
            <span className="sr-only">{text}, {registrantName}</span>
        </>}
        submitColor={attended ? 'error' : 'success'}
        buttonClassName={buttonClassName}
        refreshOnSuccess
    />
}
