'use client'
import { notificationChannelKinds } from './NotificationChannelKinds'
import { Form } from '@/components/Form/Declared/Form'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateNotificationChannelSubmitter,
    Field: CreateNotificationChannelField,
    Values: CreateNotificationChannelValues,
    Allowed: CreateNotificationChannelAllowed,
} = Form.Submitter({
    capability: manualNotificationChannelCapabilities.create,
    kinds: notificationChannelKinds,
    navigateOnSuccess: (saved, channelsHref: AppHref, channel) => appHref(`${channelsHref}/${channel.id}`),
})

export const {
    Submitter: UpdateNotificationChannelSubmitter,
    Field: UpdateNotificationChannelField,
    Values: UpdateNotificationChannelValues,
} = Form.Submitter({
    capability: manualNotificationChannelCapabilities.update,
    kinds: notificationChannelKinds,
})

export const { Submitter: DestroyNotificationChannelSubmitter } = Form.Submitter({
    capability: manualNotificationChannelCapabilities.destroy,
    navigateOnSuccess: (saved, channelsHref: AppHref) => channelsHref,
})
