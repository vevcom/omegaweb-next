'use client'
import { channelVisibility } from './channelVisibility'
import { Form } from '@/components/Form/Form'
import NotificationMethodSelector from '@/components/NotificationMethodSelector/NotificationMethodSelector'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { notificationMethodSchema } from '@/services/notifications/channels/subservice/schemas'
import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import { useLayoutEffect, useRef, useState } from 'react'
import type { UncontrolledProps } from '@/components/Form/Form'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

/**
 * The kinds of the channel forms beside every kind a form has: the methods a channel offers, as far as `editable`
 * lets, and who has access to it.
 */
export const notificationChannelKinds = {
    ...Form.kinds,
    methods: Form.defineKind.uncontrolled<MethodsSpec>(allNotificationMethodsOff, MethodsInput),
    visibility: channelVisibility.kind,
}

type MethodsSpec = {
    writes: NotificationMethodGeneral,
    props: { editable?: NotificationMethodGeneral, kept?: NotificationMethodGeneral },
}

type MethodsProps = UncontrolledProps<MethodsSpec>

type Allowed = Pick<MethodsProps, 'editable' | 'kept'>

type Start = { held: NotificationMethodGeneral, editable?: NotificationMethodGeneral }

/**
 * A method `editable` does not allow is shown off and written off, so what is sent is what is shown,
 * except one `kept` holds, which stays while the field holds it and cannot be ticked again once off.
 */
function MethodsInput({ label, field, editable, kept }: MethodsProps) {
    const [held, setHeld] = useState(() => heldMethods(field.initialValue))
    const allowed = allowedMethods(held, { editable, kept })
    const start = useRef<Start>({ held, editable: allowed })
    useLayoutEffect(() => {
        const written = writeOffWhatIsNotEditable(field, held, { editable, kept }, start.current)
        if (written) setHeld(written)
    }, [field, held, editable, kept])

    return <NotificationMethodSelector
        title={label}
        methods={allowed ? notificationChannelLib.methodsWithin(held, allowed) : held}
        editable={allowed}
        onChange={methods => {
            setHeld(methods)
            field.set(methods)
        }}
    />
}

/**
 * Cut while the field holds what it started with under what was allowed when it started, the
 * methods written off are what it starts from, and otherwise, such as after a change of parent, the
 * cut is a change, so a method cut is not ticked again when `editable` changes back. It gives what it
 * wrote, if anything.
 */
export function writeOffWhatIsNotEditable(
    field: Pick<MethodsProps['field'], 'set' | 'startFromReader'>,
    held: NotificationMethodGeneral,
    allowedBy: Allowed,
    start: Start,
) {
    const allowed = allowedMethods(held, allowedBy)
    if (!allowed) return undefined
    const shown = notificationChannelLib.methodsWithin(held, allowed)
    if (notificationChannelLib.methodsAreEqual(shown, held)) return undefined
    const asStarted = start.editable !== undefined
        && notificationChannelLib.methodsAreEqual(allowed, start.editable)
        && notificationChannelLib.methodsAreEqual(held, start.held)
    if (asStarted) field.startFromReader(() => shown)
    else field.set(shown)
    return shown
}

/** What `editable` allows, and what `kept` holds of the methods held. */
export function allowedMethods(
    held: NotificationMethodGeneral,
    { editable, kept }: Allowed,
): NotificationMethodGeneral | undefined {
    if (!editable || !kept) return editable
    return {
        email: editable.email || (held.email && kept.email),
        emailWeekly: editable.emailWeekly || (held.emailWeekly && kept.emailWeekly),
        push: editable.push || (held.push && kept.push),
        feed: editable.feed || (held.feed && kept.feed),
    }
}

function heldMethods(value: unknown): NotificationMethodGeneral {
    return hasShapeOf(notificationMethodSchema, value) ? value : allNotificationMethodsOff
}
