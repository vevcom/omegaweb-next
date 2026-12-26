'use client'
import { Form } from '@/components/Form/Form'
import { outgoingMessageKind } from '@/components/FormKinds/OutgoingMessageKind'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventDeregistrationCapabilities } from '@/capabilities/events/deregistration/capabilities'
import { displayDots } from '@/services/dots/display'
import { eventDotRules } from '@/services/events/dotRules'
import { answerMailOf } from '@/services/events/deregistration/answerMail'
import type { AnsweredRegistration } from '@/services/events/deregistration/answerMail'

const dotOptions = Array.from({ length: eventDotRules.mostAtOnce + 1 }, (_, dots) => ({
    value: dots,
    label: displayDots(dots),
}))

export const RequestDeregistrationSubmitter = Submitter.fromCapability(
    { capability: eventDeregistrationCapabilities.request },
    ({ Field }) => <Field kind="string" name="reason" label="Grunn (valgfritt)" />,
)

type AnswerProps = { registration: AnsweredRegistration }

export const ApproveDeregistrationSubmitter = Submitter.fromCapability({
    capability: eventDeregistrationCapabilities.approve,
    kinds: { ...Form.kinds, outgoingMessage: outgoingMessageKind },
}, ({ Field, Values }) => ({ registration }: AnswerProps) => <>
    <Field kind="select" name="dots" label="Prikker for avmeldingen" options={dotOptions} />
    <Values of={['dots']}>
        {([dots = 0]) => <Field
            kind="outgoingMessage"
            name="message"
            label="E-post når dere godtar"
            mail={answerMailOf(registration, { state: 'APPROVED', dots })}
            unsent="Brukeren får da ingen beskjed om at dere har godtatt."
        />}
    </Values>
</>)

export const DenyDeregistrationSubmitter = Submitter.fromCapability({
    capability: eventDeregistrationCapabilities.denyWithMessage,
    kinds: { ...Form.kinds, outgoingMessage: outgoingMessageKind },
}, ({ Field }) => ({ registration }: AnswerProps) => <Field
    kind="outgoingMessage"
    name="message"
    label="E-post når dere avslår"
    mail={answerMailOf(registration, { state: 'DENIED' })}
    unsent="Brukeren ser da svaret bare på siden til arrangementet."
/>)
