'use client'
import { channelVisibility } from './channelVisibility'
import { notificationChannelKinds } from './NotificationChannelKinds'
import { Submitter } from '@/components/Submitter/Submitter'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import { manualNotificationChannelCapabilities } from '@/capabilities/notifications/channels/manual/capabilities'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'
import type { MailAlias } from '@/prisma-generated-pn-types'

export const CreateNotificationChannelSubmitter = Submitter.fromCapability({
    capability: manualNotificationChannelCapabilities.create,
    kinds: notificationChannelKinds,
    navigateOnSuccess: (saved, navigateWith, channel) => adminRoutes.notificationChannels.channel(channel).href,
}, ({ Field, Values }) => ({ channels }: { channels: ExpandedNotificationChannel[] }) => <>
    <Field kind="string" name="name" label="Navn" />
    <Field kind="string" name="description" label="Beskrivelse" />
    <Field
        kind="select"
        name="parentId"
        label="Overordnet kanal"
        options={channels.map(channel => ({ value: channel.id, label: channel.name }))}
    />
    {/* A method the parent does not offer cannot be picked. */}
    <Values of={['parentId']}>
        {([parentId]) => <Field
            kind="methods"
            name="availableMethods"
            label="Tilgjengelige metoder"
            editable={channels.find(channel => channel.id === parentId)?.availableMethods ?? allNotificationMethodsOn}
        />}
    </Values>
    <h3>{channelVisibility.heading}</h3>
    <Field kind="visibility" name="visibilityRequirements" />
</>)

export const UpdateNotificationChannelSubmitter = Submitter.fromCapability({
    capability: manualNotificationChannelCapabilities.update,
    kinds: notificationChannelKinds,
}, ({ Field, Values }) => ({ channels, validParents, mailAliases }: {
    channels: ExpandedNotificationChannel[],
    validParents: ExpandedNotificationChannel[],
    mailAliases: MailAlias[],
}) => <>
    {/* The page is titled by the name as it is typed. */}
    <Values of={['name']}>
        {([name]) => <PageTitleSetter title={name ?? ''} />}
    </Values>
    <Field kind="string" name="name" label="Navn" />
    <div className="max-w-[350px]">
        <Field kind="string" name="description" label="Beskrivelse" />
    </div>

    <div className="max-w-[350px]">
        <Field
            kind="select"
            name="parentId"
            label="Overordnet kanal"
            options={validParents.map(channel => ({ value: channel.id, label: channel.name }))}
        />
    </div>

    <div className="max-w-[350px]">
        <Field
            kind="select"
            name="mailAliasId"
            label="Alias"
            options={mailAliases.map(alias => ({ value: alias.id, label: alias.address }))}
        />
    </div>

    <div className="flex flex-row flex-wrap">
        {/* A method the parent does not offer cannot be picked, but one saved under it is kept. */}
        <Values of={['parentId', 'availableMethods']} saved>
            {([savedParentId, savedMethods]) => <Values of={['parentId']}>
                {([parentId]) => <Field
                    kind="methods"
                    name="availableMethods"
                    label="Tilgjengelige metoder"
                    editable={
                        channels.find(channel => channel.id === parentId)?.availableMethods
                            ?? allNotificationMethodsOn
                    }
                    kept={parentId === savedParentId ? savedMethods : undefined}
                />}
            </Values>}
        </Values>
    </div>
</>)

export const UpdateNotificationChannelVisibilitySubmitter = Submitter.fromCapability({
    capability: manualNotificationChannelCapabilities.updateVisibility,
    kinds: notificationChannelKinds,
}, ({ Field }) => <>
    <h3>{channelVisibility.heading}</h3>
    <Field kind="visibility" name="visibilityRequirements" />
</>)

export const DestroyNotificationChannelSubmitter = Submitter.fromCapability({
    capability: manualNotificationChannelCapabilities.destroy,
    navigateOnSuccess: () => adminRoutes.notificationChannels.href,
})
