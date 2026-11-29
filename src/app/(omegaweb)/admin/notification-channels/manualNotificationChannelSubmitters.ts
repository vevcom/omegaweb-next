'use client'
import { notificationChannelKinds } from './NotificationChannelKinds'
import { Form } from '@/components/Form/Declared/Form'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const [
    CreateNotificationChannelSubmitter,
    CreateNotificationChannelField,
    ,
    ,
    useCreateNotificationChannelValue,
] = Form.Submitter({
    capability: manualNotificationChannelCapabilities.create,
    kinds: notificationChannelKinds,
    navigateOnSuccess: (saved, channelsHref: AppHref, channel) => appHref(`${channelsHref}/${channel.id}`),
})

export const [
    UpdateNotificationChannelSubmitter,
    UpdateNotificationChannelField,
    ,
    ,
    useUpdateNotificationChannelValue,
] = Form.Submitter({
    capability: manualNotificationChannelCapabilities.update,
    kinds: notificationChannelKinds,
})

export const [DestroyNotificationChannelSubmitter] = Form.Submitter({
    capability: manualNotificationChannelCapabilities.destroy,
    navigateOnSuccess: (saved, channelsHref: AppHref) => channelsHref,
})
