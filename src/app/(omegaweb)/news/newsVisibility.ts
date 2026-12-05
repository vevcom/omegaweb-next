'use client'
import { implementDoubleLevelVisibilitySubmitters } from '@/components/Visibility/DoubleLevelVisibilityForms'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { newsCapabilities } from '@/capabilities/news/capabilities'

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

export const newsVisibilitySubmitters = implementDoubleLevelVisibilitySubmitters(newsCapabilities.visibility)
