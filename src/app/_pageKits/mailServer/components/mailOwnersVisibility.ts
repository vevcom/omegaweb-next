'use client'
import { implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { adminDefaultMembershipRequirements } from '@/components/Visibility/defaultMembershipRequirements'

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
