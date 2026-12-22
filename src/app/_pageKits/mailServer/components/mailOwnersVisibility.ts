'use client'
import { implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { adminDefaultMembershipRequirements } from '@/components/Visibility/defaultMembershipRequirements'
import { mailAliasClientCapabilities } from '@/capabilities/mail/alias/clientCapabilities'
import { mailingListClientCapabilities } from '@/capabilities/mail/list/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

const verb = 'ser og kobler dette'

/** A new alias or mailing list may be left without owners, which leaves it to the mail server admins. */
export const newMailOwners = implementVisibilityUI({
    verb,
    everyone: 'Bare e-posttjeneradministratorene',
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})

// The owners of one that exists are not emptied, so these offer no one in their place.
export const mailAliasOwners = implementVisibilityUI({
    verb,
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
    capabilities: (implementationParams: { id: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(mailAliasClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: { readMatrix: { visibility }, update: { visibility } },
        })
    ),
})

export const mailingListOwners = implementVisibilityUI({
    verb,
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
    capabilities: (implementationParams: { id: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(mailingListClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: { readMatrix: { visibility }, update: { visibility } },
        })
    ),
})
