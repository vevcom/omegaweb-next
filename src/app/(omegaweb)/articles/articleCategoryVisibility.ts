'use client'
import { implementDoubleLevelVisibilitySubmitters } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'

export const articleCategoryVisibility = implementDoubleLevelVisibilityUI({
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

export const articleCategoryVisibilitySubmitters = implementDoubleLevelVisibilitySubmitters(
    articleCategoryCapabilities.visibility,
)
