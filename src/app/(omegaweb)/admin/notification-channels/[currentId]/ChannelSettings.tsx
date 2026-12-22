'use client'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import {
    DestroyNotificationChannelSubmitter,
    UpdateNotificationChannelSubmitter,
} from '@/app/(omegaweb)/admin/notification-channels/ManualNotificationChannelSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { findValidParents } from '@/services/notifications/channels/subservice/helpers'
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
    const validParents = findValidParents(currentChannel.id, channels)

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
                props={{ channels, validParents, mailAliases }}
            />
            <Form.Form
                submitter={Submitter.bind(DestroyNotificationChannelSubmitter, { params: { id: currentChannel.id } })}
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
