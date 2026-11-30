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
    methods: Form.defineKind<MethodsSpec>(allNotificationMethodsOff, MethodsInput),
}

type MethodsSpec = { writes: NotificationMethodGeneral, props: { editable?: NotificationMethodGeneral } }

type MethodsProps = ComponentProps<Parameters<typeof Form.defineKind<MethodsSpec>>[1]>

type Start = { held: NotificationMethodGeneral, editable?: NotificationMethodGeneral }

/** A method `editable` does not allow is shown off and written off, so what is sent is what is shown. */
function MethodsInput({ label, field, editable }: MethodsProps) {
    const held = heldMethods(field.value)
    const start = useRef<Start>({ held, editable })
    useEffect(() => writeOffWhatIsNotEditable(field, editable, start.current))

    return <NotificationMethodSelector
        title={label}
        methods={editable ? methodsWithin(held, editable) : held}
        editable={editable}
        onChange={field.set}
    />
}

/**
 * Cut while the field holds what it started with under the `editable` it started with, the methods
 * written off are what it starts from, and otherwise, such as after a change of parent, the cut is
 * a change, so a method cut is not ticked again when `editable` changes back.
 */
export function writeOffWhatIsNotEditable(
    field: MethodsProps['field'],
    editable: NotificationMethodGeneral | undefined,
    start: Start,
) {
    if (!editable) return
    const held = heldMethods(field.value)
    const shown = methodsWithin(held, editable)
    if (methodsAreEqual(shown, held)) return
    const asStarted = start.editable !== undefined
        && methodsAreEqual(editable, start.editable)
        && methodsAreEqual(held, start.held)
    if (asStarted) field.startFromReader(() => shown)
    else field.set(shown)
}

function heldMethods(value: unknown): NotificationMethodGeneral {
    return hasShapeOf(notificationMethodSchema, value) ? value : allNotificationMethodsOff
}
