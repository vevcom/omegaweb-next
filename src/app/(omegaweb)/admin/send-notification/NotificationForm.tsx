'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { manualNotificationChannelClientCapabilities } from '@/capabilities/notifications/channels/manual/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { SelectNumber } from '@/components/UI/Select'
import CreateNotificationForm from '@/components/Notifications/CreateNotificationForm'
import { useState } from 'react'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'

export default function NotificationForm({
    channels,
}: {
    channels: ExpandedNotificationChannel[]
}) {
    const pickText = usePickText()
    const [channelId, setChannelId] = useState(channels[0]?.id)

    if (channelId === undefined) return <p>{pickText(texts.noChannels)}</p>

    return <>
        <SelectNumber
            name="channelId"
            value={channelId}
            onChange={setChannelId}
            options={channels.map(channel => ({
                value: channel.id,
                label: channel.name,
            }))}
            className="max-w-[20rem]"
            label={texts.channel}
        />
        <CreateNotificationForm
            key={channelId}
            capability={ClientCapabilities.under(manualNotificationChannelClientCapabilities, 'createNotification')}
            channelId={channelId}
            audience="requirements"
        />
    </>
}
