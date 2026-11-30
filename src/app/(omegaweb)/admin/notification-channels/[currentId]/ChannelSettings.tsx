'use client'
import PageTitleSetter from '@/contexts/PageTitleSetter'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import {
    DestroyNotificationChannelSubmitter,
    UpdateNotificationChannelField,
    UpdateNotificationChannelSubmitter,
    UpdateNotificationChannelValues,
} from '@/app/(omegaweb)/admin/notification-channels/manualNotificationChannelSubmitters'
import { findValidParents } from '@/services/notifications/channels/subservice/helpers'
import { allNotificationMethodsOn } from '@/services/notifications/constants'
import { appHref } from '@/lib/sites/href'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'
import type { MailAlias } from '@/prisma-generated-pn-types'

export default function ChannelSettings({
    currentChannel,
    channels,
    mailAliases,
}: {
    currentChannel: ExpandedNotificationChannel,
    channels: ExpandedNotificationChannel[],
    mailAliases: MailAlias[],
}) {
    const selectOptions = findValidParents(currentChannel.id, channels)

    return <PageWrapper
    >
        <div className="
            w-full
            [&>p]:[font-weight:lighter] [&>p]:mb-[1rem]
        ">
            <UpdateNotificationChannelSubmitter
                params={{ id: currentChannel.id }}
                defaultValues={{
                    name: currentChannel.name,
                    description: currentChannel.description ?? '',
                    parentId: currentChannel.parentId,
                    mailAliasId: currentChannel.mailAliasId,
                    availableMethods: currentChannel.availableMethods,
                }}
                submitText="Lagre"
            >
                {/* The page is titled by the name as it is typed. */}
                <UpdateNotificationChannelValues of={['name']}>
                    {([name]) => <PageTitleSetter title={name ?? ''} />}
                </UpdateNotificationChannelValues>
                <UpdateNotificationChannelField kind="string" name="name" label="Navn" />
                <div className="max-w-[350px]">
                    <UpdateNotificationChannelField kind="string" name="description" label="Beskrivelse" />
                </div>

                <div className="max-w-[350px]">
                    <UpdateNotificationChannelField
                        kind="select"
                        name="parentId"
                        label="Overordnet kanal"
                        options={selectOptions.map(channel => ({ value: channel.id, label: channel.name }))}
                    />
                </div>

                <div className="max-w-[350px]">
                    <UpdateNotificationChannelField
                        kind="select"
                        name="mailAliasId"
                        label="Alias"
                        options={mailAliases.map(alias => ({ value: alias.id, label: alias.address }))}
                    />
                </div>

                <div className="flex flex-row flex-wrap">
                    {/* A method the parent does not offer cannot be picked, but one saved under it is kept. */}
                    <UpdateNotificationChannelValues of={['parentId', 'availableMethods']} saved>
                        {([savedParentId, savedMethods]) => <UpdateNotificationChannelValues of={['parentId']}>
                            {([parentId]) => <UpdateNotificationChannelField
                                kind="methods"
                                name="availableMethods"
                                label="Tilgjengelige metoder"
                                editable={
                                    channels.find(channel => channel.id === parentId)?.availableMethods
                                        ?? allNotificationMethodsOn
                                }
                                kept={parentId === savedParentId ? savedMethods : undefined}
                            />}
                        </UpdateNotificationChannelValues>}
                    </UpdateNotificationChannelValues>
                </div>
            </UpdateNotificationChannelSubmitter>
            <DestroyNotificationChannelSubmitter
                params={{ id: currentChannel.id }}
                title="Slett kanal"
                submitText="Slett kanal"
                submitColor="error"
                navigateWith={appHref('/admin/notification-channels')}
                confirmation={{
                    confirm: true,
                    text: `
                        Er du sikker på at du vil slette kanalen "${currentChannel.name}"?
                        Abonnementene på den og varslene som er sendt i den slettes også. Dette kan ikke angres.
                    `
                }}
            />
        </div>
    </PageWrapper>
}
