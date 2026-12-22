'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import type { EventRegistrationNotAttended } from '@/services/events/registration/types'

const NONE: number[] = []

export const GiveEventDotSubmitter = Submitter.fromCapability(
    { capability: eventRegistrationCapabilities.createDot },
    ({ Field }) => <>
        <Field kind="number" name="value" label="Antall prikker" min={1} />
        <Field kind="string" name="reason" label="Grunn" />
    </>,
)

export const GiveDotsToAbsenteesSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.createDotsForNonattendingUsers,
    kinds: {
        ...Form.kinds,
        /** The ids of those given dots, from the absentees the page read, each taken off with a cross. */
        absentees: Form.defineKind.controlled<{
            writes: number[],
            props: { absentees: EventRegistrationNotAttended[] },
        }>(NONE, ({ label, field, absentees }) => {
            const receiving = Array.isArray(field.value) ? field.value.filter(isId) : NONE
            const shown = absentees.filter(registration => receiving.includes(registration.user.id))
            return <>
                <ul className="
                    list-none p-0 my-2 max-h-[50vh] overflow-y-auto
                    [&>li]:flex [&>li]:items-center [&>li]:justify-between [&>li]:gap-2 [&>li]:py-1 [&>li]:border-b
                    [&>li]:border-[#adb5bd]
                    [&>li>button]:bg-transparent [&>li>button]:border-none [&>li>button]:cursor-pointer
                    [&>li>button]:text-error [&>li>button]:p-1
                " aria-label={label}>
                    {shown.map(registration => (
                        <li key={registration.id}>
                            <span>{registration.user.firstname} {registration.user.lastname}</span>
                            <button
                                type="button"
                                aria-label={`Ikke gi prikk til ${registration.user.username}`}
                                onClick={() => {
                                    field.set(receiving.filter(userId => userId !== registration.user.id))
                                    field.leave()
                                }}
                            >
                                <FontAwesomeIcon icon={faXmark} />
                            </button>
                        </li>
                    ))}
                </ul>
                {shown.length === 0 && <p className="text-base-content/80">Ingen igjen å gi prikker til.</p>}
            </>
        }),
    },
}, ({ Field, Values }) => ({ absentees }: { absentees: EventRegistrationNotAttended[] }) => <>
    <Field kind="number" name="value" label="Antall prikker til hver" min={1} />
    <Field kind="string" name="reason" label="Grunn" />
    <Field kind="absentees" name="userIds" label="Får prikker" absentees={absentees} />
    <Values of={['userIds']}>
        {([userIds]) => <Form.SubmitButton>{`Gi prikker til ${userIds?.length ?? 0}`}</Form.SubmitButton>}
    </Values>
</>)

function isId(value: unknown): value is number {
    return typeof value === 'number'
}
