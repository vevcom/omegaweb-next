'use client'
import { CreateNotificationChannelSubmitter } from './ManualNotificationChannelSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { appHref } from '@/lib/sites/href'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'

type PropTypes = {
    channels: ExpandedNotificationChannel[]
}

export default function AddNotificationChannel({ channels }: PropTypes) {
    return <Form.Form
        submitter={CreateNotificationChannelSubmitter}
        title="Legg til varslingskanal"
        submitText="Legg til"
        defaultValues={{
            parentId: channels.find(channel => channel.special === 'ROOT')?.id,
            availableMethods: allNotificationMethodsOn,
        }}
        navigateWith={appHref('/admin/notification-channels')}
        props={{ channels }}
    />
}
