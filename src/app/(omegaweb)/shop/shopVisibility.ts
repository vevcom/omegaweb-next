'use client'
import { implementDoubleLevelVisibilitySubmitters } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'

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

export const shopVisibilitySubmitters = implementDoubleLevelVisibilitySubmitters(shopCapabilities.visibility)
