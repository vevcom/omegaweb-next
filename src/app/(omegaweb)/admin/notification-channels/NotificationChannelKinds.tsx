'use client'
import { Form } from '@/components/Form/Declared/Form'
import NotificationMethodSelector from '@/components/NotificationMethodSelector/NotificationMethodSelector'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { notificationMethodSchema } from '@/services/notifications/channels/subservice/schemas'
import { methodsAreEqual, methodsWithin } from '@/services/notifications/channels/subservice/helpers'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import { useEffect, useRef } from 'react'
import type { ComponentProps } from 'react'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

/** The kinds of the channel forms beside every kind a form has: the methods a channel offers, as far as `editable` lets. */
export const notificationChannelKinds = {
    ...Form.kinds,
    methods: Form.defineKind<MethodsSpec>(allNotificationMethodsOff, MethodsInput, { uncontrolled: true }),
}

type MethodsSpec = {
    writes: NotificationMethodGeneral,
    props: { editable?: NotificationMethodGeneral, kept?: NotificationMethodGeneral },
}

type MethodsProps = ComponentProps<Parameters<typeof Form.defineKind<MethodsSpec>>[1]>

type Allowed = Pick<MethodsProps, 'editable' | 'kept'>

type Start = { held: NotificationMethodGeneral, editable?: NotificationMethodGeneral }

/**
 * A method `editable` does not allow is shown off and written off, so what is sent is what is shown,
 * except one `kept` holds, which stays while the field holds it and cannot be ticked again once off.
 */
function MethodsInput({ label, field, editable, kept }: MethodsProps) {
    const held = heldMethods(field.value)
    const allowed = allowedMethods(held, { editable, kept })
    const start = useRef<Start>({ held, editable: allowed })
    useEffect(() => writeOffWhatIsNotEditable(field, { editable, kept }, start.current))

    return <NotificationMethodSelector
        title={label}
        methods={allowed ? methodsWithin(held, allowed) : held}
        editable={allowed}
        onChange={field.set}
    />
}

/**
 * Cut while the field holds what it started with under what was allowed when it started, the
 * methods written off are what it starts from, and otherwise, such as after a change of parent, the
 * cut is a change, so a method cut is not ticked again when `editable` changes back.
 */
export function writeOffWhatIsNotEditable(field: MethodsProps['field'], allowedBy: Allowed, start: Start) {
    const held = heldMethods(field.value)
    const allowed = allowedMethods(held, allowedBy)
    if (!allowed) return
    const shown = methodsWithin(held, allowed)
    if (methodsAreEqual(shown, held)) return
    const asStarted = start.editable !== undefined
        && methodsAreEqual(allowed, start.editable)
        && methodsAreEqual(held, start.held)
    if (asStarted) field.startFromReader(() => shown)
    else field.set(shown)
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
    }
}

function heldMethods(value: unknown): NotificationMethodGeneral {
    return hasShapeOf(notificationMethodSchema, value) ? value : allNotificationMethodsOff
}
