'use client'
import { implementDoubleLevelVisibilityComponents } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'

export const articleCategoryVisibility = implementDoubleLevelVisibilityComponents({
    capabilities: articleCategoryCapabilities.visibility,
    regular: {
        verb: 'kan lese artiklene',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan redigere artiklene',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
