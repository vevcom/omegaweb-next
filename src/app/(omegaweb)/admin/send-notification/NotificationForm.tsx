'use client'
import { ManualChannelNotificationSubmitter } from './manualNotificationSubmitters'
import { SelectNumber } from '@/components/UI/Select'
import CreateNotificationForm, { CreateNotificationField } from '@/components/Notifications/CreateNotificationForm'
import { useState } from 'react'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'

export default function NotificationForm({
    channels,
}: {
    channels: ExpandedNotificationChannel[]
}) {
    const [channelId, setChannelId] = useState(channels[0]?.id)

    if (channelId === undefined) return <p>Det finnes ingen kanaler å sende varsler i. Lag en under varslingskanaler.</p>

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
            label="Varslingskanal"
        />
        <ManualChannelNotificationSubmitter>
            <CreateNotificationForm key={channelId} channelId={channelId}>
                <div className="flex flex-col gap-2">
                    <h3 className="m-0">Mottakere</h3>
                    <p className="m-0 text-base-content/80 text-[0.9rem]">
                        Varselet går til de som abonnerer på kanalen. Legg til krav for å nå bare noen av dem, for
                        eksempel medlemmene av en komité. Hvem som er med i gruppene, avgjøres når varselet sendes.
                    </p>
                    <CreateNotificationField kind="audienceRequirements" name="audience" label="Mottakere" />
                </div>
            </CreateNotificationForm>
        </ManualChannelNotificationSubmitter>
    </>
}
