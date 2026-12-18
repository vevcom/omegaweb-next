'use client'
import { implementDoubleLevelVisibilityComponents } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'

export const imageCollectionVisibility = implementDoubleLevelVisibilityComponents({
    capabilities: dynamicImageCapabilities.visibility,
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
