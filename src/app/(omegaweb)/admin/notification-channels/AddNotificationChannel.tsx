'use client'
import {
    CreateNotificationChannelField,
    CreateNotificationChannelSubmitter,
    useCreateNotificationChannelValue,
} from './manualNotificationChannelSubmitters'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { appHref } from '@/lib/sites/href'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'

type PropTypes = {
    channels: ExpandedNotificationChannel[]
}

export default function AddNotificationChannel({ channels }: PropTypes) {
    return <CreateNotificationChannelSubmitter
        title="Legg til varslingskanal"
        submitText="Legg til"
        defaultValues={{
            parentId: channels.find(channel => channel.special === 'ROOT')?.id,
            availableMethods: allNotificationMethodsOn,
        }}
        navigateWith={appHref('/admin/notification-channels')}
    >
        <CreateNotificationChannelField kind="string" name="name" label="Navn" />
        <CreateNotificationChannelField kind="string" name="description" label="Beskrivelse" />
        <CreateNotificationChannelField
            kind="select"
            name="parentId"
            label="Overordnet kanal"
            options={channels.map(channel => ({ value: channel.id, label: channel.name }))}
        />
        <AvailableMethods channels={channels} />
    </CreateNotificationChannelSubmitter>
}

/** A method the parent does not offer cannot be picked. */
function AvailableMethods({ channels }: PropTypes) {
    const parentId = useCreateNotificationChannelValue('parentId')
    return <CreateNotificationChannelField
        kind="methods"
        name="availableMethods"
        label="Tilgjengelige metoder"
        editable={channels.find(channel => channel.id === parentId)?.availableMethods ?? allNotificationMethodsOn}
    />
}
