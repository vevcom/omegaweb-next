'use client'
import {
    UpdateNotificationChannelVisibilitySubmitter,
} from '@/app/(omegaweb)/admin/notification-channels/ManualNotificationChannelSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ChannelWithAccess } from '@/services/notifications/channels/types'

/** Who has access to a manual channel, to change. */
export default function ChannelVisibilityForm({ channel: { id, access } }: { channel: ChannelWithAccess }) {
    return <Form.Form
        submitter={Submitter.bind(UpdateNotificationChannelVisibilitySubmitter, { params: { id } })}
        defaultValues={{
            visibilityRequirements: typeof access === 'object' && 'visibility' in access
                ? access.visibility.requirements
                : [],
        }}
        submitText="Lagre"
        refreshOnSuccess
    />
}
