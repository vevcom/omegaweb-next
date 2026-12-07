'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'

export const imageCollectionVisibility = implementDoubleLevelVisibilityUI({
    regular: {
        verb: 'kan se albumet',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan administrere albumet',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
