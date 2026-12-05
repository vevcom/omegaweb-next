'use client'
import { implementVisibilitySubmitters } from '@/components/Visibility/VisibilityForm'
import { implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { adminDefaultMembershipRequirements } from '@/components/Visibility/defaultMembershipRequirements'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'

const verb = 'ser og kobler dette'

/** A new alias or mailing list may be left without owners, which leaves it to the mail server admins. */
export const newMailOwners = implementVisibilityUI({
    verb,
    everyone: 'Bare e-posttjeneradministratorene',
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})

// The owners of one that exists are not emptied, so these offer no one in their place.
export const mailOwners = implementVisibilityUI({
    verb,
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})

export const mailAliasOwnersSubmitters = implementVisibilitySubmitters(mailAliasCapabilities.visibility)

export const mailingListOwnersSubmitters = implementVisibilitySubmitters(mailingListCapabilities.visibility)
