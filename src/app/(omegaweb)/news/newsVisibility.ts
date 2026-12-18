'use client'
import { implementDoubleLevelVisibilityComponents } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { newsCapabilities } from '@/capabilities/news/capabilities'

export const newsVisibility = implementDoubleLevelVisibilityComponents({
    capabilities: newsCapabilities.visibility,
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
