'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'

export const shopVisibility = implementDoubleLevelVisibilityUI({
    regular: {
        verb: 'kan handle i butikken',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan administrere butikken',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
