'use client'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import {
    DestroyNotificationChannelSubmitter,
    UpdateNotificationChannelSubmitter,
} from '@/app/(omegaweb)/admin/notification-channels/ManualNotificationChannelSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { notificationChannelLib } from '@/services/notifications/channels/subservice/lib'
import type { ExpandedNotificationChannel } from '@/services/notifications/types'
import type { ReactNode } from 'react'
import type { MailAlias } from '@/prisma-generated-pn-types'

export default function ChannelSettings({
    currentChannel,
    channels,
    mailAliases,
    visibilityForm,
}: {
    currentChannel: ExpandedNotificationChannel,
    channels: ExpandedNotificationChannel[],
    mailAliases: MailAlias[],
    visibilityForm: ReactNode,
}) {
    const validParents = notificationChannelLib.findValidParents(currentChannel.id, channels)

    return <PageWrapper
    >
        <div className="
            w-full
            [&>p]:[font-weight:lighter] [&>p]:mb-[1rem]
        ">
            <Form.Form
                submitter={Submitter.bind(UpdateNotificationChannelSubmitter, { params: { id: currentChannel.id } })}
                defaultValues={{
                    name: currentChannel.name,
                    description: currentChannel.description ?? '',
                    parentId: currentChannel.parentId,
                    mailAliasId: currentChannel.mailAliasId,
                    availableMethods: currentChannel.availableMethods,
                }}
                submitText="Lagre"
                refreshOnSuccess
                props={{ channels, validParents, mailAliases }}
            />
            {visibilityForm}
            <Form.Form
                submitter={Submitter.bind(DestroyNotificationChannelSubmitter, { params: { id: currentChannel.id } })}
                title="Slett kanal"
                submitText="Slett kanal"
                submitColor="error"
                confirmation={`
                    Er du sikker på at du vil slette kanalen "${currentChannel.name}"?
                    Abonnementene på den og varslene som er sendt i den slettes også. Dette kan ikke angres.
                `}
            />
        </div>
    </PageWrapper>
}
