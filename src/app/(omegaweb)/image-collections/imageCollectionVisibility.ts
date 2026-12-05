'use client'
import { implementDoubleLevelVisibilitySubmitters } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { dynamicImageCapabilities } from '@/capabilities/images/dynamic/capabilities'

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

export const imageCollectionVisibilitySubmitters = implementDoubleLevelVisibilitySubmitters(
    dynamicImageCapabilities.visibility,
)
