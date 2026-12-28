'use client'
import { CreateNotificationChannelSubmitter } from './ManualNotificationChannelSubmitters'
import { Form } from '@/components/Form/Form'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'

type PropTypes = {
    channels: ExpandedNotificationChannel[]
}

export default function AddNotificationChannel({ channels }: PropTypes) {
    return <Form.Form
        submitter={CreateNotificationChannelSubmitter}
        title="Legg til varslingskanal"
        submitText="Legg til"
        refreshOnSuccess
        defaultValues={{
            parentId: channels.find(channel => channel.special === 'ROOT')?.id,
            availableMethods: allNotificationMethodsOn,
            visibilityRequirements: [],
        }}
        props={{ channels }}
    />
}
