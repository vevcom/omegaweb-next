'use client'
import { Form } from '@/components/Form/Declared/Form'
import NotificationMethodSelector from '@/components/NotificationMethodSelector/NotificationMethodSelector'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { notificationMethodSchema } from '@/services/notifications/channels/subservice/schemas'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import type { NotificationMethodGeneral } from '@/services/notifications/types'

/** The kinds of the channel forms beside every kind a form has: the methods a channel offers, as far as `editable` lets. */
export const notificationChannelKinds = {
    ...Form.kinds,
    methods: Form.defineKind<{ writes: NotificationMethodGeneral, props: { editable?: NotificationMethodGeneral } }>(
        allNotificationMethodsOff,
        ({ label, field, editable }) => <NotificationMethodSelector
            title={label}
            methods={hasShapeOf(notificationMethodSchema, field.value) ? field.value : allNotificationMethodsOff}
            editable={editable}
            onChange={field.set}
        />,
    ),
}
