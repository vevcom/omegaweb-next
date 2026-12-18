'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'

export const newsVisibility = implementDoubleLevelVisibilityUI({
    regular: {
        verb: 'kan lese nyheten',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan administrere nyheten',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
