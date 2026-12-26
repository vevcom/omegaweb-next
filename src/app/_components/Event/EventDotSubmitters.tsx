'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventRegistrationCapabilities } from '@/capabilities/events/registration/capabilities'
import NumberInput from '@/components/UI/NumberInput'
import { dotEventReasons } from '@/services/dots/display'
import { eventDotRules } from '@/services/events/dotRules'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { useLayoutEffect, useRef } from 'react'
import type { EventRegistrationNotAttended, RegistrantDotReason } from '@/services/events/registration/types'
import type { EventKind } from '@/prisma-generated-pn-types'

const NONE: number[] = []

type GiveEventDotProps = { eventKind: EventKind, reasons: readonly RegistrantDotReason[] }

export const GiveEventDotSubmitter = Submitter.fromCapability({
    capability: eventRegistrationCapabilities.createDot,
    kinds: {
        ...Form.kinds,
        /** A number of dots, which starts over at what is suggested for each reason picked. */
        dotsForReason: Form.defineKind.controlled<{
            writes: number | null,
            props: { reason: RegistrantDotReason, eventKind: EventKind },
        }>(undefined, ({ label, field, reason, eventKind }) => <DotsForReason
            label={label}
            name={field.name}
            value={field.value}
            reason={reason}
            suggested={eventDotRules.suggested[eventKind][reason]}
            onChange={field.set}
            onSuggest={field.setShown}
            onBlur={field.leave}
        />),
    },
}, ({ Field, Values }) => ({ eventKind, reasons }: GiveEventDotProps) => <>
    <Field
        kind="select"
        name="eventReason"
        label="Grunn"
        options={reasons.map(reason => ({ value: reason, label: dotEventReasons[reason] }))}
    />
    <Values of={['eventReason']}>
        {([reason = reasons[0]]) => <Field
            kind="dotsForReason"
            name="value"
            label="Antall prikker"
            reason={reason}
            eventKind={eventKind}
        />}
    </Values>
    <Field kind="string" name="reason" label="Med egne ord (valgfritt)" />
</>)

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

function DotsForReason({ label, name, value, reason, suggested, onChange, onSuggest, onBlur }: {
    label: string,
    name: string,
    value: unknown,
    reason: RegistrantDotReason,
    suggested: number,
    onChange: (dots: number | null) => void,
    onSuggest: (dots: number) => void,
    onBlur: () => void,
}) {
    const suggestedForRef = useRef(reason)
    useLayoutEffect(() => {
        if (suggestedForRef.current === reason) return
        suggestedForRef.current = reason
        onSuggest(suggested)
    }, [reason, suggested, onSuggest])

    return <NumberInput
        name={name}
        label={label}
        min={1}
        value={typeof value === 'number' ? value : ''}
        onChange={event => onChange(Number.isNaN(event.target.valueAsNumber) ? null : event.target.valueAsNumber)}
        onBlur={onBlur}
    />
}

function isId(value: unknown): value is number {
    return typeof value === 'number'
}
