'use client'
import { mailServerRoutes } from '@/pageKits/mailServer/routes'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

export const CreateMailAddressExternalSubmitter = Submitter.fromCapability(
    {
        capability: mailAddressExternalCapabilities.create,
        navigateOnSuccess: (saved, config: MailServerPagesConfig, created) => (
            mailServerRoutes(config).nodesOf({ type: 'mailaddressExternal' }).node(created).href
        ),
    },
    ({ Field }) => <>
        <Field kind="string" name="address" label="Adresse" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const UpdateMailAddressExternalSubmitter = Submitter.fromCapability(
    { capability: mailAddressExternalCapabilities.update },
    ({ Field }) => <>
        <Field kind="string" name="address" label="Adresse" />
        <Field kind="string" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyMailAddressExternalSubmitter = Submitter.fromCapability({
    capability: mailAddressExternalCapabilities.destroy,
    navigateOnSuccess: (saved, config: MailServerPagesConfig) => (
        mailServerRoutes(config).part({ part: 'mailaddressExternal' }).href
    ),
})
