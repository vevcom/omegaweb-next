'use client'
import { mailServerPageKit } from '@/pageKits/mailServer/kit'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPages } from '@/pageKits/mailServer/config'

export const CreateMailAddressExternalSubmitter = Submitter.fromCapability(
    {
        capability: mailAddressExternalCapabilities.create,
        navigateOnSuccess: (saved, pages: MailServerPages, created) => (
            mailServerPageKit.routes(pages).nodesOf({ type: 'mailaddressExternal' }).node(created).href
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
    navigateOnSuccess: (saved, pages: MailServerPages) => (
        mailServerPageKit.routes(pages).part({ part: 'mailaddressExternal' }).href
    ),
})
